// Read every match page independently of the history list's filters/pagination.
export async function loadMatches(fetcher = fetch, signal) {
  const jobs = new Map();
  for (let offset = 0; ; offset += 100) {
    const response = await fetcher(`/api/state-jobs?status=match&county=all&offset=${offset}`, {signal});
    const body = await response.json();
    if (!response.ok) throw Error(body.error || 'Unable to load matched jobs.');
    if (!Array.isArray(body.jobs) || body.offset !== offset || (body.has_more && !body.jobs.length)) throw Error('Unexpected matched jobs response.');
    for (const job of body.jobs) if (job.status === 'match' && !job.has_error) jobs.set(job.id, job);
    if (!body.has_more) return [...jobs.values()];
  }
}
