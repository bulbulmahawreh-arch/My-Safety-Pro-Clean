import {
  createClient as createSupabaseClient,
  SupabaseClient,
} from '@supabase/supabase-js';

const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
const PLACEHOLDER_KEY = 'placeholder-anon-key';

function getSupabaseEnv() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseEnv();
  return Boolean(
    url &&
      anonKey &&
      /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) &&
      !url.includes('your-project')
  );
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function createClient(): SupabaseClient {
  const { url, anonKey } = getSupabaseEnv();
  const signature = `${url}::${anonKey}`;

  if (!isSupabaseConfigured()) {
    if (typeof window !== 'undefined') {
      console.error(
        '[Supabase] Missing or invalid NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY'
      );
    }
    return createSupabaseClient(PLACEHOLDER_URL, PLACEHOLDER_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  // إعادة إنشاء العميل تلقائياً إذا تغيّرت المتغيرات (مثلاً بعد إعادة التحميل)
  if (!cachedClient || cachedSignature !== signature) {
    cachedSignature = signature;
    cachedClient = createSupabaseClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: {
          apikey: anonKey,
        },
      },
    });
  }

  return cachedClient;
}

// متوافق مع الاستيراد المباشر في safetyStorageService.ts
export const supabase: SupabaseClient = createClient();