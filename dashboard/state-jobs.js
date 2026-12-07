const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n;};
const time = v => v && Number.isFinite(new Date(v).getTime()) ? new Date(v).toLocaleString([], {dateStyle:'medium',timeStyle:'short'}) : 'Not yet';
const labels={match:'City match',review:'Location needs review',not_match:'Not matched',error:'Analysis error',pending:'Pending',expired:'Expired',fetched:'Awaiting analysis',local_filtered:'Title filtered'};
let data=null, offset=0, sequence=0, controller=null;
function renderJobs() {
  const list=$('state-jobs-list'), opened=new Set([...list.querySelectorAll('details[open]')].map(n=>n.dataset.id));
  list.replaceChildren();
  const search=$('jobs-search').value.trim().toLowerCase();
  const rows=data.jobs.filter(j=>[j.id,'JC-'+j.id,j.title,j.classification,j.analysis?.city,j.department].some(v=>String(v||'').toLowerCase().includes(search)));
  for(const j of rows){
    const details=el('details','run job-row');details.dataset.id=j.id;details.open=opened.has(j.id);
    const summary=el('summary'), icon=el('span',`status-icon${j.has_error?' warn':''}`,j.has_error?'!':j.status==='match'?'✓':'·');
    const title=el('div');title.append(el('div','run-title',`JC-${j.id} · ${j.title || j.classification}`),el('div','run-subtitle',`${j.department || ''} · ${j.county || ''}`));
    const end=el('div','run-end');end.append(el('span',`badge${j.has_error?' warn':''}`,labels[j.status]||j.status),el('span','chevron','⌄'));
    summary.append(icon,title,end);details.append(summary);
    const body=el('div','job-body');
    body.append(el('p','',`Classification: ${j.classification || 'Unknown'}`),el('p','',`Published: ${j.published || 'Unknown'} · Deadline: ${j.deadline || 'Unknown'}`),el('p','',`Salary: ${j.salary || 'Not listed'} · Telework: ${j.telework || 'Not listed'}`));
    if(j.has_error)body.append(el('p','error-banner','The latest analysis failed validation or processing. Any previous analysis below may be outdated; the Pi retains this job for retry.'));
    if(j.analysis){const a=j.analysis;
      const facts=el('dl','job-facts');
      for(const [label,value] of [['Actual city',a.city||'Unknown'],['Worksite address',a.address||'Unknown'],['Title match',a.title_match?a.matched_title:'No'],['Location decision',a.location||'Unknown']])facts.append(el('dt','',label),el('dd','',value));
      body.append(facts,el('p','',a.brief||''),el('p','',a.reason||''));
      for(const [label,quote] of [['Title evidence',a.title_evidence],['Location evidence',a.location_evidence]])if(quote){body.append(el('h3','',label),el('blockquote','',quote));}
    } else body.append(el('p','','No validated analysis yet.'));
    body.append(el('p','run-subtitle',`Last checked: ${time(j.checked_at)} · Synced: ${time(j.synced_at)}`));
    if(j.url && /^https:\/\/calcareers\.ca\.gov\//.test(j.url)){const link=el('a','','View CalCareers posting →');link.href=j.url;link.target='_blank';link.rel='noopener noreferrer';body.append(link);}
    details.append(body);list.append(details);
  }
  if(!rows.length)list.append(el('p','empty',search?'No jobs on this page match your search.':'No jobs match these filters.'));
  $('jobs-last').textContent=time(data.last_checked);
  $('jobs-health').textContent=!data.last_checked?'Awaiting first check':Date.now()-new Date(data.last_checked)>27*3600000?'No job check for over 27 hours':`Latest sync: ${time(data.last_synced)}`;
  $('jobs-count').textContent=rows.length;
  $('jobs-count-detail').textContent=`${data.jobs.length} records on page ${data.offset/100+1}`;
  $('jobs-matches').textContent=rows.filter(j=>j.status==='match').length;
  $('jobs-review').textContent=`${rows.filter(j=>j.status==='review').length} need location review · ${rows.filter(j=>j.has_error).length} errors`;
  $('jobs-page').textContent=`Page ${data.offset/100+1}`;
  $('jobs-prev').disabled=data.offset===0;$('jobs-next').disabled=!data.has_more;
}
async function refreshJobs(){
  const seq=++sequence;if(controller)controller.abort();controller=new AbortController();
  const timer=setTimeout(()=>controller?.abort(),15000);
  $('jobs-refresh').disabled=true;$('state-jobs-list').setAttribute('aria-busy','true');
  try{
    const params=new URLSearchParams({offset:String(offset),status:$('jobs-filter').value,county:$('jobs-county').value});
    const res=await fetch('/api/state-jobs?'+params,{signal:controller.signal});const body=await res.json();
    if(!res.ok)throw Error(body.error||'Unable to load state jobs.');
    if(!Array.isArray(body.jobs))throw Error('Unexpected state jobs response.');
    if(seq!==sequence)return;data=body;renderJobs();$('jobs-error').hidden=true;
    $('jobs-connection').textContent=`Updated ${time(body.fetched_at)} · Daily scan at 6 p.m. Pacific`;
  }catch(e){if(seq!==sequence)return;$('jobs-error').textContent=`${e.name==='AbortError'?'Request timed out.':e.message} ${data?'Showing the previously loaded page.':'Use Refresh jobs to try again.'}`;$('jobs-error').hidden=false;
    if(!data)$('state-jobs-list').replaceChildren(el('p','empty','State job data could not be loaded.'));
  }finally{clearTimeout(timer);if(seq===sequence){$('jobs-refresh').disabled=false;$('state-jobs-list').setAttribute('aria-busy','false');}}
}
function showTab(){const jobs=location.hash==='#state-jobs';$('stocks-view').hidden=jobs;$('jobs-view').hidden=!jobs;
  for(const [id,active] of [['stocks-tab',!jobs],['jobs-tab',jobs]]){if(active)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');}
  if(jobs)refreshJobs();
}
for(const id of ['jobs-filter','jobs-county'])$(id).addEventListener('change',()=>{offset=0;refreshJobs();});
$('jobs-search').addEventListener('input',()=>{if(data)renderJobs();});
$('jobs-refresh').addEventListener('click',refreshJobs);
$('jobs-prev').addEventListener('click',()=>{offset=Math.max(0,(data?.offset||0)-100);refreshJobs();});
$('jobs-next').addEventListener('click',()=>{if(data?.has_more){offset=data.offset+100;refreshJobs();}});
window.addEventListener('hashchange',showTab);
setInterval(()=>{if(!document.hidden&&!$('jobs-view').hidden)refreshJobs();},60000);
showTab();
