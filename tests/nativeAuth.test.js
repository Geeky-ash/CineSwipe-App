import test from 'node:test';
import assert from 'node:assert/strict';
import { ANDROID_CALLBACK, PENDING_LOGIN, completeNativeLogin, parseNativeCallback } from '../src/lib/nativeAuth.js';

const memory = () => {
  const values = new Map();
  return { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
};

test('native callback accepts only exact scheme, host, path and a single PKCE code', () => {
  assert.deepEqual(parseNativeCallback(ANDROID_CALLBACK + '?code=test-code'), { code: 'test-code' });
  assert.deepEqual(parseNativeCallback(ANDROID_CALLBACK + '?error=access_denied'), { error: true });
  for (const url of [
    'https://example.com/auth/callback?code=x',
    'com.webdose.cineswipe://other/callback?code=x',
    'com.webdose.cineswipe://auth/other?code=x',
    ANDROID_CALLBACK + '?code=a&code=b',
    ANDROID_CALLBACK + '#access_token=a&refresh_token=b',
  ]) assert.equal(parseNativeCallback(url), null);
});

test('native callback exchanges its code once and preserves the original destination', async (t) => {
  const storage = memory();
  const now = Date.now();
  storage.setItem(PENDING_LOGIN, JSON.stringify({ started: now, search: '?movie=27205' }));
  const exchangeCodeForSession = t.mock.fn(async () => ({ data: { session: {} }, error: null }));
  const client = { auth: { exchangeCodeForSession } };
  assert.deepEqual(await completeNativeLogin(client, ANDROID_CALLBACK + '?code=one', storage, now),
    { success: true, error: false, search: '?movie=27205' });
  assert.deepEqual(await completeNativeLogin(client, ANDROID_CALLBACK + '?code=one', storage, now), { ignored: true });
  assert.equal(exchangeCodeForSession.mock.callCount(), 1);
  assert.equal(exchangeCodeForSession.mock.calls[0].arguments[0], 'one');
});

test('unsolicited and expired callbacks are ignored, declined login is recoverable', async (t) => {
  const storage = memory();
  const now = Date.now();
  const exchangeCodeForSession = t.mock.fn();
  const client = { auth: { exchangeCodeForSession } };
  assert.deepEqual(await completeNativeLogin(client, ANDROID_CALLBACK + '?code=bad', storage, now), { ignored: true });
  storage.setItem(PENDING_LOGIN, JSON.stringify({ started: now - 16 * 60 * 1000, search: '' }));
  assert.deepEqual(await completeNativeLogin(client, ANDROID_CALLBACK + '?code=bad', storage, now), { ignored: true });
  storage.setItem(PENDING_LOGIN, JSON.stringify({ started: now, search: '' }));
  assert.deepEqual(await completeNativeLogin(client, ANDROID_CALLBACK + '?error=access_denied', storage, now), { error: true, search: '' });
  assert.equal(exchangeCodeForSession.mock.callCount(), 0);
});
