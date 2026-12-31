import test from 'node:test';
import assert from 'node:assert/strict';
import { watchLink, titleIds, loadTitleIds } from '../src/lib/watchLinks.js';

const film = {id:27205,title:'Inception',imdb_id:'tt1375666'};
const provider = (provider_id,provider_name='Example')=>({provider_id,provider_name});
const claim = value=>({mainsnak:{datavalue:{value}}});
test('India opens the film directly on each listed Inception service',()=>{
  for (const [id,host,match] of [[8,'www.netflix.com','70131314'],[2336,'www.hotstar.com','1971000530'],
    [119,'www.primevideo.com','amzn1.dv.gti'],[2100,'www.primevideo.com','amzn1.dv.gti'],[2,'tv.apple.com','umc.cmc']]) {
    const {url,action}=watchLink(provider(id),film,'IN');
    assert.equal(action,'Movie');
    assert.equal(new URL(url).hostname,host);
    assert.ok(url.includes(match));
  }
});
test('missing IDs fall back to a provider search or homepage without using arbitrary domains',()=>{
  const movie={id:123,title:'A & B / हिन्दी?'};
  const netflix=watchLink(provider(8),movie,'IN');
  assert.equal(netflix.action,'Search');
  assert.equal(new URL(netflix.url).searchParams.get('q'),movie.title);
  assert.equal(watchLink(provider(99999,'JioHotstar'),movie,'IN').url,'https://www.hotstar.com/in');
  assert.equal(watchLink(provider(99999,'evil.example'),movie,'US'),null);
  assert.equal(watchLink(provider(2),film,'GB').action,'Search');
});
test('read exact identifiers and reject ambiguous, deprecated, malformed or mismatched claims',async t=>{
  const claims={P4947:[claim('27205')],P1874:[claim('70131314')],P11049:[claim('1971000530')],
    P14440:[claim('https://example.com')],P9586:[{...claim('umc.cmc.6loas01ow0w4lkatxxloz7a6e'),rank:'deprecated'}]};
  const ids=titleIds({claims},film);
  assert.deepEqual(ids,{netflix:'70131314',hotstar:'1971000530'});
  assert.deepEqual(titleIds({claims},{id:3}),{});
  assert.equal(watchLink(provider(8),film,'US',ids).url,'https://www.netflix.com/title/70131314');
  claims.P1874.push(claim('81234567'));
  assert.equal(titleIds({claims},film).netflix,undefined);
  const request=t.mock.method(globalThis,'fetch',async()=>Response.json({entities:{Q1:{claims}}}));
  assert.deepEqual(await loadTitleIds(film),{});
  assert.equal(request.mock.calls.length,0);
  assert.deepEqual(await loadTitleIds({...film,external_ids:{wikidata_id:'Q1'}}),{hotstar:'1971000530'});
});
