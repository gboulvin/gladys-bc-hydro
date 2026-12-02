import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, hasCredentials, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces numeric strings and falls back on garbage', () => {
  const config = normalizeConfig({ step1_rate: '0.1', step2_rate: '', poll_frequency: 'abc' });
  assert.equal(config.step1_rate, 0.1);
  assert.equal(config.step2_rate, DEFAULT_CONFIG.step2_rate);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});

test('tou_enabled is a strict boolean', () => {
  assert.equal(normalizeConfig().tou_enabled, false);
  assert.equal(normalizeConfig({ tou_enabled: true }).tou_enabled, true);
  assert.equal(normalizeConfig({ tou_enabled: 'true' }).tou_enabled, true);
  assert.equal(normalizeConfig({ tou_enabled: 'no' }).tou_enabled, false);
});

test('hasCredentials needs both the e-mail and the password', () => {
  assert.equal(hasCredentials(normalizeConfig()), false);
  assert.equal(hasCredentials(normalizeConfig({ username: ' a@b.ca ' })), false);
  assert.equal(hasCredentials(normalizeConfig({ username: 'a@b.ca', password: 'x' })), true);
  assert.equal(normalizeConfig({ username: ' a@b.ca ' }).username, 'a@b.ca');
});
