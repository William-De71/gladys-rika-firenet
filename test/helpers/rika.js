// -----------------------------------------------------------------------------
// A made-up RIKA Firenet on 127.0.0.1, answering like the routes the
// integration uses (rika-api.js): login form, summary page, stove status,
// controls. Every value is invented; nothing was captured from a real
// account.
//
//   const rika = await startFakeRika();     // one account, two stoves
//   rika.baseUrl                            // http://127.0.0.1:<port>
//   rika.stoves['84512'].sensors.statusMainState = 4;   // change a stove
//   rika.requests                           // what the integration asked
// -----------------------------------------------------------------------------

import { createServer } from 'node:http';

const EMAIL = 'stove@example.com';
const PASSWORD = 'correct horse';

/**
 * @description The status of a made-up stove.
 * @param {object} [options] - Options.
 * @param {string} [options.type] - Its model (stoveType).
 * @param {boolean} [options.multiAir] - It has MultiAir fans.
 * @param {boolean} [options.strings] - Controls sent as strings.
 * @returns {object} The status JSON.
 */
function stoveStatus({ type = 'DOMO', multiAir = true, strings = false } = {}) {
  const s = (value) => (strings ? String(value) : value);
  return {
    name: `${type} stove`,
    stoveID: 'hidden',
    lastSeenMinutes: 0,
    lastConfirmedRevision: 1700000000,
    oem: 'RIKA',
    stoveType: type,
    controls: {
      revision: 1700000000,
      onOff: true,
      operatingMode: s(2),
      heatingPower: s(60),
      targetTemperature: s(21),
      setBackTemperature: s(17),
      heatingTimesActiveForComfort: false,
      convectionFan1Active: multiAir,
      convectionFan1Level: s(0),
      convectionFan1Area: s(0),
      convectionFan2Active: false,
      convectionFan2Level: s(2),
      convectionFan2Area: s(0),
      frostProtectionActive: true,
      frostProtectionTemperature: s(5),
    },
    sensors: {
      inputRoomTemperature: '19.6',
      inputFlameTemperature: 412,
      statusError: 0,
      statusSubError: 0,
      statusMainState: 4,
      statusSubState: 0,
      statusFrostStarted: false,
      parameterFeedRateTotal: 3120,
      parameterRuntimePellets: 1450,
    },
    stoveFeatures: {
      multiAir1: multiAir,
      multiAir2: multiAir,
      frostProtection: true,
      heatingTimes: true,
    },
  };
}

/**
 * @description Start a made-up RIKA Firenet.
 * @param {object} [options] - Options.
 * @param {object} [options.stoves] - `{ id: { name, status } }`.
 * @returns {Promise<object>} The server and its handles.
 */
async function startFakeRika({ stoves } = {}) {
  const accounts = stoves ?? {
    84512: { name: 'Salon &amp; cuisine', status: stoveStatus() },
    90217: {
      name: 'Atelier',
      status: stoveStatus({ type: 'PARO', multiAir: false, strings: true }),
    },
  };
  const fake = {
    stoves: Object.fromEntries(Object.entries(accounts).map(([id, s]) => [id, s.status])),
    names: Object.fromEntries(Object.entries(accounts).map(([id, s]) => [id, s.name])),
    requests: [],
    sessions: new Set(),
    // Switches to test the failures.
    refuseControls: false,
    down: false,
    logins: 0,
  };
  let counter = 0;

  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const url = new URL(req.url, 'http://localhost');
      fake.requests.push({
        method: req.method,
        path: url.pathname,
        body,
        cookie: req.headers.cookie,
      });
      if (fake.down) {
        res.writeHead(503, { 'Content-Type': 'text/plain' }).end('Service Unavailable');
        return;
      }
      const session = /connect\.sid=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
      const authed = session && fake.sessions.has(session);
      const expires = 'Expires=Tue, 22 Dec 2026 10:32:59 GMT; HttpOnly; Path=/';

      if (req.method === 'POST' && url.pathname === '/web/login') {
        fake.logins += 1;
        const form = new URLSearchParams(body);
        counter += 1;
        const sid = `s%3Afake${counter}.signature`;
        // Like the real service: a cookie either way, a refusal goes back to
        // the login page.
        const ok = form.get('email') === EMAIL && form.get('password') === PASSWORD;
        if (ok) fake.sessions.add(sid);
        res
          .writeHead(302, {
            Location: ok ? '/web/summary' : '/web/login',
            'Set-Cookie': `connect.sid=${sid}; ${expires}`,
          })
          .end();
        return;
      }
      if (req.method === 'GET' && url.pathname === '/web/summary') {
        if (!authed) {
          res.writeHead(302, { Location: 'https://www.rika-firenet.com/web/' }).end();
          return;
        }
        const items = Object.entries(fake.names)
          .map(([id, name]) => `<li><a href="/web/stove/${id}">${name}</a></li>`)
          .join('');
        res
          .writeHead(200, { 'Content-Type': 'text/html' })
          .end(
            `<html><body><a href="/logout">Logout</a><ul id="stoveList">${items}</ul></body></html>`,
          );
        return;
      }
      const match = /^\/api\/client\/([^/]+)\/(status|controls)$/.exec(url.pathname);
      if (match) {
        if (!authed) {
          res.writeHead(401, { 'Content-Type': 'text/plain' }).end('Unauthorized');
          return;
        }
        const stove = fake.stoves[match[1]];
        if (!stove) {
          res.writeHead(500, { 'Content-Type': 'text/plain' }).end('stove not found');
          return;
        }
        if (match[2] === 'status' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(stove));
          return;
        }
        if (match[2] === 'controls' && req.method === 'POST') {
          if (fake.refuseControls) {
            res.writeHead(200, { 'Content-Type': 'text/plain' }).end('revision mismatch');
            return;
          }
          stove.controls = JSON.parse(body);
          res.writeHead(200, { 'Content-Type': 'text/plain' }).end('OK');
          return;
        }
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  fake.baseUrl = `http://127.0.0.1:${server.address().port}`;
  fake.expireSessions = () => fake.sessions.clear();
  fake.close = () =>
    new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
  return fake;
}

export { EMAIL, PASSWORD, stoveStatus, startFakeRika };
