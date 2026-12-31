import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, discoverParams, newMovies, rankMovies, providerGroups } from '../src/lib/discovery.js';
import { mutual, pendingFilms, matchId } from '../src/lib/match.js';

const films = [1,2,3].map(id=>({id,genre_ids:[id],poster_path:'/poster.jpg'}));
test('filters pass through to TMDB, mood genres are alternatives',()=>{
  const base = discoverParams(defaults,[1,2],3);
  assert.equal(base.get('page'),'3');
  assert.equal(base.get('with_genres'),'1|2');
  assert(!base.has('with_runtime.lte'));
  const custom=discoverParams({language:'mr',year:'2020',genre:'18',rating:'7',runtime:'120'},[1,2],1);
  for (const [k,v] of Object.entries({with_original_language:'mr',primary_release_year:'2020',with_genres:'18','vote_average.gte':'7','with_runtime.lte':'120'})) assert.equal(custom.get(k),v);
});
test('pagination skips repeats, adult results and missing artwork',()=>{
  const seen=new Set();
  assert.deepEqual(newMovies([...films,...films,{id:8},{id:9,adult:true,poster_path:'/x'}],seen),films);
  assert.deepEqual(newMovies(films,seen),[]);
});
test('likes promote similar movies and skips reduce their rank, without mutating the source',()=>{
  assert.deepEqual(rankMovies(films,[{genres:[3],direction:1},{genres:[1],direction:-1}]).map(m=>m.id),[3,2,1]);
  assert.deepEqual(rankMovies(films,[]).map(m=>m.id),[1,2,3]);
});
test('watch providers stay regional and discard the shared TMDB redirect',()=>{
  const service={provider_name:'Netflix',provider_id:8};
  const data={results:{IN:{link:'https://www.themoviedb.org/movie/3/watch',rent:[service],ads:[]},GB:{link:'https://invalid.example',buy:[{}]}}};
  assert.equal(providerGroups(data,'IN')[0].label,'Rent');
  assert.deepEqual(providerGroups(data,'IN')[0].services,[service]);
  assert.equal(providerGroups(data,'IN')[0].link,undefined);
  assert.deepEqual(providerGroups(data,'US'),[]);
  assert.deepEqual(providerGroups(data,'GB'),[]);
});
test('matches only show mutual likes and both yes and no count as voted',()=>{
  assert.deepEqual(mutual(films,{1:true,2:true},{1:true,2:false,3:true}),[films[0]]);
  assert.deepEqual(pendingFilms(films,{1:false,2:true}),[films[2]]);
  assert(matchId('32c6871d-c929-41d2-9fe4-2e0ef959fc13'));
  assert(!matchId('https://example.com'));
});
