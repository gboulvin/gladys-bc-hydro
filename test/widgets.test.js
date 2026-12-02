import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { refreshUsage, resetUsage, setClientFactory } from '../src/usage.js';
import { normalizeConfig } from '../src/config.js';
import { config, touConfig, fakeClientFactory, usage, NOW } from './helpers.js';

const widget = WIDGETS[STATUS_WIDGET];
const get = (gladys, cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

beforeEach(() => {
  resetUsage();
  setClientFactory(fakeClientFactory(usage(10, 5)));
});

test('before the first read and without credentials, the content is valid', async () => {
  const gladys = createFakeGladys();
  assert.deepEqual(validateWidgetContent(await get(gladys)), []);
  assert.deepEqual(validateWidgetContent(await get(gladys, normalizeConfig())), []);
});

test('after a read, the content shows tier, usage and rate, and is valid', async () => {
  const gladys = createFakeGladys();
  await refreshUsage(gladys, config, { now: NOW });
  const content = await get(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.length, 3);
});

test('with TOU on, the content adds the TOU period', async () => {
  const gladys = createFakeGladys();
  await refreshUsage(gladys, touConfig, { now: NOW });
  const content = await get(gladys, touConfig);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'status').items.length, 4);
});

test('the live tiles reference features the integration publishes', async () => {
  const gladys = createFakeGladys();
  const ids = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await get(gladys)).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(ids.has(tile.device_feature), tile.device_feature);
});

test('the refresh button reads BC Hydro and answers a toast', async () => {
  const gladys = createFakeGladys();
  const { action } = (await get(gladys)).components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, {
    actionKey: action.key,
    params: {},
    settings: {},
    config,
  });
  assert.ok(toast.en && toast.en.length <= 200 && toast.fr && toast.de && toast.es);
  assert.ok(gladys.fake.states.length > 0, 'the read published states');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'x', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
