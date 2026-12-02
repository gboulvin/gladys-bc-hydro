import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig } from '../src/config.js';
import {
  dayOf,
  hourOf,
  daysBetween,
  isPeakHour,
  tierFor,
  steppedCost,
  currentRate,
  summarize,
  TIERS,
  RATE_PERIODS,
} from '../src/tariff.js';

const config = normalizeConfig();
const tou = normalizeConfig({ tou_enabled: true });

// 2026-01-10 08:00 in Vancouver (PST, UTC-8) is 16:00 UTC.
import { at as hour } from './helpers.js';

test('days and hours are read in British Columbia', () => {
  assert.equal(dayOf('2026-01-10T07:30:00Z'), '2026-01-09');
  assert.equal(hourOf('2026-01-10T07:30:00Z'), 23);
  assert.equal(daysBetween('2026-01-01', '2026-01-01'), 1);
  assert.equal(daysBetween('2026-01-01', '2026-03-01'), 60);
});

test('the peak window can wrap midnight and an empty window never peaks', () => {
  assert.equal(isPeakHour(16, config), true);
  assert.equal(isPeakHour(21, config), false);
  const wrap = { tou_peak_start: 22, tou_peak_end: 6 };
  assert.equal(isPeakHour(23, wrap), true);
  assert.equal(isPeakHour(3, wrap), true);
  assert.equal(isPeakHour(12, wrap), false);
  assert.equal(isPeakHour(5, { tou_peak_start: 5, tou_peak_end: 5 }), false);
});

test('the tier flips above the Step 1 allowance of the period', () => {
  assert.equal(tierFor(1350, 60, config), TIERS.STEP_1);
  assert.equal(tierFor(1351, 60, config), TIERS.STEP_2);
  assert.equal(tierFor(23, 1, config), TIERS.STEP_2);
});

test('a day straddling the allowance is split between the two prices', () => {
  const cost = steppedCost(20, 5, 22.5, config);
  assert.ok(Math.abs(cost - (2.5 * config.step1_rate + 2.5 * config.step2_rate)) < 1e-9);
  assert.equal(steppedCost(0, 10, 22.5, config), 10 * config.step1_rate);
  assert.equal(steppedCost(30, 10, 22.5, config), 10 * config.step2_rate);
});

test('currentRate follows the tier, or the TOU period when TOU is on', () => {
  assert.equal(currentRate(new Date(), TIERS.STEP_1, config), config.step1_rate);
  assert.equal(currentRate(new Date(), TIERS.STEP_2, config), config.step2_rate);
  assert.equal(currentRate(hour('2026-01-10', 17), TIERS.STEP_1, tou), tou.tou_peak_rate);
  assert.equal(currentRate(hour('2026-01-10', 10), TIERS.STEP_1, tou), tou.tou_off_peak_rate);
});

const intervals = [
  { start: hour('2026-01-09', 10), kwh: 10 },
  { start: hour('2026-01-10', 10), kwh: 2 },
  { start: hour('2026-01-10', 17), kwh: 3 },
];

test('summarize totals the period and prices the latest day on the steps', () => {
  const s = summarize(intervals, config, new Date(hour('2026-01-11', 10)));
  assert.equal(s.latestDay, '2026-01-10');
  assert.equal(s.latestKwh, 5);
  assert.equal(s.periodKwh, 15);
  assert.equal(s.periodDays, 2);
  assert.equal(s.allowanceKwh, 45);
  assert.equal(s.tier, TIERS.STEP_1);
  assert.equal(s.ratePeriod, RATE_PERIODS.STEPPED);
  assert.equal(s.latestCost, Math.round(5 * config.step1_rate * 100) / 100);
  assert.equal(s.step1Percent, 33);
});

test('summarize prices each hour with the TOU rates', () => {
  const s = summarize(intervals, tou, new Date(hour('2026-01-11', 17)));
  assert.equal(s.ratePeriod, RATE_PERIODS.PEAK);
  assert.equal(s.rate, tou.tou_peak_rate);
  assert.equal(s.latestCost, Math.round((2 * 0.08 + 3 * 0.2) * 100) / 100);
});

test('summarize reaches Step 2 when the period exceeds the allowance', () => {
  const big = [{ start: hour('2026-01-09', 10), kwh: 40 }];
  const s = summarize(big, config);
  assert.equal(s.tier, TIERS.STEP_2);
  assert.equal(s.rate, config.step2_rate);
});
