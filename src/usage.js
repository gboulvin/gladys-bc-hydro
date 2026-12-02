// -----------------------------------------------------------------------------
// Usage refresh: read BC Hydro, compute the figures, publish the states and
// fire the scene events. Shared by the poll, the manifest action, the scene
// action and the widget so they all go through the same path.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createBcHydroClient, BcHydroError } from './bchydro.js';
import { hasCredentials } from './config.js';
import { summarize, currentRate, touPeriodAt, RATE_PERIODS } from './tariff.js';
import { FEATURE, idsOf } from './ids.js';

const logger = createLogger({ name: 'usage' });

export const TRIGGERS = { TIER_CHANGED: 'tier_changed', TOU_PERIOD_CHANGED: 'tou_period_changed' };

// Injectable for the tests (no network): `setClientFactory(() => fakeClient)`.
const defaultFactory = (config) =>
  createBcHydroClient({ username: config.username, password: config.password });
let clientFactory = defaultFactory;
export const setClientFactory = (factory) => {
  clientFactory = factory ?? defaultFactory;
  client = null;
  clientKey = null;
};

let client = null;
let clientKey = null;
let lastSummary = null;
let lastTier = null;
let lastRatePeriod = null;
let lastAttemptAt = null;

/** Latest figures computed, or null before the first read. */
export const getLastSummary = () => lastSummary;

/** Forget everything (tests, credential change). */
export function resetUsage() {
  client = null;
  clientKey = null;
  lastSummary = null;
  lastTier = null;
  lastRatePeriod = null;
  lastAttemptAt = null;
}

function clientFor(config) {
  const key = `${config.username}\n${config.password}`;
  if (!client || key !== clientKey) {
    client = clientFactory(config);
    clientKey = key;
  }
  return client;
}

async function publishSummary(gladys, summary) {
  const ids = idsOf(gladys);
  await gladys.publishChangedStates(
    [
      {
        device_feature_external_id: ids.feature(FEATURE.DAILY_CONSUMPTION),
        state: summary.latestKwh,
      },
      { device_feature_external_id: ids.feature(FEATURE.DAILY_COST), state: summary.latestCost },
      {
        device_feature_external_id: ids.feature(FEATURE.PERIOD_CONSUMPTION),
        state: summary.periodKwh,
      },
      { device_feature_external_id: ids.feature(FEATURE.CURRENT_RATE), state: summary.rate },
    ],
    { heartbeat: 6 * 60 * 60 * 1000 },
  );
  const label = summary.ratePeriod === RATE_PERIODS.STEPPED ? summary.tier : summary.ratePeriod;
  await gladys.publishState(ids.feature(FEATURE.TIER), { text: label });
}

// One event per CHANGE, never one per poll (the core caps the events/minute).
async function fireTriggers(gladys, summary) {
  const deviceId = idsOf(gladys).device;
  if (lastTier !== null && summary.tier !== lastTier) {
    await gladys.publishSceneEvent(TRIGGERS.TIER_CHANGED, {
      device: deviceId,
      tier: summary.tier,
      previous_tier: lastTier,
      period_kwh: summary.periodKwh,
    });
  }
  lastTier = summary.tier;
  if (lastRatePeriod !== null && summary.ratePeriod !== lastRatePeriod) {
    if (summary.ratePeriod !== RATE_PERIODS.STEPPED && lastRatePeriod !== RATE_PERIODS.STEPPED) {
      await gladys.publishSceneEvent(TRIGGERS.TOU_PERIOD_CHANGED, {
        device: deviceId,
        period: summary.ratePeriod,
        rate: summary.rate,
      });
    }
  }
  lastRatePeriod = summary.ratePeriod;
}

/**
 * Read BC Hydro and publish. Resolves the summary; throws a BcHydroError
 * ('config' when the credentials are missing).
 * @param {{ now?: Date }} [options]
 */
export async function refreshUsage(gladys, config, { now = new Date() } = {}) {
  if (!hasCredentials(config)) {
    throw new BcHydroError('config', 'BC Hydro credentials are not filled in');
  }
  lastAttemptAt = now.getTime();
  let intervals;
  try {
    intervals = await clientFor(config).fetchIntervals();
  } catch (err) {
    if (err instanceof BcHydroError) {
      logger.warn(`BC Hydro read failed (${err.code})`);
      await gladys.setConnectionStatus(false, connectionMessage(err.code)).catch(() => {});
    }
    throw err;
  }
  if (intervals.length === 0) {
    throw new BcHydroError('format', 'BC Hydro returned no consumption yet');
  }
  const summary = summarize(intervals, config, now);
  lastSummary = summary;
  await publishSummary(gladys, summary);
  await fireTriggers(gladys, summary);
  await gladys.setConnectionStatus(true).catch(() => {});
  return summary;
}

/** Re-evaluate the TOU period / rate from the last data, with no new read. */
export async function reevaluateRate(gladys, config, now = new Date()) {
  if (!lastSummary || !config.tou_enabled) return;
  const ratePeriod = touPeriodAt(now, config);
  lastSummary = { ...lastSummary, ratePeriod, rate: currentRate(now, lastSummary.tier, config) };
  await publishSummary(gladys, lastSummary);
  await fireTriggers(gladys, lastSummary);
}

/** Multi-language connection message for a failure code. */
export function connectionMessage(code) {
  const messages = {
    auth: {
      en: 'BC Hydro refused the credentials.',
      fr: 'BC Hydro a refusé les identifiants.',
      de: 'BC Hydro hat die Zugangsdaten abgelehnt.',
      es: 'BC Hydro rechazó las credenciales.',
    },
    config: {
      en: 'Enter your BC Hydro e-mail and password.',
      fr: 'Saisissez votre e-mail et votre mot de passe BC Hydro.',
      de: 'Geben Sie Ihre BC-Hydro-E-Mail und Ihr Passwort ein.',
      es: 'Introduzca su correo y contraseña de BC Hydro.',
    },
    format: {
      en: 'BC Hydro answered in an unexpected way.',
      fr: 'BC Hydro a répondu de façon inattendue.',
      de: 'BC Hydro hat unerwartet geantwortet.',
      es: 'BC Hydro respondió de forma inesperada.',
    },
    network: {
      en: 'BC Hydro is unreachable.',
      fr: 'BC Hydro est injoignable.',
      de: 'BC Hydro ist nicht erreichbar.',
      es: 'BC Hydro no está disponible.',
    },
  };
  return messages[code] ?? messages.network;
}

/**
 * Poll entry point. Gladys polls once a minute; BC Hydro is read at the
 * interval of the config (a failed read waits for it too, so a wrong password
 * is not retried every minute), and in between only the TOU period is
 * re-evaluated from the last data, which is free.
 */
export async function pollUsage(gladys, config, now = new Date()) {
  if (!hasCredentials(config)) return null;
  // A tolerance of half a poll tick: the ticks drift by a few milliseconds.
  const due =
    lastAttemptAt === null ||
    now.getTime() - lastAttemptAt >= config.poll_frequency * 1000 - 30_000;
  if (due) return refreshUsage(gladys, config, { now });
  await reevaluateRate(gladys, config, now);
  return lastSummary;
}
