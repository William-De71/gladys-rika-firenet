// -----------------------------------------------------------------------------
// The client of the RIKA Firenet cloud (https://www.rika-firenet.com), the
// service behind the RIKA Firenet app of RIKA and ANIMO pellet stoves.
//
// RIKA publishes no API: these are the routes of its web app, as the open
// source integrations of Home Assistant (Fockaert/rika-firenet-custom-component,
// MIT) and ioBroker (ioBroker.rika-firenet, MIT) use them; no code copied.
//   - `POST /web/login` (form: email, password): 302 to `/web/summary` and a
//     `connect.sid` session cookie (14 days); wrong credentials: 302 back to
//     `/web/login` (checked on the live service, 2026-12-08);
//   - `GET /web/summary`: the HTML page of the account, the stoves in
//     `<ul id="stoveList">` as links ending with the stove id;
//   - `GET /api/client/<id>/status`: the JSON of a stove (controls, sensors,
//     stoveFeatures, lastSeenMinutes, oem, stoveType); 401 without a session;
//   - `POST /api/client/<id>/controls`: the whole `controls` object back,
//     with the values changed; the answer says "OK".
// One request at a time per account; a 401 logs in again once.
// -----------------------------------------------------------------------------

const BASE_URL = 'https://www.rika-firenet.com';
const TIMEOUT_MS = 15 * 1000;
// RIKA stove ids are numbers in the links of the summary; anything else is
// refused before it reaches a URL.
const STOVE_ID = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * @description A refusal of the email or password.
 */
class AuthError extends Error {
  constructor(message = 'RIKA Firenet refused the email or the password') {
    super(message);
    this.name = 'AuthError';
  }
}

/**
 * @description An answer of RIKA Firenet the integration cannot use.
 */
class RikaApiError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'RikaApiError';
    this.status = status;
  }
}

/**
 * @description Decode the HTML entities of a stove name.
 * @param {string} text - The HTML text.
 * @returns {string} The text.
 */
