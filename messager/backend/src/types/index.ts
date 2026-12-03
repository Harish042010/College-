import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  authUser?: User;
  userClient?: SupabaseClient;
  requestId?: string;
}
