// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module provides
// the defaults and normalizes the received object, so the rest of the code
// never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the
// manifest `config_schema`. Prices are in CAD per kWh and are approximate:
// BC Hydro revises them every April, the user can adjust them.
export const DEFAULT_CONFIG = {
  // Step 1 allowance: 1 350 kWh per 60-day billing period = 22.5 kWh per day.
  step1_threshold_per_day: 22.5,
  step1_rate: 0.0959,
  step2_rate: 0.1408,
  tou_enabled: false,
  tou_peak_start: 16,
  tou_peak_end: 21,
  tou_peak_rate: 0.2,
  tou_off_peak_rate: 0.08,
  // Seconds between two reads. BC Hydro publishes a day at a time: one hour is plenty.
  poll_frequency: 3600,
  username: '',
  password: '',
};

const NUMBER_KEYS = [
  'step1_threshold_per_day',
  'step1_rate',
  'step2_rate',
  'tou_peak_start',
  'tou_peak_end',
  'tou_peak_rate',
  'tou_off_peak_rate',
  'poll_frequency',
];

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG, ...raw };
  for (const key of NUMBER_KEYS) {
    const given = raw[key] === '' || raw[key] === null ? undefined : raw[key];
    const value = Number(given ?? DEFAULT_CONFIG[key]);
    // An emptied field arrives as '' / NaN: fall back to the default.
    config[key] = Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  }
  config.tou_enabled = raw.tou_enabled === true || raw.tou_enabled === 'true';
  config.username = typeof raw.username === 'string' ? raw.username.trim() : '';
  config.password = typeof raw.password === 'string' ? raw.password : '';
  return config;
}

/** Are the BC Hydro credentials filled in? */
export const hasCredentials = (config) => Boolean(config.username && config.password);
