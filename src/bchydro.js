// -----------------------------------------------------------------------------
// BC Hydro cloud client.
//
// BC Hydro has no public API: like the Home Assistant integration, this client
// signs in to the customer portal (https://app.bchydro.com) with the account
// credentials and reads the hourly consumption of the current billing period.
// The portal is not a documented interface and can change without notice: the
// two endpoints below are isolated here, and `parseIntervals` accepts the
// shapes seen on the portal. The code was written without access to a real
// account: check it against yours (see docs) and report any mismatch.
//
// `fetchImpl` is injectable, so the tests never touch the network. Never log
// the credentials, the cookies or a response body.
// -----------------------------------------------------------------------------

export const PORTAL_URL = 'https://app.bchydro.com';
export const LOGIN_PATH = '/BCHCustomerPortal/web/login.html';
export const CONSUMPTION_PATH = '/evportlet/web/consumption-data.html';

const TIMEOUT_MS = 20_000;

export class BcHydroError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BcHydroError';
    // 'auth' | 'network' | 'format'
    this.code = code;
  }
}

/** Keep only `name=value` of the Set-Cookie headers. */
function cookiesFrom(response, jar) {
  const setCookies = response.headers.getSetCookie?.() ?? [];
  for (const line of setCookies) {
    const [pair] = line.split(';');
    const [name, ...rest] = pair.split('=');
    jar.set(name.trim(), rest.join('='));
  }
}

const cookieHeader = (jar) =>
  [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

/**
 * Normalize the portal answer to `[{ start: ISO string, kwh: number }]`.
 * Accepted: an array, or an object holding the array under `intervals`,
 * `data` or `results`; each row has a start (`start`, `date` or `timestamp`)
 * and a consumption (`kwh`, `value` or `consumption`).
 */
export function parseIntervals(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : (payload?.intervals ?? payload?.data ?? payload?.results);
  if (!Array.isArray(rows)) {
    throw new BcHydroError('format', 'Unexpected consumption answer from BC Hydro');
  }
  return rows
    .map((row) => ({
      start: new Date(row.start ?? row.date ?? row.timestamp),
      kwh: Number(row.kwh ?? row.value ?? row.consumption),
    }))
    .filter((row) => !Number.isNaN(row.start.getTime()) && Number.isFinite(row.kwh))
    .map((row) => ({ start: row.start.toISOString(), kwh: row.kwh }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * @param {{ username: string, password: string }} credentials
 * @param {{ fetchImpl?: typeof fetch }} [options]
 */
export function createBcHydroClient({ username, password }, { fetchImpl = fetch } = {}) {
  const jar = new Map();

  async function request(path, init = {}) {
    let response;
    try {
      response = await fetchImpl(`${PORTAL_URL}${path}`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        ...init,
        headers: { ...init.headers, ...(jar.size ? { cookie: cookieHeader(jar) } : {}) },
      });
    } catch {
      throw new BcHydroError('network', 'BC Hydro is unreachable');
    }
    cookiesFrom(response, jar);
    return response;
  }

  return {
    async login() {
      const response = await request(LOGIN_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ email: username, password }).toString(),
      });
      // A refused login answers 401/403 (or goes back to the login page).
      const location = response.headers.get('location') ?? '';
      if (response.status === 401 || response.status === 403 || /login/i.test(location)) {
        throw new BcHydroError('auth', 'BC Hydro refused the credentials');
      }
      if (response.status >= 500) {
        throw new BcHydroError('network', `BC Hydro answered ${response.status}`);
      }
    },

    /** Hourly consumption of the current billing period. */
    async fetchIntervals() {
      if (jar.size === 0) await this.login();
      let response = await request(CONSUMPTION_PATH);
      if (response.status === 401 || response.status === 403) {
        // Expired session: sign in again, once.
        jar.clear();
        await this.login();
        response = await request(CONSUMPTION_PATH);
      }
      if (!response.ok) {
        throw new BcHydroError('network', `BC Hydro answered ${response.status}`);
      }
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new BcHydroError('format', 'Unexpected consumption answer from BC Hydro');
      }
      return parseIntervals(payload);
    },
  };
}
