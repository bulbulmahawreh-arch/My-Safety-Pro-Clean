import {
  createClient as createSupabaseClient,
  SupabaseClient,
} from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('http') &&
      !supabaseUrl.includes('your-project')
  );
}

let cachedClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createSupabaseClient(
      supabaseUrl || 'https://placeholder.supabase.co',
      supabaseAnonKey || 'placeholder-key'
    );
  }
  return cachedClient;
}

// متوافق مع الاستيراد المباشر في safetyStorageService.ts
export const supabase: SupabaseClient = createClient();