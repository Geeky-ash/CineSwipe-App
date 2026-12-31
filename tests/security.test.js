import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const lock = JSON.parse(read('package-lock.json'));

test('all locked registry dependencies have pinned integrity hashes', () => {
  for (const [name, entry] of Object.entries(lock.packages)) {
    if (!name) continue;
    assert.equal(new URL(entry.resolved).origin, 'https://registry.npmjs.org', name);
    assert.match(entry.integrity, /^sha(512|384|256|1)-[A-Za-z0-9+/=]+$/, name);
  }
});

test('Capacitor Android stays outside the GHSA-rvm3-566m-v7fv affected range', () => {
  const version = lock.packages['node_modules/@capacitor/android'].version;
  const [major, minor, patch] = version.split('.').map(Number);
  assert.ok(major > 8 || (major === 8 && (minor > 3 || (minor === 3 && patch >= 5))), version);
});

test('Android disables backups, cleartext traffic and mixed content', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const config = JSON.parse(read('capacitor.config.json'));
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.equal(config.android.allowMixedContent, false);
  assert.equal(config.android.webContentsDebuggingEnabled, false);
  assert.equal(config.server.androidScheme, 'https');
});

test('Android FileProvider does not grant blanket filesystem access', () => {
  const paths = read('android/app/src/main/res/xml/file_paths.xml');
  assert.doesNotMatch(paths, /<external-path\b|<root-path\b|path="\."|path="\/"/);
  assert.match(paths, /<cache-path[^>]+path="shared\/"\s*\/>/);
});

test('Gradle distribution is pinned to a SHA-256 checksum', () => {
  assert.match(read('android/gradle/wrapper/gradle-wrapper.properties'), /distributionSha256Sum=[a-f0-9]{64}\b/);
});
