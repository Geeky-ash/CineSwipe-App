export const ANDROID_CALLBACK = 'com.webdose.cineswipe://auth/callback';
export const PENDING_LOGIN = 'cine.native.oauth';
const MAX_LOGIN_AGE = 15 * 60 * 1000;

export function parseNativeCallback(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'com.webdose.cineswipe:' || url.hostname !== 'auth' ||
        url.pathname !== '/callback' || url.username || url.password || url.port) return null;
    // OAuth errors may appear in the query or fragment, but only PKCE codes are accepted.
    const error = url.searchParams.get('error') || new URLSearchParams(url.hash.slice(1)).get('error');
    const codes = url.searchParams.getAll('code');
    if (error) return { error: true };
    return codes.length === 1 && codes[0] && codes[0].length < 2048 ? { code: codes[0] } : null;
  } catch {
    return null;
  }
}

export function pendingLogin(storage, now = Date.now()) {
  try {
    const record = JSON.parse(storage.getItem(PENDING_LOGIN) || 'null');
    if (!record || !Number.isFinite(record.started) || record.started > now ||
        now - record.started > MAX_LOGIN_AGE || typeof record.search !== 'string' ||
        (record.search !== '' && !record.search.startsWith('?')) || record.search.length > 2048) return null;
    return record;
  } catch { return null; }
}

export async function completeNativeLogin(client, rawUrl, storage, now = Date.now()) {
  const callback = parseNativeCallback(rawUrl);
  const pending = pendingLogin(storage, now);
  if (!callback || !pending) return { ignored: true };
  // Consume the pending request before awaiting to prevent duplicate callbacks.
  storage.removeItem(PENDING_LOGIN);
  if (callback.error) return { error: true, search: pending.search };
  try {
    const { data, error } = await client.auth.exchangeCodeForSession(callback.code);
    return { success: !error && !!data?.session, error: !!error || !data?.session, search: pending.search };
  } catch {
    return { error: true, search: pending.search };
  }
}
