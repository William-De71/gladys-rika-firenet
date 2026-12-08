// The manifest against the code: identity, transport and permissions, the
// keys of the triggers, actions, widgets and configuration the code handles,
// and the limits of the store.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

import { TRIGGERS, SCENE_ACTIONS, CONNECTION, ERROR_STATES, POWER_CHOICES } from '../src/events.js';
import { ACTIONS } from '../src/app.js';
import { WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import { STATES, OPERATING_MODES, TEMPERATURE, POWER } from '../src/stove.js';
import { AUTO_LANGUAGE, REFRESH } from '../src/config.js';
import { LANGUAGES } from '../src/i18n.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const manifest = read('../gladys-assistant-integration.json');
const pkg = read('../package.json');
const byKey = (list) => new Map(list.map((entry) => [entry.key, entry]));
const values = (field) => field.options.map((option) => option.value);
const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const REPO = 'William-De71/gladys-rika-firenet';

test('a device integration, in lockstep with package.json, at 0.x until 1.0.0 is decided', () => {
  assert.equal(manifest.type, 'device');
  assert.equal(manifest.name, 'RIKA Firenet');
  assert.equal(manifest.version, pkg.version);
  assert.match(pkg.version, /^0\./);
  assert.equal(manifest.docker_image, `ghcr.io/william-de71/gladys-rika-firenet:${pkg.version}`);
  assert.equal(manifest.cover_image, `https://raw.githubusercontent.com/${REPO}/main/cover.jpg`);
  assert.equal(pkg.license, 'Apache-2.0');
  assert.equal(pkg.name, 'gladys-rika-firenet');
  assert.deepEqual(Object.keys(pkg.dependencies), ['@gladysassistant/integration-sdk']);
});

test('cloud transport; no permission; only the RIKA client talks to the network', () => {
  assert.deepEqual(manifest.transports, ['cloud']);
  for (const key of ['location', 'network_wake', 'containers', 'webhooks', 'network_discovery'])
    assert.equal(manifest[key], undefined, key);
  assert.doesNotMatch(source('../src/app.js'), /publishTransports|GLADYS_PREFER_LOCAL/);
  for (const file of ['app', 'device', 'events', 'widgets', 'stove', 'state', 'config', 'i18n']) {
    assert.doesNotMatch(source(`../src/${file}.js`), /fetch\(|node:https?|node:net/, file);
  }
  assert.match(source('../src/rika-api.js'), /https:\/\/www\.rika-firenet\.com/);
});

test('Gladys 5.3.0, climate and energy shelves, keywords; no countries', () => {
  assert.equal(manifest.gladys_version, '>=5.3.0');
  assert.deepEqual(manifest.categories, ['climate', 'energy']);
  const keywords = manifest.keywords.map((keyword) => keyword.trim().toLowerCase());
  assert.ok(keywords.length >= 1 && keywords.length <= 10);
  keywords.forEach((keyword) => assert.ok(keyword.length >= 2 && keyword.length <= 30, keyword));
  assert.equal(new Set(keywords).size, keywords.length);
  assert.equal(manifest.countries, undefined);
});

test('the account: an email and a secret password, both required', () => {
  const config = byKey(manifest.config_schema);
  assert.deepEqual([config.get('email').type, config.get('email').required], ['string', true]);
  assert.deepEqual(
    [config.get('password').type, config.get('password').required],
    ['secret', true],
  );
});

test('declares exactly the scene triggers, actions and widgets the code handles', () => {
  const app = source('../src/app.js');
  assert.deepEqual(
    manifest.scene_triggers.map((t) => t.key),
    Object.values(TRIGGERS),
  );
  assert.deepEqual(
    manifest.scene_actions.map((a) => a.key),
    Object.values(SCENE_ACTIONS),
  );
  assert.deepEqual(
    manifest.widgets.map((w) => w.key),
    Object.values(WIDGETS),
  );
  for (const key of Object.keys(WIDGETS))
    assert.match(app, new RegExp(`onWidgetGet\\(WIDGETS\\.${key}`), key);
  assert.match(app, /gladys\.onWidgetAction\(WIDGETS\.STOVE/);
  assert.deepEqual(Object.values(WIDGET_ACTIONS), [
    'switch_on',
    'switch_off',
    'target_down',
    'target_up',
  ]);
  for (const key of Object.keys(SCENE_ACTIONS))
    assert.match(app, new RegExp(`SCENE_ACTIONS\\.${key}`), key);
  assert.deepEqual(
    manifest.actions.map((a) => a.key),
    Object.values(ACTIONS),
  );
  for (const key of Object.keys(ACTIONS))
    assert.match(app, new RegExp(`onAction\\(ACTIONS\\.${key}`), key);
  for (const trigger of manifest.scene_triggers) {
    const variables = trigger.variables.map((v) => v.key);
    assert.equal(variables[0], 'device_name', trigger.key);
    const [device, ...others] = trigger.fields;
    assert.deepEqual([device.key, device.source], ['device', 'devices'], trigger.key);
    for (const field of trigger.fields) assert.ok(!field.required, `${trigger.key}: empty = any`);
    for (const field of others)
      assert.ok(variables.includes(field.key), `${trigger.key}.${field.key}`);
  }
  const triggers = byKey(manifest.scene_triggers);
  const field = (trigger, key) => byKey(triggers.get(trigger).fields).get(key);
  assert.deepEqual(
    values(field('state_changed', 'state')),
    STATES.filter((state) => state !== 'offline'),
  );
  assert.deepEqual(values(field('error_changed', 'state')), Object.values(ERROR_STATES));
  assert.deepEqual(values(field('connection_changed', 'state')), Object.values(CONNECTION));
});

test('the scene actions, the widgets and the configuration mirror the code', () => {
  const actions = byKey(manifest.scene_actions);
  for (const action of manifest.scene_actions) {
    const device = action.fields[0];
    assert.deepEqual([device.key, device.source, device.required], ['device', 'devices', true]);
    assert.equal(action.outputs, undefined);
  }
  const [, power, mode, target, heating] = actions.get('set_heating').fields;
  assert.deepEqual(values(power), Object.values(POWER_CHOICES));
  assert.equal(power.default, POWER_CHOICES.KEEP);
  assert.deepEqual(values(mode), Object.values(OPERATING_MODES));
  assert.deepEqual([target.min, target.max], [TEMPERATURE.MIN, TEMPERATURE.MAX]);
  assert.deepEqual([heating.min, heating.max], [POWER.MIN, POWER.MAX]);
  for (const field of [power, mode, target, heating])
    assert.equal(field.required, false, field.key);
  const config = byKey(manifest.config_schema);
  assert.deepEqual(
    [config.get('refresh_seconds').min, config.get('refresh_seconds').max],
    [REFRESH.MIN, REFRESH.MAX],
  );
  assert.equal(config.get('refresh_seconds').default, REFRESH.DEFAULT);
  assert.deepEqual(values(config.get('language')), [AUTO_LANGUAGE, ...LANGUAGES]);
  assert.ok(config.get('intro').links.every((link) => link.url.startsWith('https://')));
  for (const widget of manifest.widgets) {
    assert.deepEqual(
      widget.settings.map((setting) => [setting.key, setting.source, setting.required]),
      [['device', 'devices', false]],
      widget.key,
    );
  }
});

test('limits of the store: counts, timeouts, sizes', () => {
  assert.ok(manifest.widgets.length >= 1 && manifest.widgets.length <= 5);
  for (const trigger of manifest.scene_triggers) {
    assert.ok((trigger.fields ?? []).length <= 10 && trigger.variables.length <= 20, trigger.key);
  }
  for (const action of [...manifest.scene_actions, ...manifest.actions]) {
    assert.ok(action.timeout_seconds >= 5 && action.timeout_seconds <= 120, action.key);
  }
  const size = statSync(new URL('../gladys-assistant-integration.json', import.meta.url)).size;
  assert.ok(size < 100 * 1024, `${size} bytes`);
  const cover = readFileSync(new URL('../cover.jpg', import.meta.url));
  assert.ok(cover.length < 150 * 1024, `cover.jpg: ${cover.length} bytes`);
  assert.equal(cover.readUInt16BE(0), 0xffd8, 'cover.jpg is a JPEG');
});
