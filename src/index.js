import Resolver from '@forge/resolver';
import { fetch } from '@forge/api';
import { PROJECTS, buildTrends, dailyCycles, dayRange } from './lib/trends';

const QMETRY = 'https://eu-qtm4j-cloud.qmetry.com/rest/api/latest';
const DAYS = [7, 14, 30];

const resolver = new Resolver();

async function qmetry(path, body) {
  const res = await fetch(`${QMETRY}${path}`, {
    method: 'POST',
    headers: { apiKey: process.env.QMETRY_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`QMetry ${path.split('?')[0]}: HTTP ${res.status}`);
  return res.json();
}

async function projectCycles(projectId) {
  const out = [];
  for (let startAt = 0; ; ) {
    const page = await qmetry(`/testcycles/search?maxResults=100&startAt=${startAt}&fields=id,key,summary`,
      { filter: { projectId } });
    out.push(...page.data);
    startAt += page.data.length;
    if (!page.data.length || startAt >= page.total) return out;
  }
}

async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

resolver.define('getTrends', async ({ payload, context }) => {
  const days = DAYS.includes(Number(payload?.days)) ? Number(payload.days) : 14;
  const current = context.extension?.project?.key || '';
  if (!process.env.QMETRY_API_KEY) return { error: 'Brak klucza QMetry (zmienna Forge QMETRY_API_KEY)' };
  const today = new Date().toISOString().slice(0, 10);
  const dates = dayRange(today, days);
  const byProject = await Promise.all(PROJECTS.map(async (project) => ({ project, cycles: await projectCycles(project.id) })));
  const daily = dailyCycles(byProject, dates[0], today);
  const summaries = Object.fromEntries(await inBatches(daily, 8, async (d) =>
    [d.cycle.id, (await qmetry(`/testcycles/${d.cycle.id}/testcases/summary`, { filter: {} })).data]));
  return { current, today, options: DAYS, selected: days, ...buildTrends(daily, summaries, today, days, current) };
});

export const handler = resolver.getDefinitions();
