import type { SupabaseClient } from '@supabase/supabase-js';
import { badRequest, notFound } from '../utils/errors.js';

export async function listOwnDevices(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from('devices')
    .select(
      'id, user_id, device_name, identity_public_key, signing_public_key, signed_prekey_public, signed_prekey_signature, created_at, last_active_at, revoked_at',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw badRequest('Failed to list devices.');
  }
  return data ?? [];
}

export async function registerDevice(
  client: SupabaseClient,
  userId: string,
  input: {
    deviceName: string;
    identityPublicKey: string;
    signingPublicKey: string;
    signedPrekeyPublic: string;
    signedPrekeySignature: string;
    oneTimePrekeys: Array<{ keyId: string; publicKey: string }>;
  },
) {
  const { data: device, error } = await client
    .from('devices')
    .insert({
      user_id: userId,
      device_name: input.deviceName,
      identity_public_key: input.identityPublicKey,
      signing_public_key: input.signingPublicKey,
      signed_prekey_public: input.signedPrekeyPublic,
      signed_prekey_signature: input.signedPrekeySignature,
    })
    .select('*')
    .single();

  if (error || !device) {
    throw badRequest('Failed to register device key bundle.');
  }

  const { error: otkError } = await client.from('one_time_prekeys').insert(
    input.oneTimePrekeys.map((k) => ({
      device_id: device.id,
      key_id: k.keyId,
      public_key: k.publicKey,
    })),
  );

  if (otkError) {
    await client.from('devices').delete().eq('id', device.id);
    throw badRequest('Failed to store one-time prekeys.');
  }

  return device;
}

export async function replenishPrekeys(
  client: SupabaseClient,
  userId: string,
  deviceId: string,
  prekeys: Array<{ keyId: string; publicKey: string }>,
) {
  const { data: ownDevice } = await client
    .from('devices')
    .select('id, revoked_at')
    .eq('id', deviceId)
    .eq('user_id', userId)
    .maybeSingle();

  if (!ownDevice) {
    throw notFound('Device not found.');
  }
  if (ownDevice.revoked_at) {
    throw badRequest('Cannot replenish prekeys for a revoked device.');
  }

  const { error } = await client.from('one_time_prekeys').insert(
    prekeys.map((k) => ({
      device_id: deviceId,
      key_id: k.keyId,
      public_key: k.publicKey,
    })),
  );

  if (error) {
    throw badRequest('Failed to upload one-time prekeys.');
  }
  return { added: prekeys.length };
}

export async function rotateSignedPrekey(
  client: SupabaseClient,
  userId: string,
  deviceId: string,
  signedPrekeyPublic: string,
  signedPrekeySignature: string,
) {
  const { data, error } = await client
    .from('devices')
    .update({
      signed_prekey_public: signedPrekeyPublic,
      signed_prekey_signature: signedPrekeySignature,
      last_active_at: new Date().toISOString(),
    })
    .eq('id', deviceId)
    .eq('user_id', userId)
    .is('revoked_at', null)
    .select('id, signed_prekey_public, last_active_at')
    .maybeSingle();

  if (error || !data) {
    throw notFound('Active device not found.');
  }
  return data;
}

export async function revokeDevice(
  client: SupabaseClient,
  userId: string,
  deviceId: string,
) {
  const { data, error } = await client
    .from('devices')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', deviceId)
    .eq('user_id', userId)
    .select('id, revoked_at')
    .maybeSingle();

  if (error || !data) {
    throw notFound('Device not found.');
  }
  return data;
}

export async function claimRecipientBundles(
  client: SupabaseClient,
  targetUserId: string,
  skipDeviceIds: string[],
) {
  const { data, error } = await client.rpc('claim_recipient_key_bundles', {
    target_user_id: targetUserId,
    skip_device_ids: skipDeviceIds,
  });

  if (error) {
    throw badRequest('Unable to claim recipient key bundles.');
  }
  return data ?? [];
}
