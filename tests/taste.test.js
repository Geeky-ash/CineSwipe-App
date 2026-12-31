import test from 'node:test';
import assert from 'node:assert/strict';
import { tasteQueue } from '../src/lib/taste.js';

test('disabled and unknown matching preferences never submit swipes',async()=>{
  const q=tasteQueue(()=>assert.fail());
  for(const flag of [false,null]) {
    const vote=q.vote(Promise.resolve(flag),14,1);
    await vote.undo();
  }
});

test('like, undo and pass retain order and use the original server receipt',async()=>{
  const calls=[];
  const q=tasteQueue(async(action,fields)=>{
    calls.push([action,fields]);
    return {receipt:'first'};
  });
  const like=q.vote(Promise.resolve(true),14,1);
  const restored=like.undo();
  q.vote(true,14,-1);
  await restored;
  await q.flush();
  assert.deepEqual(calls,[
    ['vote',{movie:14,positive:true}],['undo',{movie:14,receipt:'first'}],['vote',{movie:14,positive:false}],
  ]);
});

test('a failed matching write does not stall later votes',async()=>{
  const q=tasteQueue(async(_,args)=>{
    if(args.movie===1) throw Error('offline');
    return {receipt:'ok'};
  });
  await assert.rejects(q.vote(true,1,-1).saved,/offline/);
  assert.equal(await q.vote(true,2,1).saved,'ok');
});
