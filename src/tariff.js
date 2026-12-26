// -----------------------------------------------------------------------------
// BC Hydro residential tariff maths. Pure functions: no network, no clock
// (the caller passes the date), so every rule is unit-tested.
//
// Two tariffs exist for a home:
//   - the default "two-step" rate: a first block (Step 1) of kWh per billing
//     period at a lower price, everything above it (Step 2) at a higher one;
//   - the optional Time-of-Use (TOU) rate: one price for the peak hours, one
//     for the rest of the day.
// The prices and thresholds change over time: they come from the config.
// -----------------------------------------------------------------------------

// BC Hydro bills in British Columbia: days and hours are read in that zone.
export const TIME_ZONE = 'America/Vancouver';

export const TIERS = { STEP_1: 'step1', STEP_2: 'step2' };
export const RATE_PERIODS = { PEAK: 'peak', OFF_PEAK: 'off_peak', STEPPED: 'stepped' };

// Intl formatters hold native memory the GC does not see: build it once and
// reuse it rather than creating one at every call.
const LOCAL_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

const partsOf = (date) => {
  const parts = LOCAL_PARTS.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
};

/** Local calendar day (YYYY-MM-DD) of an instant, in British Columbia. */
export const dayOf = (date) => partsOf(new Date(date)).day;

/** Local hour (0-23) of an instant, in British Columbia. */
export const hourOf = (date) => partsOf(new Date(date)).hour;

/** Round a money amount to the cent, and a consumption to the Wh. */
export const roundMoney = (value) => Math.round(value * 100) / 100;
export const roundKwh = (value) => Math.round(value * 1000) / 1000;

/** Whole days between two YYYY-MM-DD days, both included. */
export function daysBetween(startDay, endDay) {
  const ms = Date.parse(`${endDay}T00:00:00Z`) - Date.parse(`${startDay}T00:00:00Z`);
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

/** Is this local hour inside the peak window? The window may wrap midnight. */
export function isPeakHour(hour, { tou_peak_start: start, tou_peak_end: end }) {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** TOU period of an instant: 'peak' or 'off_peak'. */
export function touPeriodAt(date, config) {
  return isPeakHour(hourOf(date), config) ? RATE_PERIODS.PEAK : RATE_PERIODS.OFF_PEAK;
}

/** Step 1 allowance (kWh) of a billing period of `days` days. */
export const step1Allowance = (days, config) => config.step1_threshold_per_day * days;

/** Tier reached once `periodKwh` were used in a billing period of `days` days. */
export function tierFor(periodKwh, days, config) {
  return periodKwh > step1Allowance(days, config) ? TIERS.STEP_2 : TIERS.STEP_1;
}

/**
 * Cost of `kwh` consumed after `usedBefore` kWh of the period, on the stepped
 * rate: the part under the allowance at Step 1, the rest at Step 2.
 */
export function steppedCost(usedBefore, kwh, allowance, config) {
  const inStep1 = Math.max(0, Math.min(kwh, allowance - usedBefore));
  return inStep1 * config.step1_rate + (kwh - inStep1) * config.step2_rate;
}

/** Price per kWh in force at `date` (the TOU price, or the tier's one). */
export function currentRate(date, tier, config) {
  if (config.tou_enabled) {
    return touPeriodAt(date, config) === RATE_PERIODS.PEAK
      ? config.tou_peak_rate
      : config.tou_off_peak_rate;
  }
  return tier === TIERS.STEP_2 ? config.step2_rate : config.step1_rate;
}

/**
 * Turn hourly intervals `[{ start, kwh }]` of the billing period into the
 * figures the integration publishes. `now` only drives the "current" values.
 *
 * "Latest day" is the last day that has data: BC Hydro publishes with a lag,
 * so it is usually yesterday.
 */
export function summarize(intervals, config, now = new Date()) {
  const days = [...new Set(intervals.map((i) => dayOf(i.start)))].sort();
  const latestDay = days.at(-1) ?? null;
  const periodDays = days.length ? daysBetween(days[0], days.at(-1)) : 0;
  const periodKwh = intervals.reduce((sum, i) => sum + i.kwh, 0);

  const latest = intervals.filter((i) => dayOf(i.start) === latestDay);
  const latestKwh = latest.reduce((sum, i) => sum + i.kwh, 0);
  const beforeLatest = periodKwh - latestKwh;

  const allowance = step1Allowance(periodDays, config);
  const tier = tierFor(periodKwh, periodDays, config);

  let latestCost;
  if (config.tou_enabled) {
    latestCost = latest.reduce(
      (sum, i) =>
        sum +
        i.kwh *
          (isPeakHour(hourOf(i.start), config) ? config.tou_peak_rate : config.tou_off_peak_rate),
      0,
    );
  } else {
    latestCost = steppedCost(beforeLatest, latestKwh, allowance, config);
  }

  return {
    latestDay,
    latestKwh: roundKwh(latestKwh),
    latestCost: roundMoney(latestCost),
    periodKwh: roundKwh(periodKwh),
    periodDays,
    allowanceKwh: roundKwh(allowance),
    step1Percent: allowance > 0 ? Math.round((periodKwh / allowance) * 100) : 0,
    tier,
    ratePeriod: config.tou_enabled ? touPeriodAt(now, config) : RATE_PERIODS.STEPPED,
    rate: currentRate(now, tier, config),
  };
}
