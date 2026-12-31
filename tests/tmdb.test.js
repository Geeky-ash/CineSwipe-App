import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchTrendingMovies, fetchUpcomingMovies, fetchMovieTrailer, searchMovies } from '../src/services/tmdb.js';

test('failed listings are safe to render', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 401 }));
  assert.deepEqual(await fetchTrendingMovies(), []);
  assert.deepEqual(await fetchUpcomingMovies(), []);
});

test('actor matches do not duplicate movies or include TV shows', async (t) => {
  const movie = { media_type: 'movie', id: 12 };
  const actor = { media_type: 'person', known_for: [movie, { media_type: 'tv', id: 13 }] };
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [actor, movie] }));
  assert.deepEqual(await searchMovies(' a '), []);
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(await searchMovies('A & B'), [movie]);
  assert.equal(new URL(request.mock.calls[0].arguments[0]).searchParams.get('query'), 'A & B');
});

test('YouTube embeds only receive YouTube video keys', async (t) => {
  const results = [{ site: 'Vimeo', type: 'Trailer', key: 'other' }];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ results }));
  assert.equal(await fetchMovieTrailer(1), null);
  results.push({ site: 'YouTube', type: 'Clip', key: 'clip' });
  assert.equal(await fetchMovieTrailer(1), 'clip');
  results.push({ site: 'YouTube', type: 'Trailer', key: 'trailer' });
  assert.equal(await fetchMovieTrailer(1), 'trailer');
});

import { streamingShelves } from '../src/lib/discovery.js';

test('streaming rows follow country catalogue availability and filter for subscriptions', () => {
  const rows = streamingShelves([{ provider_id: 2336, provider_name: 'JioHotstar' },
    { provider_id: 8, provider_name: 'Netflix' }, { provider_id: 999999 }], 'IN');
  assert.deepEqual(rows.map(row => row.title), ['On Netflix', 'On JioHotstar']);
  assert.equal(rows[1].params.watch_region, 'IN');
  assert.equal(rows[1].params.with_watch_providers, 2336);
  assert.equal(rows[1].params.with_watch_monetization_types, 'flatrate');
  assert.deepEqual(streamingShelves([], 'US'), []);
});

test('failed searches can be retried instead of looking like empty results', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  await assert.rejects(searchMovies('Dune'), /search failed/);
});
