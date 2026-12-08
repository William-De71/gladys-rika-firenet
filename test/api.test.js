// The RIKA Firenet client against the made-up service: login (accepted,
// refused), the list of stoves in the summary page, the status, the
// controls, a session ended by the service, one request at a time.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRikaClient,
  parseStoveList,
  sessionCookie,
  decodeHtml,
  AuthError,
  RikaApiError,
} from '../src/rika-api.js';
import { startFakeRika, EMAIL, PASSWORD } from './helpers/rika.js';

async function start(t, credentials = {}) {
  const rika = await startFakeRika();
  t.after(() => rika.close());
  const client = createRikaClient({
    email: EMAIL,
    password: PASSWORD,
    baseUrl: rika.baseUrl,
    userAgent: 'test',
    ...credentials,
  });
  return { rika, client };
}

test('the summary page gives the stoves: id from the link, name decoded, no duplicate', () => {
  const html = `<html><a href="/web/stove/1">not in the list</a>
    <ul class="x" id="stoveList">
      <li><a class="s" href="https://www.rika-firenet.com/web/stove/84512">Salon &amp; cuisine</a></li>
      <li><a href='/web/stove/90217/'><span>Atelier</span> &#233;t&#xE9;</a></li>
      <li><a href="/web/stove/84512">again</a></li>
      <li><a href="/web/stove/a%20b">bad</a></li>
    </ul>`;
  assert.deepEqual(parseStoveList(html), [
    { id: '84512', name: 'Salon & cuisine' },
    { id: '90217', name: 'Atelier été' },
  ]);
  assert.deepEqual(parseStoveList('<html>login page</html>'), []);
  assert.equal(decodeHtml(' a&nbsp;&lt;b&gt; '), 'a <b>');
  assert.equal(
    sessionCookie(['other=1; Path=/', 'connect.sid=s%3Aabc; HttpOnly']),
    'connect.sid=s%3Aabc',
  );
  assert.equal(sessionCookie(['connect.sid=; Path=/']), null);
});

test('logs in, lists the stoves and reads a status', async (t) => {
  const { rika, client } = await start(t);
  await client.login();
  const stoves = await client.listStoves();
  assert.deepEqual(stoves, [
    { id: '84512', name: 'Salon & cuisine' },
    { id: '90217', name: 'Atelier' },
  ]);
  const status = await client.status('84512');
  assert.equal(status.stoveType, 'DOMO');
  const login = rika.requests.find((r) => r.path === '/web/login');
  assert.equal(login.body, `email=${encodeURIComponent(EMAIL)}&password=correct+horse`);
  // The session cookie goes with every later request.
  assert.ok(
    rika.requests
      .filter((r) => r.path !== '/web/login')
      .every((r) => /connect\.sid=/.test(r.cookie)),
  );
  assert.equal(rika.logins, 1);
});

test('a wrong password is an AuthError; missing credentials too', async (t) => {
  const { client } = await start(t, { password: 'wrong' });
  await assert.rejects(client.login(), AuthError);
  await assert.rejects(client.listStoves(), AuthError);
  const none = createRikaClient({ email: '', password: '', baseUrl: 'http://127.0.0.1:9' });
  await assert.rejects(none.login(), /missing/);
});

test('a session ended by the service: logs in again once', async (t) => {
  const { rika, client } = await start(t);
  await client.status('84512');
  rika.expireSessions();
  const status = await client.status('84512');
  assert.equal(status.oem, 'RIKA');
  assert.equal(rika.logins, 2);
  rika.expireSessions();
  await client.listStoves();
  assert.equal(rika.logins, 3);
});

test('controls: sent whole as JSON, "OK" expected; a refusal and an unknown stove fail', async (t) => {
  const { rika, client } = await start(t);
  const controls = { ...rika.stoves['84512'].controls, onOff: false };
  await client.setControls('84512', controls);
  assert.deepEqual(rika.stoves['84512'].controls, controls);
  rika.refuseControls = true;
  await assert.rejects(
    client.setControls('84512', controls),
    /did not accept the change: revision mismatch/,
  );
  await assert.rejects(
    client.status('99999'),
    (err) => err instanceof RikaApiError && err.status === 500,
  );
  await assert.rejects(client.status('../x'), /Invalid stove id/);
});

test('the service down or unreachable: a RikaApiError, not an AuthError', async (t) => {
  const { rika, client } = await start(t);
  rika.down = true;
  await assert.rejects(client.login(), (err) => err instanceof RikaApiError && err.status === 503);
  const away = createRikaClient({
    email: EMAIL,
    password: PASSWORD,
    baseUrl: 'http://127.0.0.1:9',
  });
  await assert.rejects(away.login(), /unreachable/);
});

test('one request at a time: concurrent calls never log in twice', async (t) => {
  const { rika, client } = await start(t);
  await Promise.all([client.status('84512'), client.status('90217'), client.listStoves()]);
  assert.equal(rika.logins, 1);
});
