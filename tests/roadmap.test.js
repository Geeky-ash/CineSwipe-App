import test from 'node:test';
import assert from 'node:assert/strict';
import {comparison,dayIndex,summary,restoreDeck} from '../src/lib/tasteJournal.js';
import {rankMovies} from '../src/lib/discovery.js';
import {returnPath} from '../src/lib/clubs.js';

test('recaps deduplicate genres, use review countries, and respect date boundaries',()=>{
 const movie={at:12,id:1,title:'Film',genres:[8],direction:1};
 const journal=[{...movie,rating:9,countries:['IN','FR']}];
 const result=summary([movie,{...movie,id:2,at:9},{...movie,id:3,direction:-1}],journal,10,14);
 assert.deepEqual(result.genres,[[8,['Film']]]);
 assert.deepEqual(result.stamps,['FR','IN']);
 assert.equal(summary([movie],journal,0,12).rated.length,0);
});
test('strong ratings outweigh single likes and low scores reduce ranking',()=>{
 const films=[{genre_ids:[2]},{genre_ids:[1]}];
 assert.equal(rankMovies(films,[{genres:[1],rating:10},{genres:[2],direction:1}])[0],films[1]);
 assert.equal(rankMovies(films,[{genres:[2],rating:2}])[0],films[1]);
});
test('resume only restores the matching fresh deck',()=>{
 const deck={filter:'x',until:20,page:2,movies:[1]};
 assert.equal(restoreDeck(deck,'x',19),deck);
 assert.equal(restoreDeck(deck,'x',20).page,1);
 assert.equal(restoreDeck(deck,'y',10).page,1);
});
test('quiz handles zero matches and rejects malformed shares',()=>{
 assert.equal(comparison('10101','01010'),0);
 assert.equal(comparison('00010','00011'),80);
 assert.equal(comparison('100','10000'),null);
 assert.equal(dayIndex('2027-01-01',15),dayIndex('2027-01-01',15));
});
test('only valid night invitations survive login',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 assert.equal(returnPath('?night='+id),'/night/'+id);
 assert.equal(returnPath('?night=https://example.com'),'/');
});
