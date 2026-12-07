// Public read-only projection of job facts. Credentials and full posting text stay private.
export async function stateJobs(request, env, fetcher = fetch) {
  const reply = (body, status = 200) => Response.json(body, {status, headers: {
    'Cache-Control': status === 200 ? 'public, max-age=30, s-maxage=60' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }});
  if (request.method !== 'GET') return reply({error:'Method not allowed'},405);
  const url = (env.get('BASE_L') || '').replace(/\/$/, '');
  const key = env.get('BASE_Y') || '';
  const device = env.get('STOCKWATCH_DEVICE_ID') || 'raspberrypi';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key.startsWith('sb_secret_') || !/^[A-Za-z0-9_-]{1,64}$/.test(device)) return reply({error:'Dashboard connection is not configured yet.'},503);
  const query = new URL(request.url).searchParams;
  const offset = query.get('offset') || '0', status = query.get('status') || 'all', county = query.get('county') || 'all';
  if (!/^(0|[1-9]\d{0,5})$/.test(offset) || !['all','match','review','not_match','error','pending','expired','fetched','local_filtered'].includes(status) || !['all','Los Angeles County','Orange County','San Bernardino County'].includes(county)) return reply({error:'Invalid filter.'},400);
  const read = async params => {
    params.device_id = `eq.${device}`;
    const res = await fetcher(`${url}/rest/v1/state_jobs?${new URLSearchParams(params)}`, {headers:{apikey:key,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error('Upstream failed');
    const rows = await res.json();
    if (!Array.isArray(rows)) throw Error('Invalid upstream response');
    return rows;
  };
  const fields = 'job_id,job,analysis,status,has_error,checked_at,first_seen,last_seen,synced_at';
  const params = {select:fields,order:'last_seen.desc,job_id.desc',limit:'101',offset};
  if (status !== 'all') params.status = `eq.${status}`;
  if (county !== 'all') params['job->>county'] = `eq.${county}`;
  const text = (value, max=600) => typeof value === 'string' ? value.slice(0,max) : null;
  try {
    const [rows, latest] = await Promise.all([read(params), read({select:'checked_at,synced_at',order:'checked_at.desc.nullslast,job_id.desc',limit:'1'})]);
    return reply({fetched_at:new Date().toISOString(),last_checked:latest[0]?.checked_at || null,
      last_synced:latest[0]?.synced_at || null, offset:Number(offset), has_more:rows.length > 100,
      jobs:rows.slice(0,100).map(row => {
        const job = row.job || {}, a = row.analysis;
        const projected = {};
        for (const field of ['title','classification','county','department','salary','telework','deadline','published']) projected[field] = text(job[field]);
        const id = /^\d+$/.test(row.job_id) ? row.job_id : null;
        return {id,...projected,url:id ? `https://calcareers.ca.gov/CalHrPublic/Jobs/JobPosting.aspx?JobControlId=${id}` : null,
          status:text(row.status,30),has_error:row.has_error===true,checked_at:row.checked_at,
          first_seen:row.first_seen,last_seen:row.last_seen,synced_at:row.synced_at,
          analysis:a && typeof a === 'object' ? {title_match:a.title_match===true,matched_title:text(a.matched_title),
            location:text(a.location,30),city:text(a.city),address:text(a.address),brief:text(a.brief),reason:text(a.reason),
            title_evidence:text(a.title_evidence?.quote,2000),location_evidence:text(a.location_evidence?.quote,2000)} : null};
      })});
  } catch { return reply({error:'State job data is temporarily unavailable. Please try again shortly.'},502); }
}
