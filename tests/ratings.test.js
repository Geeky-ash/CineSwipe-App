import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingFields, scoreLabel, memberScore, criticFor, externalReviews } from '../src/lib/ratings.js';
import { returnPath } from '../src/lib/clubs.js';

test('only valid scores with at least one vote are displayed',()=>{
  assert.equal(scoreLabel(8.62,123),'8.6');
  for (const [score,votes] of [[0,0],[7,0],[NaN,4],[null,1],[11,4],[9,undefined]]) {
    assert.equal(scoreLabel(score,votes),null);
  }
});
test('ten-point votes round trip and legacy ratings are scaled',()=>{
  for (let n=1;n<=10;n++) {
    const row=ratingFields(n);
    assert.equal(memberScore(row),n);
    assert.equal(row.rating,Math.ceil(n/2));
  }
  assert.equal(memberScore({rating:4}),8);
  for (const n of [0,11,1.5,undefined]) assert.throws(()=>ratingFields(n));
});
test('critics match exact film IDs and missing coverage has no synthetic byline',()=>{
  assert.equal(criticFor('tt1375666').critic,'Roger Ebert');
  assert.equal(criticFor('tt15354916').critic,'Shubhra Gupta');
  assert.equal(criticFor('Inception'),null);
  assert.equal(criticFor(undefined),null);
  assert.equal(externalReviews({imdb_id:'tt1375666'}),'https://www.imdb.com/title/tt1375666/externalreviews/');
  assert.equal(externalReviews({imdb_id:'//example.org',title:'A & B'}),'https://www.rottentomatoes.com/search?search=A%20%26%20B');
});
test('sign in returns only to a numeric movie id',()=>{
  assert.equal(returnPath('?movie=27205'),'/movie/27205');
  assert.equal(returnPath('?movie=//example.com'),'/');
});
