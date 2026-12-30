import test from 'node:test';
import assert from 'node:assert/strict';
import { clubFields, clubList, returnPath } from '../src/lib/clubs.js';

test('club and match destinations survive login without accepting arbitrary redirects',()=>{
  const id='2e5c3168-b08a-48a1-9bb4-13fdd5b92483';
  assert.equal(returnPath('?club='+id),'/clubs?club='+id);
  assert.equal(returnPath('?match='+id),'/match/'+id);
  assert.equal(returnPath('?club=all'),'/clubs');
  for(const bad of ['//evil.example','javascript:alert(1)',id+'%26other=1','../profile']) {
    assert.equal(returnPath('?club='+bad),'/');
  }
});

test('club names normalize whitespace and reject empty or oversize fields',()=>{
  assert.deepEqual(clubFields(' Full   Frame ', ' Noir '),{title:'Full Frame',about:'Noir'});
  for(const name of ['  a  ','a'.repeat(51),'    ']) assert.equal(clubFields(name,'Films'),null);
  assert.equal(clubFields('Films','   '),null);
  assert.equal(clubFields('Films','a'.repeat(241)),null);
});

test('filtering uses memberships and public totals independently',()=>{
  const clubs=[{id:1,name:'Space',description:'Sci-Fi'},{id:2,name:'Comfort',description:'Comedy'}];
  const list=clubList(clubs,[{club:1}],[{club:1,members:2}],' sci-FI ',true);
  assert.equal(list.length,1);
  assert.equal(list[0].count,2);
  assert.equal(list[0].joined,true);
  assert.equal(clubList(clubs,[],[],'',true).length,0);
  assert.equal(clubList(clubs,[],[],'comfort',false)[0].count,0);
});
