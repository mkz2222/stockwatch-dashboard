import test from 'node:test';
import assert from 'node:assert/strict';
import {loadMatches} from '../dashboard/matched-jobs.mjs';

test('loads all match pages independently of history filters and deduplicates', async()=>{
  const urls=[];
  const jobs=await loadMatches(async url=>{
    urls.push(url);
    const offset=Number(new URL(url,'https://example.com').searchParams.get('offset'));
    return Response.json({offset,has_more:offset===0,jobs:offset===0?
      [{id:'1',status:'match'},{id:'2',status:'review'}]:
      [{id:'1',status:'match'},{id:'3',status:'match'},{id:'4',status:'match',has_error:true}]});
  });
  assert.deepEqual(jobs.map(j=>j.id),['1','3']);
  assert.deepEqual(urls,['/api/state-jobs?status=match&county=all&offset=0','/api/state-jobs?status=match&county=all&offset=100']);
});
test('empty matches and failed pages are distinguishable',async()=>{
  assert.deepEqual(await loadMatches(async()=>Response.json({offset:0,jobs:[],has_more:false})),[]);
  await assert.rejects(loadMatches(async()=>Response.json({error:'Unavailable'},{status:502})),/Unavailable/);
  await assert.rejects(loadMatches(async()=>Response.json({offset:0,jobs:[],has_more:true})),/Unexpected/);
});
test('passes cancellation signal to every page',async()=>{
  const controller=new AbortController();
  await loadMatches(async(url,options)=>{
    assert.equal(options.signal,controller.signal);
    return Response.json({offset:0,jobs:[],has_more:false});
  },controller.signal);
});
