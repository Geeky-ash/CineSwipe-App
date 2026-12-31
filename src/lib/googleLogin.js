export async function startGoogleLogin(client, url, publicKey, redirectTo, openExternal) {
  if (!client) throw new Error('Sign-in is not configured. You can continue as a guest.');

  // The OAuth helper navigates immediately, so an offline project would
  // otherwise replace the login screen with a browser DNS error.
  let settings;
  try {
    const response = await fetch(url.replace(/\/$/, '') + '/auth/v1/settings', {
      headers: { apikey: publicKey },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Auth service unavailable');
    settings = await response.json();
  } catch {
    throw new Error('We couldn’t reach the sign-in service. Try again later or continue as a guest.');
  }
  if (settings?.external?.google === false) {
    throw new Error('Google sign-in is disabled. Try email instead.');
  }

  if (!openExternal) {
    return client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  }
  const response = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (response.error) return response;
  const authorize = new URL(response.data?.url || '');
  if (authorize.origin !== new URL(url).origin || authorize.pathname !== '/auth/v1/authorize') {
    throw new Error('Invalid sign-in URL. Please try again.');
  }
  await openExternal(authorize.href);
  return response;
}
