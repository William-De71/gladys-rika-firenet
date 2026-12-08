// The whole integration against the fake Gladys of the SDK and a made-up RIKA
// Firenet on 127.0.0.1 (test/helpers/rika.js): the account (missing, refused,
// unreachable), devices and states, the triggers (state, error, connection),
// the commands, the scene action, the widgets and their buttons, the
// Configuration screen.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createApp, AUTH_PAUSE_MS, LOST_GRACE_MS, OWN_COMMAND_MS } from '../src/app.js';
import { LANGUAGES } from '../src/i18n.js';
import { startFakeRika, EMAIL, PASSWORD } from './helpers/rika.js';

const T0 = Date.parse('2026-12-08T09:00:00Z');
const SALON = 'ext:test-integration:stove:84512';
const ATELIER = 'ext:test-integration:stove:90217';

async function start(t, { config = {}, created = true } = {}) {
  const rika = await startFakeRika();
  t.after(() => rika.close());
  const clock = { now: T0 };
  const gladys = createFakeGladys({
    config: { email: EMAIL, password: PASSWORD, language: 'en', ...config },
  });
  const app = createApp(gladys, {
    baseUrl: rika.baseUrl,
    now: () => clock.now,
    sleep: async () => {},
    statePath: null,
    clock: false,
    timezone: 'Europe/Paris',
  });
  t.after(() => app.stop());
  await gladys.connect();
  await app.idle();
  if (created) {
    for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
    await app.idle();
  }
  const read = async (ms = 60000) => {
    clock.now += ms;
    await app.read();
    await app.idle();
  };
  const events = (key) => gladys.fake.sceneEvents.filter((e) => e.key === key).map((e) => e.data);
  const device = (id) => gladys.fake.discoveredDevices.find((d) => d.external_id === id);
  const feature = (id, key) => device(id).features.find((f) => f.external_id === `${id}:${key}`);
  const state = (id, key) => gladys.fake.lastState(`${id}:${key}`);
  const posts = () => rika.requests.filter((r) => r.path.endsWith('/controls'));
  return { gladys, app, rika, clock, read, events, device, feature, state, posts };
}

test('finds the stoves of the account, offers them and publishes their states', async (t) => {
  const { gladys, rika, state } = await start(t);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => [d.external_id, d.name, d.features.length]),
    [
      [SALON, 'Salon & cuisine', 17],
      [ATELIER, 'Atelier', 13],
    ],
  );
  assert.equal(state(SALON, 'mode'), 1);
  assert.equal(state(SALON, 'status'), 'Running');
  assert.equal(state(ATELIER, 'room_temperature'), 19.6);
  assert.deepEqual(gladys.fake.connectionStatus, {
    connected: true,
    message: {
      en: 'Connected: Salon & cuisine, Atelier.',
      fr: 'Connecté : Salon & cuisine, Atelier.',
      de: 'Verbunden: Salon & cuisine, Atelier.',
      es: 'Conectado: Salon & cuisine, Atelier.',
    },
  });
  // One login for everything.
  assert.equal(rika.logins, 1);
});

test('no email or password: nothing asked, the Configuration screen says so', async (t) => {
  const { gladys, rika } = await start(t, { config: { password: '' }, created: false });
  assert.equal(rika.requests.length, 0);
  assert.equal(gladys.fake.discoveredDevices.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /mot de passe de votre compte/);
  const ack = await gladys.fake.action('test_connection');
  assert.match(ack.data.message.en, /Enter the email and the password/);
});

