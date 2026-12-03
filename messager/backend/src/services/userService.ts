import type { SupabaseClient } from '@supabase/supabase-js';
import { badRequest } from '../utils/errors.js';

export async function searchUsers(client: SupabaseClient, query: string) {
  const { data, error } = await client.rpc('search_public_profiles', {
    search_query: query,
  });

  if (error) {
    throw badRequest('Unable to search users.');
  }
  return data ?? [];
}

export async function getOwnProfile(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw badRequest('Failed to load profile.');
  }
  return data;
}

export async function updateOwnProfile(
  client: SupabaseClient,
  userId: string,
  updates: { username?: string; displayName?: string; bio?: string | null },
) {
  const payload: Record<string, string | null> = {};
  if (updates.username !== undefined) payload.username = updates.username;
  if (updates.displayName !== undefined) payload.display_name = updates.displayName;
  if (updates.bio !== undefined) payload.bio = updates.bio;

  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('id, username, display_name, avatar_url, bio, created_at, updated_at')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      throw badRequest('Username is already taken.', 'USERNAME_TAKEN');
    }
    throw badRequest('Failed to update profile.');
  }

  return data;
}

export async function blockUser(
  client: SupabaseClient,
  blockerId: string,
  blockedUserId: string,
) {
  if (blockerId === blockedUserId) {
    throw badRequest('Cannot block yourself.');
  }
  const { error } = await client
    .from('user_blocks')
    .insert({ blocker_id: blockerId, blocked_id: blockedUserId });

  if (error && error.code !== '23505') {
    throw badRequest('Unable to block user.');
  }
}

export async function unblockUser(
  client: SupabaseClient,
  blockerId: string,
  blockedUserId: string,
) {
  const { error } = await client
    .from('user_blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedUserId);

  if (error) {
    throw badRequest('Unable to unblock user.');
  }
}

export async function reportUser(
  client: SupabaseClient,
  reporterId: string,
  reportedUserId: string,
  reason: string,
) {
  if (reporterId === reportedUserId) {
    throw badRequest('Cannot report yourself.');
  }
  const { error } = await client.from('reports').insert({
    reporter_id: reporterId,
    reported_user_id: reportedUserId,
    reason,
  });

  if (error) {
    throw badRequest('Unable to submit report.');
  }
}

export async function updatePrivacySettings(
  client: SupabaseClient,
  userId: string,
  settings: {
    showOnlineStatus: boolean;
    showLastSeen: boolean;
    sendReadReceipts: boolean;
    sendTypingIndicators: boolean;
  },
) {
  const { data, error } = await client
    .from('user_privacy_settings')
    .upsert(
      {
        user_id: userId,
        show_online_status: settings.showOnlineStatus,
        show_last_seen: settings.showLastSeen,
        send_read_receipts: settings.sendReadReceipts,
        send_typing_indicators: settings.sendTypingIndicators,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (error || !data) {
    throw badRequest('Failed to update privacy settings.');
  }
  return data;
}
