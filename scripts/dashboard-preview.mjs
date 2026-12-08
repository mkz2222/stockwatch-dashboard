import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { activity } from '../netlify/functions/_shared/activity.mjs';
import { stateJobs } from '../netlify/functions/_shared/state-jobs.mjs';
const demo=process.argv.includes('--demo');
http.createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/api/state-jobs') {
    const env=demo?{get:k=>({BASE_L:'https://example.supabase.co',BASE_Y:'sb_secret_demo'}[k])}:{get:k=>process.env[k]};
    const sample=[{job_id:'541464',status:'not_match',has_error:false,checked_at:new Date().toISOString(),synced_at:new Date().toISOString(),job:{title:'Program Technician I/II',classification:'PROGRAM TECHNICIAN II',county:'San Bernardino County',department:'Employment Development Department',deadline:'12/12/2026',salary:'$3,833 – $4,804',telework:'In Office',published:'2026-12-02'},analysis:{title_match:true,matched_title:'Program Technician',location:'outside',city:'San Bernardino',address:'371 W 3rd St, San Bernardino, CA 92401',brief:'Demo record for layout testing.',reason:'Accepted alternative title; city outside preferred list.',title_evidence:{quote:'Shall Consider: PROGRAM TECHNICIAN'},location_evidence:{quote:'Position located at 371 W 3rd St, San Bernardino, CA 92401.'}}}];
    const response=await stateJobs(new Request('http://localhost'+req.url,{method:req.method}),env,demo?async url=>{
      const params=new URL(url).searchParams;
      return Response.json(sample.filter(r=>(!params.has('status')||params.get('status')==='eq.'+r.status)&&(!params.has('job->>county')||params.get('job->>county')==='eq.'+r.job.county)));
    }:fetch);
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  if(pathname==='/api/activity') {
    if(demo){
      const now=Date.now();
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify({fetched_at:new Date().toISOString(),runs:Array.from({length:5},(_,i)=>({id:String(i),started_at:new Date(now-i*3600000-4500).toISOString(),finished_at:new Date(now-i*3600000).toISOString(),status:i===1?'error':'success',results:[{symbol:'AAPL',status:'market_closed'},{symbol:'BTC/USD',status:i===1?'error':'outside_range',price:64123.45,error:i===1?'Price check failed. See the monitor logs for details.':undefined}]})),alerts:[{id:1,sent_at:new Date(now-7400000).toISOString(),message:'BTC/USD entered the target range\nPrice: 64,123.45\nObservation from the hourly monitor.'}]}));return;
    }
    const response=await activity(new Request('http://localhost'+req.url,{method:req.method}),{get:k=>process.env[k]});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  const files={'/':'index.html','/app.js':'app.js','/state-jobs.js':'state-jobs.js','/matched-jobs.mjs':'matched-jobs.mjs','/styles.css':'styles.css'};
  if(!files[pathname]){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',/\.m?js$/.test(pathname)?'text/javascript':pathname.endsWith('.css')?'text/css':'text/html');
  let content=await readFile(new URL('../dashboard/'+files[pathname],import.meta.url),'utf8');
  if(demo && pathname==='/')content=content.replace('Public dashboard','Demo · sample data');
  res.end(content);
}).listen(8888,'127.0.0.1',()=>console.log(`Dashboard: http://localhost:8888 (${demo?'sample data':'configured backend'})`));
