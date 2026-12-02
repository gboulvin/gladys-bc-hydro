import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { FEATURE, idsOf } from '../src/ids.js';
import {
  TRIGGERS,
  refreshUsage,
  pollUsage,
  resetUsage,
  setClientFactory,
  connectionMessage,
} from '../src/usage.js';
import { BcHydroError } from '../src/bchydro.js';
import { normalizeConfig } from '../src/config.js';
import { config, touConfig, fakeClientFactory, usage, at, NOW } from './helpers.js';

beforeEach(() => {
  resetUsage();
  setClientFactory(null);
});

const stateOf = (gladys, key) =>
  gladys.fake.states
    .filter((s) => s.device_feature_external_id === idsOf(gladys).feature(key))
    .at(-1);

test('Gladys accepts the discovery payload, every feature has its columns', async () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(devices.length, DEVICE_BLUEPRINTS.length);
  for (const feature of devices.flatMap((d) => d.features)) {
    assert.ok(feature.name, 'name');
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), feature.name);
    assert.ok(feature.min <= feature.max, feature.name);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('the device is polled every minute and routed back from its external_id', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(findBlueprintByDevice(gladys, device).key, 'account');
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
});

test('a refresh publishes the consumption, cost, rate and tier', async () => {
  const gladys = createFakeGladys();
  setClientFactory(fakeClientFactory(usage(10, 5)));
  const summary = await refreshUsage(gladys, config, { now: NOW });
  assert.equal(summary.periodKwh, 15);
  assert.equal(stateOf(gladys, FEATURE.DAILY_CONSUMPTION).state, 5);
  assert.equal(stateOf(gladys, FEATURE.PERIOD_CONSUMPTION).state, 15);
  assert.equal(stateOf(gladys, FEATURE.DAILY_COST).state, 0.48);
  assert.equal(stateOf(gladys, FEATURE.CURRENT_RATE).state, config.step1_rate);
  assert.deepEqual(
    stateOf(gladys, FEATURE.TIER).state ?? stateOf(gladys, FEATURE.TIER).text,
    'step1',
  );
});

test('a refresh without credentials is a config error, with no read', async () => {
  const gladys = createFakeGladys();
  setClientFactory(() => assert.fail('must not read'));
  await assert.rejects(refreshUsage(gladys, normalizeConfig(), { now: NOW }), { code: 'config' });
});

test('a failed read throws and reports the connection as down', async () => {
  const gladys = createFakeGladys();
  setClientFactory(() => ({
    fetchIntervals: async () => {
      throw new BcHydroError('auth', 'no');
    },
  }));
  await assert.rejects(refreshUsage(gladys, config, { now: NOW }), { code: 'auth' });
  assert.ok(connectionMessage('auth').fr && connectionMessage('unknown').en);
});

test('tier_changed fires once when the period crosses Step 1, never on the first read', async () => {
  const gladys = createFakeGladys();
  let data = usage(10, 5);
  setClientFactory(fakeClientFactory(() => data));
  await refreshUsage(gladys, config, { now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read: no event');
  await refreshUsage(gladys, config, { now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'same tier: no event');

  data = usage(10, 60);
  await refreshUsage(gladys, config, { now: NOW });
  await refreshUsage(gladys, config, { now: NOW });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.TIER_CHANGED);
  assert.equal(event.data.tier, 'step2');
  assert.equal(event.data.previous_tier, 'step1');
  assert.equal(event.data.device, idsOf(gladys).device);
});

test('tou_period_changed fires when the poll crosses a peak boundary', async () => {
  const gladys = createFakeGladys();
  setClientFactory(fakeClientFactory(usage(10, 5)));
  await refreshUsage(gladys, touConfig, { now: new Date(at('2026-01-11', 15)) });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  // Not due for a new read: only the period is re-evaluated.
  await pollUsage(gladys, touConfig, new Date(at('2026-01-11', 16)));
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.TOU_PERIOD_CHANGED);
  assert.equal(gladys.fake.sceneEvents[0].data.period, 'peak');
  assert.equal(gladys.fake.sceneEvents[0].data.rate, touConfig.tou_peak_rate);
});

test('the poll reads BC Hydro at the configured interval only', async () => {
  const gladys = createFakeGladys();
  let reads = 0;
  setClientFactory(
    fakeClientFactory(() => {
      reads += 1;
      return usage(10, 5);
    }),
  );
  const t0 = NOW.getTime();
  await pollUsage(gladys, config, new Date(t0));
  await pollUsage(gladys, config, new Date(t0 + 60_000));
  await pollUsage(gladys, config, new Date(t0 + 30 * 60_000));
  assert.equal(reads, 1);
  await pollUsage(gladys, config, new Date(t0 + 3600_000));
  assert.equal(reads, 2);
  assert.equal(await pollUsage(createFakeGladys(), normalizeConfig(), NOW), null);
});
