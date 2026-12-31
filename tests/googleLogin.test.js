import test from 'node:test';
import assert from 'node:assert/strict';
import { startGoogleLogin } from '../src/lib/googleLogin.js';

const origin = 'http://localhost:5173';
const project = 'https://project.example';

test('an unavailable project or disabled provider keeps the user on the login page', async (t) => {
  const signInWithOAuth = t.mock.fn();
  const login = () => startGoogleLogin({ auth: { signInWithOAuth } }, project, 'public', origin);
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('DNS'); });
  await assert.rejects(login(), /reach the sign-in service/);
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(login(), /reach the sign-in service/);
  request.mock.mockImplementation(async () => Response.json({ external: { google: false } }));
  await assert.rejects(login(), /disabled/);
  assert.equal(signInWithOAuth.mock.callCount(), 0);
});

test('enabled Google sign-in uses Supabase and returns to the current app origin', async (t) => {
  const signInWithOAuth = t.mock.fn(() => ({ error: null }));
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ external: { google: true } }));
  await startGoogleLogin({ auth: { signInWithOAuth } }, project + '/', 'public', origin);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, project + '/auth/v1/settings');
  assert.equal(options.headers.apikey, 'public');
  assert.deepEqual(signInWithOAuth.mock.calls[0].arguments, [
    { provider: 'google', options: { redirectTo: origin } },
  ]);
});

test('Android requests PKCE redirect and explicitly opens the system browser', async (t) => {
  const redirect = 'com.webdose.cineswipe://auth/callback';
  const authUrl = project + '/auth/v1/authorize?provider=google';
  const signInWithOAuth = t.mock.fn(async () => ({ data: { url: authUrl }, error: null }));
  const openExternal = t.mock.fn(async () => {});
  t.mock.method(globalThis, 'fetch', async () => Response.json({ external: { google: true } }));
  await startGoogleLogin({ auth: { signInWithOAuth } }, project, 'public', redirect, openExternal);
  assert.deepEqual(signInWithOAuth.mock.calls[0].arguments, [
    { provider: 'google', options: { redirectTo: redirect, skipBrowserRedirect: true } },
  ]);
  assert.deepEqual(openExternal.mock.calls[0].arguments, [authUrl]);
  signInWithOAuth.mock.mockImplementation(async () => ({ data: { url: 'https://other.example/auth/v1/authorize' }, error: null }));
  await assert.rejects(startGoogleLogin({ auth: { signInWithOAuth } }, project, 'public', redirect, openExternal), /Invalid sign-in URL/);
  assert.equal(openExternal.mock.callCount(), 1);
});
