import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBcHydroClient, parseIntervals, BcHydroError } from '../src/bchydro.js';

const reply = (status, body, headers = {}) => {
  const h = new Headers(headers);
  h.getSetCookie = () => (headers['set-cookie'] ? [headers['set-cookie']] : []);
  return { status, ok: status >= 200 && status < 300, headers: h, json: async () => body };
};

test('parseIntervals accepts the known shapes, sorts and drops bad rows', () => {
  const rows = parseIntervals({
    data: [
      { date: '2026-01-10T11:00:00Z', value: '2' },
      { start: '2026-01-10T10:00:00Z', kwh: 1.5 },
      { start: 'nope', kwh: 1 },
      { start: '2026-01-10T12:00:00Z', kwh: 'x' },
    ],
  });
  assert.deepEqual(rows, [
    { start: '2026-01-10T10:00:00.000Z', kwh: 1.5 },
    { start: '2026-01-10T11:00:00.000Z', kwh: 2 },
  ]);
  assert.throws(() => parseIntervals({ nothing: 1 }), { code: 'format' });
});

test('the client signs in, keeps the cookie and reads the intervals', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.includes('login')) return reply(200, null, { 'set-cookie': 'sid=abc; Path=/' });
    return reply(200, [{ start: '2026-01-10T10:00:00Z', kwh: 1 }]);
  };
  const client = createBcHydroClient({ username: 'a@b.ca', password: 'pw' }, { fetchImpl });
  assert.equal((await client.fetchIntervals()).length, 1);
  assert.equal(calls[1].init.headers.cookie, 'sid=abc');
  assert.match(calls[0].init.body, /password=pw/);
});

test('a refused login is an auth error', async () => {
  const client = createBcHydroClient(
    { username: 'a', password: 'b' },
    { fetchImpl: async () => reply(401) },
  );
  await assert.rejects(client.fetchIntervals(), { code: 'auth' });
});

test('an expired session signs in again once', async () => {
  let reads = 0;
  const fetchImpl = async (url) => {
    if (url.includes('login')) return reply(200, null, { 'set-cookie': 'sid=x' });
    reads += 1;
    return reads === 1 ? reply(403) : reply(200, [{ start: '2026-01-10T10:00:00Z', kwh: 1 }]);
  };
  const client = createBcHydroClient({ username: 'a', password: 'b' }, { fetchImpl });
  assert.equal((await client.fetchIntervals()).length, 1);
  assert.equal(reads, 2);
});

test('network failures and bad bodies are typed errors', async () => {
  const down = createBcHydroClient(
    { username: 'a', password: 'b' },
    {
      fetchImpl: async () => {
        throw new Error('boom');
      },
    },
  );
  await assert.rejects(
    down.fetchIntervals(),
    (e) => e instanceof BcHydroError && e.code === 'network',
  );
  const bad = createBcHydroClient(
    { username: 'a', password: 'b' },
    {
      fetchImpl: async (url) =>
        url.includes('login')
          ? reply(200, null, { 'set-cookie': 'sid=x' })
          : { ...reply(200), json: async () => Promise.reject(new Error('html')) },
    },
  );
  await assert.rejects(bad.fetchIntervals(), { code: 'format' });
});
