import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

export async function requestAttachmentUpload(
  client: SupabaseClient,
  userId: string,
  input: {
    conversationId: string;
    encryptedSize: number;
    encryptionVersion: 'aes-256-gcm-v1';
  },
) {
  const attachmentId = crypto.randomUUID();
  const storagePath = `${input.conversationId}/${attachmentId}.enc`;

  const { data: signed, error: signErr } = await client.storage
    .from('attachments')
    .createSignedUploadUrl(storagePath);

  if (signErr || !signed?.signedUrl) {
    throw forbidden('Unable to authorize encrypted attachment upload.');
  }

  const { error: dbErr } = await client.from('attachments').insert({
    id: attachmentId,
    conversation_id: input.conversationId,
    uploader_id: userId,
    encrypted_storage_path: storagePath,
    encrypted_size: input.encryptedSize,
    encryption_version: input.encryptionVersion,
  });

  if (dbErr) {
    throw badRequest('Failed to create attachment metadata.');
  }

  return {
    attachmentId,
    storagePath,
    signedUploadUrl: signed.signedUrl,
    token: signed.token,
  };
}

export async function requestAttachmentDownload(
  client: SupabaseClient,
  attachmentId: string,
  conversationId: string,
) {
  const { data: record, error } = await client
    .from('attachments')
    .select('id, conversation_id, encrypted_storage_path')
    .eq('id', attachmentId)
    .eq('conversation_id', conversationId)
    .maybeSingle();

  if (error || !record) {
    throw notFound('Attachment not found.');
  }

  const { data: signed, error: signErr } = await client.storage
    .from('attachments')
    .createSignedUrl(record.encrypted_storage_path, 120);

  if (signErr || !signed?.signedUrl) {
    throw forbidden('Unable to generate short-lived download URL.');
  }

  return {
    attachmentId: record.id,
    signedDownloadUrl: signed.signedUrl,
    expiresInSeconds: 120,
  };
}

export async function deleteAttachment(
  client: SupabaseClient,
  attachmentId: string,
  userId: string,
) {
  const { data: record } = await client
    .from('attachments')
    .select('id, encrypted_storage_path, uploader_id')
    .eq('id', attachmentId)
    .eq('uploader_id', userId)
    .maybeSingle();

  if (!record) {
    throw notFound('Attachment not found or not owned by caller.');
  }

  await client.storage.from('attachments').remove([record.encrypted_storage_path]);
  await client.from('attachments').delete().eq('id', attachmentId).eq('uploader_id', userId);
  return { deleted: true };
}
