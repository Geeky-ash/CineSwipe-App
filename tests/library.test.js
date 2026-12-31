import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libraryItems, libraryExport } from '../src/lib/library.js';

test('library searches titles, people and review text without changing saved order', () => {
  const items = [{title:'Dune 10'}, {title:'Dune 2'}, {name:'Denis Villeneuve'}, {title:'Arrival',body:'A linguist'}];
  assert.deepEqual(libraryItems(items,' DUNE ', 'title'),[items[1], items[0]]);
  assert.equal(libraryItems(items,'denis','oldest')[0].name,'Denis Villeneuve');
  assert.equal(libraryItems(items,'linguist','newest')[0].title,'Arrival');
  assert.equal(libraryItems(items,'','oldest')[0].title,'Arrival');
  assert.equal(items[0].title,'Dune 10');
});

test('library sorts legacy and current ratings on the same scale and excludes account IDs from exports', () => {
  const rows = [{rating:4,author:'private'}, {score10:9,rating:5}];
  assert.equal(libraryItems(rows,'','score')[0].score10,9);
  const data = libraryExport([{movie_id:3,user_id:'private'}],[{actor_id:5,user_id:'private'}],rows);
  assert.deepEqual(data.reviews.map(r=>r.score),[8,9]);
  assert.equal(JSON.stringify(data).includes('private'),false);
});
