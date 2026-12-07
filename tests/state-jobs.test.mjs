import test from 'node:test';
import assert from 'node:assert/strict';
import {stateJobs} from '../netlify/functions/_shared/state-jobs.mjs';
const env={get:k=>({BASE_L:'https://example.supabase.co',BASE_Y:'sb_secret_test',STOCKWATCH_DEVICE_ID:'raspberrypi'}[k])};
test('bounded device-scoped projection preserves outside city and strips private data',async()=>{
  const urls=[];
  const response=await stateJobs(new Request('https://example.test/api/state-jobs?device_id=evil&limit=999&status=error'),env,async url=>{
    const u=new URL(url);urls.push(u);
    return Response.json([{job_id:'541464',status:'error',has_error:true,job:{title:'Tech',url:'javascript:bad',private:'secret'},error:'secret',content:'raw',analysis:{city:'San Bernardino',title_match:true,location:'outside',location_evidence:{quote:'Position located in San Bernardino.'},private:'secret'}}]);
  });
  const body=await response.json();assert.equal(response.status,200);
  assert.equal(body.jobs[0].analysis.city,'San Bernardino');assert.equal(body.jobs[0].has_error,true);
  assert.ok(body.jobs[0].url.startsWith('https://calcareers.ca.gov/'));
  assert.ok(!JSON.stringify(body).includes('secret'));assert.ok(!JSON.stringify(body).includes('javascript:'));
  urls.forEach(u=>{assert.equal(u.searchParams.get('device_id'),'eq.raspberrypi');assert.ok(Number(u.searchParams.get('limit'))<=101)});
});
test('rejects writes and invalid filters without querying',async()=>{
  const never=()=>{throw Error('must not call')};
  assert.equal((await stateJobs(new Request('https://x.test',{method:'POST'}),env,never)).status,405);
  for(const query of ['offset=-1','status=bad','county=bad']) assert.equal((await stateJobs(new Request('https://x.test/?'+query),env,never)).status,400);
});
test('upstream errors are generic and not cached',async()=>{
  const r=await stateJobs(new Request('https://x.test'),env,async()=>new Response('secret',{status:500}));
  assert.equal(r.status,502);assert.equal(r.headers.get('cache-control'),'no-store');assert.ok(!(await r.text()).includes('secret'));
});
test('pagination has a stable bounded page and more flag',async()=>{
  const r=await stateJobs(new Request('https://x.test?offset=100'),env,async()=>Response.json(Array.from({length:101},(_,i)=>({job_id:String(i),job:{}}))));
  const body=await r.json();assert.equal(body.jobs.length,100);assert.equal(body.offset,100);assert.equal(body.has_more,true);
});
