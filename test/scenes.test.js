import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { TRIGGERS, refreshUsage, resetUsage, setClientFactory } from '../src/usage.js';
import { BcHydroError } from '../src/bchydro.js';
import { normalizeConfig } from '../src/config.js';
import { config, fakeClientFactory, usage, NOW } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

beforeEach(() => {
  resetUsage();
  setClientFactory(null);
});

test('refresh_usage returns exactly the declared outputs', async () => {
  const gladys = createFakeGladys();
  setClientFactory(fakeClientFactory(usage(10, 5)));
  const outputs = await SCENE_ACTIONS.refresh_usage(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { refreshed: true, tier: 'step1', daily_kwh: 5, period_kwh: 15 });
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'refresh_usage').outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
});

test('refresh_usage reports a failure through its output instead of throwing', async () => {
  const gladys = createFakeGladys();
  setClientFactory(() => ({
    fetchIntervals: async () => {
      throw new BcHydroError('network', 'down');
    },
  }));
  const outputs = await SCENE_ACTIONS.refresh_usage(gladys, { fields: {}, config });
  assert.equal(outputs.refreshed, false);
  const none = await SCENE_ACTIONS.refresh_usage(gladys, { fields: {}, config: normalizeConfig() });
  assert.equal(none.refreshed, false);
});

test('trigger data only carries declared keys, and filter values are valid options', async () => {
  const gladys = createFakeGladys();
  let data = usage(10, 5);
  setClientFactory(fakeClientFactory(() => data));
  await refreshUsage(gladys, config, { now: NOW });
  data = usage(10, 60);
  await refreshUsage(gladys, config, { now: NOW });
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.TIER_CHANGED);
  const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [key, value] of Object.entries(event.data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared`);
    assert.ok(typeof value !== 'object');
  }
  const options = trigger.fields.find((f) => f.key === 'tier').options.map((o) => o.value);
  assert.ok(options.includes(event.data.tier));
});

test('the test_connection action answers a multi-language message', async () => {
  const gladys = createFakeGladys();
  setClientFactory(fakeClientFactory(usage(10, 5)));
  const ok = await ACTIONS.test_connection(gladys, { config });
  assert.match(ok.en, /15 kWh/);
  assert.ok(ok.fr && ok.de && ok.es);
  const missing = await ACTIONS.test_connection(gladys, { config: normalizeConfig() });
  assert.ok(missing.en && missing.es);
});
