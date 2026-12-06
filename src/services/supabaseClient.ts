import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Online publishing is not configured here yet. Your island can still be saved locally.');
  client = createClient(url, key, {
    auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true },
    global: { fetch: async (input, init) => {
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (init?.signal?.aborted) abort();
      init?.signal?.addEventListener('abort', abort, {once:true});
      const timeout = window.setTimeout(abort, 20000);
      try { return await fetch(input, {...init, signal:controller.signal}); }
      finally { window.clearTimeout(timeout); init?.signal?.removeEventListener('abort', abort); }
    } },
  });
  return client;
}

const PENDING = 'little-sea-stories.pending-publish';
export function rememberPublish(localId: string) {
  try { localStorage.setItem(PENDING, JSON.stringify({localId, at:Date.now()})); } catch { /* The draft itself remains in IndexedDB. */ }
}
export function pendingPublish(): string | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING) ?? 'null');
    return p && typeof p.localId === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(p.localId)
      && typeof p.at === 'number' && Date.now()-p.at < 86400000 ? p.localId : null;
  } catch { return null; }
}
export function clearPendingPublish() { try { localStorage.removeItem(PENDING); } catch { /* Optional return intent. */ } }
export function isAuthReturn() { return /(?:^#|&)(?:access_token|error_description|error)=/.test(location.hash) || new URLSearchParams(location.search).has('code'); }

// Shared promise also handles React StrictMode's development effect replay.
let authReturn: Promise<string|null>|null = null;
export function finishAuthReturn(): Promise<string|null> {
  if(authReturn)return authReturn;
  if(!isAuthReturn())return Promise.resolve(null);
  authReturn=(async()=>{
    const {error}=await getSupabase().auth.getSession();
    if(error)throw new Error('Email confirmation did not finish. Your draft is safe. Sign in again from Publish.');
    const pending=pendingPublish(), route=pending?`island/${pending}/edit`:'ocean';
    history.replaceState(null,'',`${location.pathname}#/${route}`);
    return route;
  })();
  return authReturn;
}
