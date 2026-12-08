// The devices Gladys receives: the rules of the core the fake Gladys does not
// check (min / max / read_only / has_feedback everywhere, known category /
// type / unit, poll), the features by stove, the states; and the pellets
// counted per day in /data.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { buildDevices, buildStates, stoveName } from '../src/device.js';
import { readStove } from '../src/stove.js';
import { createState, dayOf } from '../src/state.js';
import { stoveStatus } from './helpers/rika.js';

const gladys = {
  externalIds: (type, id) => ({
    device: `ext:t:${type}:${id}`,
    feature: (key) => `ext:t:${type}:${id}:${key}`,
  }),
};
const STOVES = [
  { id: '84512', name: 'Salon', values: readStove(stoveStatus()) },
  {
    id: '90217',
    name: '90217',
    values: readStove(
      (() => {
        const status = stoveStatus({ type: 'PARO', multiAir: false, strings: true });
        status.stoveFeatures.frostProtection = false;
        return status;
      })(),
    ),
  },
  { id: '11111', name: 'Not read', values: null },
];
const keysOf = (device) => device.features.map((f) => f.external_id.split(':').at(-1));
const COMMON = [
  'mode',
  'target_temperature',
  'operating_state',
  'operating_mode',
  'heating_power',
  'schedule',
  'room_temperature',
  'flame_temperature',
  'status',
  'error',
  'pellets_total',
  'pellet_hours',
];
const COMMANDS = [
  'mode',
  'target_temperature',
  'operating_mode',
  'heating_power',
  'schedule',
  'frost_protection',
  'fan1',
  'fan1_level',
  'fan2',
  'fan2_level',
];

test('every feature: known category, type and unit, bounds and flags', () => {
  const devices = buildDevices(gladys, STOVES, 'fr');
  assert.equal(devices.length, 2, 'a stove not read yet is not offered');
  const categories = Object.values(DEVICE_FEATURE_CATEGORIES);
  const types = Object.values(DEVICE_FEATURE_TYPES).flatMap((group) => Object.values(group));
  const units = Object.values(DEVICE_FEATURE_UNITS);
  for (const device of devices) {
    assert.equal(device.should_poll, false);
    assert.equal(device.poll_frequency, undefined);
    assert.ok(device.name.length > 0 && device.name.length <= 80, device.name);
    assert.deepEqual(
      device.params.map((p) => p.name),
      ['RIKA_STOVE_ID'],
    );
    for (const feature of device.features) {
      assert.ok(categories.includes(feature.category), feature.category);
      assert.ok(types.includes(feature.type), `${feature.category}/${feature.type}`);
      if (feature.unit) assert.ok(units.includes(feature.unit), feature.unit);
      for (const key of ['min', 'max', 'read_only', 'has_feedback'])
        assert.notEqual(feature[key], undefined, `${feature.external_id}.${key}`);
      assert.ok(feature.min <= feature.max, feature.external_id);
      const key = feature.external_id.split(':').at(-1);
      assert.equal(feature.read_only, !COMMANDS.includes(key), feature.external_id);
      assert.equal(feature.has_feedback, COMMANDS.includes(key), feature.external_id);
      if (feature.type === 'select') {
        assert.ok(feature.supported_options.length > 0);
        feature.supported_options.forEach((option) => assert.equal(typeof option.value, 'string'));
      }
      assert.ok(feature.name.length <= 80);
    }
  }
  const [salon, atelier] = devices;
  assert.equal(salon.external_id, 'ext:t:stove:84512');
  assert.equal(salon.name, 'Salon');
  assert.equal(salon.model, 'RIKA DOMO');
  assert.deepEqual(keysOf(salon), [
    ...COMMON,
    'frost_protection',
    'fan1',
    'fan1_level',
    'fan2',
    'fan2_level',
  ]);
  assert.deepEqual(keysOf(atelier), COMMON, 'no MultiAir, no frost protection');
  assert.equal(atelier.name, 'RIKA PARO 90217', 'no name: the model and the id');
  const target = salon.features.find((f) => f.external_id.endsWith(':target_temperature'));
  assert.deepEqual([target.min, target.max, target.step, target.unit], [14, 28, 1, 'celsius']);
  const power = salon.features.find((f) => f.external_id.endsWith(':heating_power'));
  assert.deepEqual(
    power.supported_options.map((o) => o.value),
    ['30', '40', '50', '60', '70', '80', '90', '100'],
  );
  const level = salon.features.find((f) => f.external_id.endsWith(':fan1_level'));
  assert.deepEqual(
    level.supported_options.map((o) => o.label),
    ['Automatique', 'Vitesse 1', 'Vitesse 2', 'Vitesse 3', 'Vitesse 4', 'Vitesse 5'],
  );
});