test('a refused password: no new login for 30 minutes, or until the configuration changes', async (t) => {
  const { gladys, rika, read } = await start(t, { config: { password: 'nope' }, created: false });
  assert.equal(rika.logins, 1);
  assert.match(gladys.fake.connectionStatus.message.en, /refuses this email or password/);
  await read();
  await read(AUTH_PAUSE_MS - 2 * 60000);
  assert.equal(rika.logins, 1);
  await read(2 * 60000);
  assert.equal(rika.logins, 2);
  await gladys.fake.configUpdated({ email: EMAIL, password: PASSWORD, language: 'en' });
  assert.equal(rika.logins, 3);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('state changes, errors and an offline stove fire scene events', async (t) => {
  const { rika, read, events, state } = await start(t);
  const salon = rika.stoves['84512'];
  salon.sensors.statusMainState = 5;
  await read();
  salon.sensors.statusMainState = 6;
  salon.sensors.statusError = 13;
  salon.sensors.statusSubError = 2;
  await read();
  salon.sensors.statusError = 0;
  await read();
  assert.deepEqual(
    events('state_changed').map((e) => [
      e.device,
      e.state,
      e.previous_state,
      e.state_label,
      e.burning,
    ]),
    [
      [SALON, 'cleaning', 'running', 'Cleaning', true],
      [SALON, 'burn_off', 'cleaning', 'Burning off', false],
    ],
  );
  assert.deepEqual(
    events('error_changed').map((e) => [e.state, e.error_code, e.error_sub_code]),
    [
      ['raised', 13, 2],
      ['cleared', 13, 2],
    ],
  );
  assert.equal(state(SALON, 'error'), 0);
  // Offline: one connection event each way, no state change about it.
  salon.lastSeenMinutes = 30;
  await read();
  await read();
  assert.equal(state(SALON, 'status'), 'Offline');
  salon.lastSeenMinutes = 0;
  await read();
  assert.deepEqual(
    events('connection_changed').map((e) => [e.device_name, e.state]),
    [
      ['Salon & cuisine', 'lost'],
      ['Salon & cuisine', 'back'],
    ],
  );
  assert.equal(events('state_changed').length, 2);
});

test('RIKA Firenet down: lost after the grace delay, once, then back', async (t) => {
  const { gladys, rika, read, events } = await start(t);
  rika.down = true;
  rika.expireSessions();
  await read();
  assert.match(gladys.fake.connectionStatus.message.en, /does not answer/);
  assert.equal(events('connection_changed').length, 0);
  await read(LOST_GRACE_MS);
  await read();
  assert.deepEqual(
    events('connection_changed').map((e) => [e.device, e.state]),
    [
      [SALON, 'lost'],
      [ATELIER, 'lost'],
    ],
  );
  rika.down = false;
  await read();
  assert.deepEqual(
    events('connection_changed')
      .slice(2)
      .map((e) => [e.device, e.state]),
    [
      [SALON, 'back'],
      [ATELIER, 'back'],
    ],
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('commands: the whole controls go back, with the type RIKA gave each value', async (t) => {
  const { gladys, rika, device, feature, state, posts } = await start(t);
  const set = (id, key, value) => gladys.fake.setValue(device(id), feature(id, key), value);
  assert.equal((await set(SALON, 'mode', 0)).success, true);
  assert.equal(rika.stoves['84512'].controls.onOff, false);
  assert.equal(state(SALON, 'mode'), 0, 'shown at once');
  await set(SALON, 'target_temperature', 22.6);
  await set(SALON, 'operating_mode', 'manual');
  await set(SALON, 'heating_power', '80');
  await set(SALON, 'schedule', 1);
  await set(SALON, 'frost_protection', 0);
  await set(SALON, 'fan1', 0);
  await set(SALON, 'fan2_level', '4');
  const salon = rika.stoves['84512'].controls;
  assert.deepEqual(
    [
      salon.targetTemperature,
      salon.operatingMode,
      salon.heatingPower,
      salon.heatingTimesActiveForComfort,
      salon.frostProtectionActive,
      salon.convectionFan1Active,
      salon.convectionFan2Level,
      salon.revision,
    ],
    [23, 0, 80, true, false, false, 4, 1700000000],
  );
  // The Atelier sends its numbers as strings: they go back as strings.
  await set(ATELIER, 'target_temperature', 19);
  await set(ATELIER, 'operating_mode', 'auto');
  assert.equal(rika.stoves['90217'].controls.targetTemperature, '19');
  assert.equal(rika.stoves['90217'].controls.operatingMode, '1');
  assert.equal(posts().length, 10);
  for (const post of posts()) assert.ok(Object.keys(JSON.parse(post.body)).length >= 15);
  // Refused by Gladys before RIKA: read-only features, a bad fan level.
  assert.match((await set(SALON, 'status', 1)).error, /Read-only feature/);
  assert.match((await set(SALON, 'fan1_level', 9)).error, /Invalid fan level/);
  assert.match((await set(SALON, 'operating_mode', 'eco')).error, /Unknown operating mode/);
  // Refused by RIKA.
  rika.refuseControls = true;
  assert.match((await set(SALON, 'mode', 1)).error, /did not accept the change/);
});

test('no echo: a change Gladys made is not announced back for 2 minutes', async (t) => {
  const { gladys, rika, read, events, device, feature } = await start(t);
  await gladys.fake.setValue(device(SALON), feature(SALON, 'mode'), 0);
  rika.stoves['84512'].sensors.statusMainState = 6;
  await read();
  assert.equal(events('state_changed').length, 0);
  rika.stoves['84512'].sensors.statusMainState = 1;
  rika.stoves['84512'].sensors.statusSubState = 0;
  await read(OWN_COMMAND_MS);
  assert.deepEqual(
    events('state_changed').map((e) => e.state),
    ['off'],
  );
});

test('the scene action changes several settings in one command; empty fields keep theirs', async (t) => {
  const { gladys, rika, posts } = await start(t);
  let ack = await gladys.fake.sceneAction('set_heating', {
    device: SALON,
    power: 'on',
    operating_mode: 'comfort',
    target_temperature: 35,
    heating_power: 44,
  });
  assert.equal(ack.success, true);
  assert.equal(posts().length, 1);
  const controls = rika.stoves['84512'].controls;
  assert.deepEqual(
    [controls.onOff, controls.operatingMode, controls.targetTemperature, controls.heatingPower],
    [true, 2, 28, 40],
  );
  ack = await gladys.fake.sceneAction('set_heating', { device: SALON, power: 'keep' });
  assert.equal(ack.success, true);
  assert.equal(posts().length, 1, 'nothing to change, nothing sent');
  ack = await gladys.fake.sceneAction('set_heating', { device: 'ext:x:stove:1', power: 'off' });
  assert.match(ack.error, /Unknown RIKA stove/);
});

test('the stove widget: valid in every language, buttons switch and change the set point', async (t) => {
  const { gladys, app, rika, read } = await start(t);
  for (const language of LANGUAGES) {
    const {
      data: { content: data },
    } = await gladys.fake.widgetGet('stove', { language });
    validateWidgetContent(data);
    assert.ok(data.components.length <= 8);
  }
  const {
    data: { content: data },
  } = await gladys.fake.widgetGet('stove', { language: 'fr' });
  assert.deepEqual(
    data.components.map((c) => c.type),
    ['value', 'value', 'value', 'value', 'status', 'button', 'button', 'button'],
  );
  assert.deepEqual(
    data.components.filter((c) => c.type === 'button').map((c) => c.action.key),
    ['switch_off', 'target_down', 'target_up'],
  );
  assert.equal(data.components[4].items[0].value, 'En chauffe');
  const toast = await gladys.fake.widgetAction('stove', 'target_up', { device: SALON });
  assert.equal(toast.data.message.fr, 'Consigne : 22 °C.');
  assert.equal(rika.stoves['84512'].controls.targetTemperature, 22);
  await gladys.fake.widgetAction('stove', 'switch_off', { device: SALON });
  assert.equal(rika.stoves['84512'].controls.onOff, false);
  const atelier = await gladys.fake.widgetGet('stove', {
    language: 'en',
    settings: { device: ATELIER },
  });
  assert.equal(atelier.data.content.components.find((c) => c.type === 'value').value, 19.6);
  // An error and an offline stove show in red and orange.
  await app.idle();
  rika.stoves['84512'].sensors.statusError = 7;
  rika.stoves['84512'].lastSeenMinutes = 45;
  await read();
  const broken = await gladys.fake.widgetGet('stove', { language: 'en' });
  const rows = broken.data.content.components.find((c) => c.type === 'status').items;
  assert.deepEqual(
    rows.map((row) => [row.label, row.value, row.color]),
    [
      ['State', 'Offline', 'danger'],
      ['Mode', 'Comfort', 'neutral'],
      ['Error', 'Code 7.0', 'danger'],
      ['Last seen', '45 min ago', 'warning'],
    ],
  );
  rika.refuseControls = true;
  const refused = await gladys.fake.widgetAction('stove', 'switch_on', { device: SALON });
  assert.match(refused.data.message.en, /^RIKA Firenet refused/);
});

test('the pellets widget: a chart once a day is known, valid in every language', async (t) => {
  const { gladys, rika, read } = await start(t);
  let data = (await gladys.fake.widgetGet('pellets', { language: 'en' })).data.content;
  validateWidgetContent(data);
  assert.equal(
    data.components.at(-1).text,
    'The daily count starts with the first readings: come back tomorrow.',
  );
  rika.stoves['84512'].sensors.parameterFeedRateTotal = 3132.5;
  await read(10 * 60 * 60 * 1000);
  rika.stoves['84512'].sensors.parameterFeedRateTotal = 3140;
  await read(6 * 60 * 60 * 1000);
  for (const language of LANGUAGES) {
    data = (await gladys.fake.widgetGet('pellets', { language })).data.content;
    validateWidgetContent(data);
  }
  data = (await gladys.fake.widgetGet('pellets', { language: 'en' })).data.content;
  const tiles = data.components.filter((c) => c.type === 'value');
  assert.deepEqual(
    tiles.map((c) => [c.label, c.value]),
    [
      ['Today', 7.5],
      ['7-day average', 12.5],
      ['Pellet hours', 1450],
      ['Burnt in total', 3140],
    ],
  );
  const chart = data.components.find((c) => c.type === 'chart');
  assert.equal(chart.series[0].points.length, 14);
  assert.deepEqual(chart.series[0].points.slice(-2), [
    { t: '2026-12-08T12:00:00.000Z', v: 12.5 },
    { t: '2026-12-09T12:00:00.000Z', v: 7.5 },
  ]);
});

test('Test the connection: login, stoves and what Gladys reads', async (t) => {
  const { gladys, rika } = await start(t);
  const ack = await gladys.fake.action('test_connection');
  assert.equal(ack.success, true);
  assert.equal(
    ack.data.message.en,
    [
      'RIKA Firenet: login accepted, 2 stove(s).',
      'Salon & cuisine (RIKA DOMO): Running, room 19.6 °C, set point 21 °C, last seen just now.',
      'Atelier (RIKA PARO): Running, room 19.6 °C, set point 21 °C, last seen just now.',
    ].join('\n'),
  );
  assert.match(ack.data.message.fr, /Salon & cuisine \(RIKA DOMO\) : En chauffe, pièce 19,6 °C/);
  rika.down = true;
  const down = await gladys.fake.action('test_connection');
  assert.match(down.data.message.en, /does not answer/);
});

test('a widget in another language renames the features', async (t) => {
  const { gladys } = await start(t, { config: { language: 'auto' } });
  // Europe/Paris: French first.
  assert.equal(gladys.fake.discoveredDevices[0].features[0].name, 'Chauffage');
  await gladys.fake.widgetGet('stove', { language: 'de' });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(gladys.fake.discoveredDevices[0].features[0].name, 'Heizung');
});
