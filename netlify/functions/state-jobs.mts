import { stateJobs } from './_shared/state-jobs.mjs';
export default async (request: Request) => stateJobs(request, Netlify.env);
export const config = { path: '/api/state-jobs' };
