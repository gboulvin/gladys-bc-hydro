import { normalizeConfig } from '../src/config.js';

export const config = normalizeConfig({ username: 'a@b.ca', password: 'secret' });
export const touConfig = normalizeConfig({
  username: 'a@b.ca',
  password: 'secret',
  tou_enabled: true,
});

// 2026-01-10 08:00 in Vancouver (PST, UTC-8) is 16:00 UTC.
export const at = (day, h) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + (h + 8) * 3_600_000).toISOString();
export const NOW = new Date(at('2026-01-11', 10));

/** A fake BC Hydro client returning `intervals` (a function, to change them). */
export const fakeClientFactory = (intervals) => () => ({
  fetchIntervals: async () => (typeof intervals === 'function' ? intervals() : intervals),
});

export const usage = (kwhDay1, kwhDay2) => [
  { start: at('2026-01-09', 10), kwh: kwhDay1 },
  { start: at('2026-01-10', 10), kwh: kwhDay2 },
];