function decodeHtml(text) {
  return String(text ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @description The stoves of the summary page.
 * @param {string} html - The page.
 * @returns {Array<{id: string, name: string}>} The stoves.
 * @example
 * parseStoveList('<ul id="stoveList"><li><a href="/web/stove/123">Salon</a></li></ul>');
 * // -> [{ id: '123', name: 'Salon' }]
 */
function parseStoveList(html) {
  const list = /<ul[^>]*\bid\s*=\s*["']stoveList["'][^>]*>([\s\S]*?)<\/ul>/i.exec(String(html));
  if (!list) return [];
  const stoves = [];
  const link = /<a[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = link.exec(list[1])) !== null) {
    const id = match[1]
      .replace(/[?#].*$/, '')
      .replace(/\/+$/, '')
      .split('/')
      .pop();
    if (!STOVE_ID.test(id) || stoves.some((stove) => stove.id === id)) continue;
    stoves.push({ id, name: decodeHtml(match[2]).slice(0, 80) || id });
  }
  return stoves;
}

/**
 * @description The `name=value` of the session cookie in Set-Cookie headers.
 * @param {string[]} headers - The Set-Cookie headers.
 * @returns {string|null} The cookie, null when absent.
 */
function sessionCookie(headers) {
  for (const header of headers ?? []) {
    const pair = String(header).split(';')[0].trim();
    if (pair.startsWith('connect.sid=') && pair.length > 'connect.sid='.length) return pair;
  }
  return null;
}

/**
 * @description Create the client of one RIKA Firenet account.
 * @param {object} options - Options.
 * @param {string} options.email - The email of the account.
 * @param {string} options.password - Its password.
 * @param {string} [options.baseUrl] - The service (tests: a local server).
 * @param {string} [options.userAgent] - User-Agent of the requests.
 * @param {Function} [options.fetch] - fetch (tests).
 * @returns {object} The client.
 */
function createRikaClient({
  email,
  password,
  baseUrl = BASE_URL,
  userAgent = 'gladys-rika-firenet',
  fetch = globalThis.fetch,
}) {
  let cookie = null;
  let queue = Promise.resolve();

  /**
   * @description One request, with the session and a time limit.
   * @param {string} path - The path.
   * @param {object} [init] - fetch options.
   * @returns {Promise<Response>} The answer.
   */
  async function request(path, init = {}) {
    const headers = { 'User-Agent': userAgent, ...(init.headers ?? {}) };
    if (cookie) headers.Cookie = cookie;
    try {
      return await fetch(`${baseUrl}${path}`, {
        ...init,
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      const reason = err?.name === 'TimeoutError' ? 'no answer in 15 s' : (err?.message ?? err);
      throw new RikaApiError(`RIKA Firenet unreachable: ${reason}`);
    }
  }

  /** @description Log in (a new session). */
  async function login() {
    cookie = null;
    if (!email || !password) throw new AuthError('Email or password missing');
    const response = await request('/web/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email, password }).toString(),
    });
    await response.arrayBuffer().catch(() => null);
    const location = response.headers.get('location') ?? '';
    const session = sessionCookie(response.headers.getSetCookie?.() ?? []);
    if (response.status >= 500) {
      throw new RikaApiError(`RIKA Firenet answered ${response.status}`, response.status);
    }
    // A refusal sends back to the login page; a success elsewhere.
    if (
      response.status < 300 ||
      response.status >= 400 ||
      !session ||
      /\/web\/login\/?$/.test(location)
    ) {
      throw new AuthError();
    }
    cookie = session;
  }

  /**
   * @description A request that needs the session: logs in first, and again
   *   once on a 401 or a redirection to the login page.
   * @param {string} path - The path.
   * @param {object} [init] - fetch options.
   * @returns {Promise<Response>} The answer (2xx).
   */
  async function authed(path, init = {}) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!cookie) await login();
      const response = await request(path, init);
      const location = response.headers.get('location') ?? '';
      if (
        response.status === 401 ||
        (response.status >= 300 && response.status < 400 && /\/web\/(login)?\/?$/.test(location))
      ) {
        await response.arrayBuffer().catch(() => null);
        cookie = null;
        continue;
      }
      if (!response.ok) {
        await response.arrayBuffer().catch(() => null);
        throw new RikaApiError(`RIKA Firenet answered ${response.status}`, response.status);
      }
      return response;
    }
    throw new AuthError('RIKA Firenet ended the session again right after the login');
  }

  /**
   * @description Run one call after the previous one (one at a time).
   * @param {Function} work - `() => Promise`.
   * @returns {Promise<unknown>} Its result.
   */
  function serial(work) {
    const run = queue.then(work, work);
    queue = run.catch(() => null);
    return run;
  }

  const checkId = (id) => {
    if (!STOVE_ID.test(String(id ?? ''))) throw new RikaApiError(`Invalid stove id: ${id}`);
    return encodeURIComponent(id);
  };

  return {
    /** @returns {Promise<void>} Logs in (checks the email and password). */
    login: () => serial(login),
    /** @returns {Promise<Array<{id: string, name: string}>>} The stoves. */
    listStoves: () =>
      serial(async () => parseStoveList(await (await authed('/web/summary')).text())),
    /**
     * @param {string} id - The stove.
     * @returns {Promise<object>} Its status.
     */
    status: (id) =>
      serial(async () => {
        const response = await authed(`/api/client/${checkId(id)}/status?nocache=${Date.now()}`, {
          headers: { Accept: 'application/json' },
        });
        try {
          return await response.json();
        } catch {
          throw new RikaApiError('RIKA Firenet sent a status that is not JSON');
        }
      }),
    /**
     * @param {string} id - The stove.
     * @param {object} controls - The whole controls object.
     * @returns {Promise<void>} Sent and accepted.
     */
    setControls: (id, controls) =>
      serial(async () => {
        const response = await authed(`/api/client/${checkId(id)}/controls`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(controls),
        });
        const text = await response.text();
        if (!/\bOK\b/i.test(text)) {
          throw new RikaApiError(`RIKA Firenet did not accept the change: ${text.slice(0, 120)}`);
        }
      }),
    /** @description Forget the session (the credentials changed). */
    logout() {
      cookie = null;
    },
  };
}

export {
  BASE_URL,
  STOVE_ID,
  AuthError,
  RikaApiError,
  decodeHtml,
  parseStoveList,
  sessionCookie,
  createRikaClient,
};
