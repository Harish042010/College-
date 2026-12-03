import type { SupabaseClient } from '@supabase/supabase-js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

export async function createOrGetDirectConversation(
  client: SupabaseClient,
  peerUserId: string,
) {
  const { data, error } = await client.rpc(
    'create_or_get_direct_conversation',
    { peer_user_id: peerUserId },
  );

  if (error || !data) {
    throw badRequest(error?.message || 'Unable to create conversation.');
  }
  return { conversationId: String(data) };
}

export async function listConversations(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from('conversation_members')
    .select(
      'conversation_id, role, joined_at, last_read_message_id, conversations!inner(id, type, title, updated_at)',
    )
    .eq('user_id', userId);

  if (error) {
    throw badRequest('Failed to list conversations.');
  }
  return data ?? [];
}

export async function getConversationMembers(
  client: SupabaseClient,
  conversationId: string,
) {
  const { data, error } = await client
    .from('conversation_members')
    .select('id, conversation_id, user_id, role, joined_at, last_read_message_id')
    .eq('conversation_id', conversationId);

  if (error) {
    throw forbidden('Not authorized to access conversation members.');
  }
  return data ?? [];
}

export async function leaveConversation(
  client: SupabaseClient,
  conversationId: string,
  userId: string,
) {
  const { error } = await client
    .from('conversation_members')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);

  if (error) {
    throw badRequest('Unable to leave conversation.');
  }
}

export async function sendEncryptedMessage(
  client: SupabaseClient,
  senderId: string,
  input: {
    messageId: string;
    conversationId: string;
    senderDeviceId: string;
    encryptionVersion: 'olm-v2';
    encryptedPayload: { v: 1; envelopes: Record<string, unknown> };
  },
) {
  // Verify sender owns the claimed senderDeviceId and is a member of the conversation
  const { data: senderDevice } = await client
    .from('devices')
    .select('id, revoked_at')
    .eq('id', input.senderDeviceId)
    .eq('user_id', senderId)
    .maybeSingle();

  if (!senderDevice || senderDevice.revoked_at) {
    throw forbidden('Sender device is invalid or revoked.');
  }

  for (const envelope of Object.values(input.encryptedPayload.envelopes)) {
    const envObj = envelope as { senderUserId?: string; senderDeviceId?: string };
    if (
      envObj.senderUserId !== senderId ||
      envObj.senderDeviceId !== input.senderDeviceId
    ) {
      throw badRequest('Envelope sender metadata mismatch.');
    }
  }

  const { data, error } = await client
    .from('messages')
    .insert({
      id: input.messageId,
      conversation_id: input.conversationId,
      sender_id: senderId,
      sender_device_id: input.senderDeviceId,
      encrypted_payload: input.encryptedPayload,
      encryption_version: input.encryptionVersion,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      const { data: existing } = await client
        .from('messages')
        .select('*')
        .eq('id', input.messageId)
        .maybeSingle();
      if (existing) return existing;
    }
    throw forbidden('Failed to send message. Verify membership and block status.');
  }

  return data;
}

export async function fetchMessages(
  client: SupabaseClient,
  conversationId: string,
  beforeCursor?: string,
  limit = 50,
) {
  let query = client
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  if (beforeCursor) {
    query = query.lt('created_at', beforeCursor);
  }

  const { data, error } = await query;
  if (error) {
    throw forbidden('Unable to load conversation messages.');
  }
  return (data ?? []).reverse();
}

export async function markMessagesDelivered(
  client: SupabaseClient,
  conversationId: string,
  messageIds: string[],
) {
  const { data, error } = await client.rpc('acknowledge_messages_delivered', {
    conv_id: conversationId,
    msg_ids: messageIds,
  });
  if (error) {
    throw forbidden('Unable to acknowledge message delivery.');
  }
  return { acknowledged: data ?? 0 };
}

export async function markMessagesRead(
  client: SupabaseClient,
  conversationId: string,
  messageIds: string[],
  lastMessageId: string | null,
) {
  const { data, error } = await client.rpc('acknowledge_messages_read', {
    conv_id: conversationId,
    msg_ids: messageIds,
    last_msg_id: lastMessageId,
  });
  if (error) {
    throw forbidden('Unable to acknowledge read receipts.');
  }
  return { acknowledged: data ?? 0 };
}

export async function deleteMessage(
  client: SupabaseClient,
  conversationId: string,
  messageId: string,
  userId: string,
) {
  const { data, error } = await client
    .from('messages')
    .update({
      deleted_at: new Date().toISOString(),
      encrypted_payload: { v: 1, envelopes: {} },
    })
    .eq('id', messageId)
    .eq('conversation_id', conversationId)
    .eq('sender_id', userId)
    .select('id, deleted_at')
    .maybeSingle();

  if (error || !data) {
    throw notFound('Message not found or not owned by caller.');
  }
  return data;
}
