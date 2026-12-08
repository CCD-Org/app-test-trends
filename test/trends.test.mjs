import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, buildTrends, counts, cycleUrl, dailyCycles, dayRange, parseDaily, signed } from '../src/lib/trends.js';

const CCD = { key: 'CCD', id: 10004 };
const FRG = { key: 'FRG', id: 10007 };
const S = (pass, fail = 0, notRun = 0) => [
  { executionResult: { name: 'Pass' }, count: pass },
  { executionResult: { name: 'Fail' }, count: fail },
  { executionResult: { name: 'Not Executed' }, count: notRun },
];

test('daily cycle name -> component and date', () => {
  assert.deepEqual(parseDaily('Daily app-api - 2026-12-08'), { component: 'app-api', date: '2026-12-08' });
  assert.equal(parseDaily('Automated CCD - R-2027-03-16 (CCD-17)'), null);
  assert.equal(parseDaily('Daily app-api - 8.12.2026'), null);
});

test('date window crosses month end', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.deepEqual(dayRange('2026-12-02', 3), ['2026-11-30', '2026-12-01', '2026-12-02']);
});

test('only daily cycles inside the window are used', () => {
  const got = dailyCycles([{ project: CCD, cycles: [
    { id: 'a', key: 'CCD-TR-25', summary: 'Daily app-api - 2026-12-08' },
    { id: 'b', key: 'CCD-TR-9', summary: 'Daily app-api - 2026-11-01' },
    { id: 'c', key: 'CCD-TR-8', summary: 'Automated CCD - R-2027-03-16 (CCD-17)' },
  ] }], '2026-11-25', '2026-12-08');
  assert.deepEqual(got.map((d) => d.cycle.key), ['CCD-TR-25']);
});

test('executed = pass + fail, skipped not counted', () => {
  assert.deepEqual(counts(S(7, 1, 2)), { total: 10, pass: 7, fail: 1, skipped: 2, executed: 8 });
  assert.deepEqual(counts(undefined), { total: 0, pass: 0, fail: 0, skipped: 0, executed: 0 });
});

test('growth vs previous run and vs a run at least 7 days back', () => {
  const daily = [
    ['x1', 'app-api', '2026-11-30'], ['x2', 'app-api', '2026-12-01'], ['x3', 'app-api', '2026-12-07'], ['x4', 'app-api', '2026-12-08'],
  ].map(([id, component, date]) => ({ project: CCD, cycle: { id, key: id }, component, date }));
  const sums = { x1: S(5), x2: S(6), x3: S(8, 1), x4: S(9, 0, 1) };
  const { components, series } = buildTrends(daily, sums, '2026-12-08', 14);
  const c = components[0];
  assert.equal(c.last.executed, 9);
  assert.equal(c.delta1, 0);            // 9 vs 9 (8 pass + 1 fail)
  assert.equal(c.delta7, 3);            // vs 2026-12-01 (6)
  assert.equal(c.stale, false);
  assert.equal(series.length, 4);
});

test('single run has no reference; stale when no run today; current project first', () => {
  const daily = [
    { project: CCD, cycle: { id: 'a', key: 'CCD-TR-25' }, component: 'app-api', date: '2026-12-07' },
    { project: FRG, cycle: { id: 'b', key: 'FRG-TR-7' }, component: 'app-test-trends', date: '2026-12-08' },
  ];
  const { components } = buildTrends(daily, { a: S(9), b: S(4) }, '2026-12-08', 7, 'FRG');
  assert.deepEqual(components.map((c) => c.component), ['app-test-trends', 'app-api']);
  assert.equal(components[0].delta1, null);
  assert.equal(components[1].stale, true);
  assert.equal(signed(components[0].delta1), '-');
  assert.equal(signed(3), '+3');
  assert.equal(signed(-1), '-1');
});

test('cycle link opens QMetry TestCycleDetail on this site', () => {
  assert.equal(cycleUrl(CCD, { id: '07gUz4qt5A', key: 'CCD-TR-25' }),
    '/jira/apps/8b7b816c-2b85-4e73-ae22-aa0e6f0407ec/53926dc7-47de-4878-9fc2-5033dde60120'
    + '/TestCycleDetail/07gUz4qt5A?projectId=10004&projectKey=CCD');
});