test('the states: numbers as state, texts as text, nothing for unknown values', () => {
  const states = Object.fromEntries(
    buildStates(gladys, STOVES, 'fr').map((s) => [
      s.device_feature_external_id.replace('ext:t:stove:', ''),
      s.state ?? s.text,
    ]),
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(states).filter(([key]) => key.startsWith('84512:'))),
    {
      '84512:mode': 1,
      '84512:target_temperature': 21,
      '84512:operating_state': 1,
      '84512:operating_mode': 'comfort',
      '84512:heating_power': '60',
      '84512:schedule': 0,
      '84512:room_temperature': 19.6,
      '84512:flame_temperature': 412,
      '84512:status': 'En chauffe',
      '84512:error': 0,
      '84512:pellets_total': 3120,
      '84512:pellet_hours': 1450,
      '84512:frost_protection': 1,
      '84512:fan1': 1,
      '84512:fan1_level': '0',
      '84512:fan2': 0,
      '84512:fan2_level': '2',
    },
  );
  const status = stoveStatus();
  status.controls.onOff = false;
  status.sensors.statusMainState = 1;
  status.sensors.inputRoomTemperature = null;
  status.sensors.inputFlameTemperature = 5000;
  const off = Object.fromEntries(
    buildStates(gladys, [{ id: '1', values: readStove(status) }], 'en').map((s) => [
      s.device_feature_external_id.split(':').at(-1),
      s.state ?? s.text,
    ]),
  );
  assert.equal(off.mode, 0);
  assert.equal(off.operating_state, 0);
  assert.equal(off.status, 'Off');
  assert.equal(off.room_temperature, undefined);
  assert.equal(off.flame_temperature, 1200, 'bounded');
});

test('stove names', () => {
  assert.equal(stoveName({ id: '1', name: '  Séjour  ' }), 'Séjour');
  assert.equal(stoveName({ id: '1', name: '', values: null }), 'RIKA 1');
  assert.equal(stoveName({ id: '1', name: 'x'.repeat(100) }).length, 80);
});

test('pellets per day: today, the past days, the counter set back, a restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rika-'));
  const path = join(dir, 'state.json');
  const tz = 'Europe/Paris';
  const at = (iso) => Date.parse(iso);
  const state = createState({ path });
  assert.deepEqual(state.pellets('1', at('2026-12-07T10:00:00Z'), tz), {
    today: null,
    history: {},
  });
  state.rememberStove('1', 'Salon');
  state.recordPellets('1', 1000, at('2026-12-07T10:00:00Z'), tz);
  state.recordPellets('1', 1004.5, at('2026-12-07T20:00:00Z'), tz);
  assert.equal(state.pellets('1', at('2026-12-07T21:00:00Z'), tz).today, 4.5);
  // 23:30 UTC is already the 8th in Paris: what burnt since the last reading
  // of the 7th counts for the 8th (no reading at midnight).
  state.recordPellets('1', 1006, at('2026-12-07T23:30:00Z'), tz);
  state.recordPellets('1', 1010, at('2026-12-08T12:00:00Z'), tz);
  assert.deepEqual(state.pellets('1', at('2026-12-08T12:00:00Z'), tz), {
    today: 5.5,
    history: { '2026-12-07': 4.5 },
  });
  // A day without reading after: yesterday is closed, today is 0.
  assert.deepEqual(state.pellets('1', at('2026-12-09T12:00:00Z'), tz), {
    today: 0,
    history: { '2026-12-07': 4.5, '2026-12-08': 5.5 },
  });
  state.recordPellets('1', 2, at('2026-12-08T13:00:00Z'), tz);
  assert.equal(state.pellets('1', at('2026-12-08T13:00:00Z'), tz).today, 0, 'counter set back');
  state.recordPellets('1', NaN, at('2026-12-08T13:00:00Z'), tz);
  state.save();
  assert.equal(statSync(path).mode & 0o777, 0o600);
  const again = createState({ path });
  assert.deepEqual(again.stoves(), [{ id: '1', name: 'Salon' }]);
  assert.deepEqual(again.pellets('1', at('2026-12-08T14:00:00Z'), tz).history, {
    '2026-12-07': 4.5,
  });
  assert.ok(JSON.parse(readFileSync(path, 'utf8')).stoves['1']);
  assert.equal(dayOf(at('2026-12-07T23:30:00Z'), 'Europe/Paris'), '2026-12-08');
  assert.equal(dayOf(at('2026-12-07T23:30:00Z'), 'Not/AZone'), '2026-12-07');
});

test('an unreadable state file is an empty state', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rika-'));
  const warnings = [];
  const path = join(dir, 'state.json');
  createState({ path: dir, logger: { warn: (m) => warnings.push(m) } });
  assert.equal(warnings.length, 1);
  const state = createState({ path });
  assert.deepEqual(state.stoves(), []);
});
