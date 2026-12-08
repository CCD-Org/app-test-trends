// Logika trendow (bez zaleznosci od Forge - testowana przez node --test).
// Zrodlo: cykle QMetry "Daily <komponent> - <RRRR-MM-DD>" zakladane co noc przez platforme (nightly-tests.yml).

// Projekty zespolow z QMetry (id projektu Jira = id projektu QMetry).
export const PROJECTS = [
  { key: 'CCD', id: 10004 },
  { key: 'CCD2', id: 10005 },
  { key: 'FRG', id: 10007 },
];

export const CYCLE_URL = '/jira/apps/8b7b816c-2b85-4e73-ae22-aa0e6f0407ec/53926dc7-47de-4878-9fc2-5033dde60120'
  + '/TestCycleDetail/{cycleId}?projectId={projectId}&projectKey={projectKey}';

const DAILY = /^Daily (\S+) - (\d{4}-\d{2}-\d{2})$/;

/** "Daily app-api - 2026-12-08" -> { component, date } albo null. */
export function parseDaily(summary) {
  const m = DAILY.exec((summary || '').trim());
  return m ? { component: m[1], date: m[2] } : null;
}

export function cycleUrl(project, cycle, template = CYCLE_URL) {
  const v = { projectKey: project.key, projectId: project.id, cycleKey: cycle.key, cycleId: cycle.id };
  return template.replace(/\{(\w+)\}/g, (m, k) => encodeURIComponent(v[k] ?? ''));
}

/** RRRR-MM-DD przesuniete o n dni (UTC). */
export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Dni okna [od, ..., do] wlacznie. */
export function dayRange(today, days) {
  return Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
}

/** Cykle projektow -> tylko dzienne z okna: [{ project, cycle, component, date }]. */
export function dailyCycles(byProject, from, to) {
  const out = [];
  for (const { project, cycles } of byProject) {
    for (const c of cycles) {
      const d = parseDaily(c.summary);
      if (d && d.date >= from && d.date <= to) out.push({ project, cycle: c, ...d });
    }
  }
  return out;
}

/** Podsumowanie wykonan cyklu ([{executionResult: {name}, count}]) -> liczniki. Uruchomione = Pass + Fail + inne. */
export function counts(rows) {
  const t = { total: 0, pass: 0, fail: 0, skipped: 0, executed: 0 };
  for (const r of rows || []) {
    const n = r.count || 0;
    const name = r.executionResult?.name;
    t.total += n;
    if (name === 'Pass') t.pass += n;
    else if (name === 'Fail' || name === 'Blocked') t.fail += n;
    else if (name === 'Not Executed' || !name) t.skipped += n;
  }
  t.executed = t.total - t.skipped;
  return t;
}

/** Ostatni punkt serii z data <= date (albo null). */
function at(points, date) {
  let best = null;
  for (const p of points) if (p.date <= date && (!best || p.date > best.date)) best = p;
  return best;
}

/**
 * Dzienne cykle + ich podsumowania -> { days, components, series }.
 * components: przyrost wzgledem poprzedniego przebiegu i przebiegu sprzed >= 7 dni; series: punkty wykresu.
 */
export function buildTrends(daily, summaries, today, days, current = '') {
  const dates = dayRange(today, days);
  const per = {};
  for (const d of daily) {
    const t = counts(summaries[d.cycle.id]);
    (per[d.component] ??= { component: d.component, project: d.project.key, points: [] }).points.push({
      date: d.date, ...t, cycle: { key: d.cycle.key, url: cycleUrl(d.project, d.cycle) },
    });
  }
  const components = Object.values(per).map((c) => {
    const points = c.points.sort((a, b) => a.date.localeCompare(b.date));
    const last = points[points.length - 1];
    const prev = points.length > 1 ? points[points.length - 2] : null;
    const week = at(points, addDays(last.date, -7));
    return {
      component: c.component, project: c.project, points, last,
      delta1: prev ? last.executed - prev.executed : null,
      delta7: week ? last.executed - week.executed : null,
      stale: last.date < today,
    };
  }).sort((a, b) => (b.project === current) - (a.project === current)
    || a.project.localeCompare(b.project) || a.component.localeCompare(b.component));
  const series = components.flatMap((c) => c.points.map((p) => ({ date: p.date, component: c.component, executed: p.executed })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.component.localeCompare(b.component));
  return { days: dates, components, series };
}

/** Przyrost jako tekst: +3, -1, 0, "-" gdy brak punktu odniesienia. */
export function signed(n) {
  if (n === null || n === undefined) return '-';
  return n > 0 ? `+${n}` : String(n);
}
