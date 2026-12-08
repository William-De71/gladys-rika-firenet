// The model of a stove: states, burning, offline, operating modes, errors,
// MultiAir and frost protection by stove features, numbers sent as strings;
// the bounds of the commands.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readStove,
  stateOf,
  clampPower,
  clampTemperature,
  modeCode,
  STATES,
  BURNING,
} from '../src/stove.js';
import { stoveStatus } from './helpers/rika.js';

test('states from the main and sub states', () => {
  const cases = [
    [[1, 0, false], 'off'],
    [[1, 1, false], 'standby'],
    [[1, 2, false], 'external_request'],
    [[1, 3, false], 'standby'],
    [[2, 0, false], 'ignition'],
    [[3, 0, false], 'starting_up'],
    [[4, 0, false], 'running'],
    [[5, 0, false], 'cleaning'],
    [[5, 3, false], 'big_cleaning'],
    [[5, 4, false], 'big_cleaning'],
    [[6, 0, false], 'burn_off'],
    [[13, 0, false], 'split_log_check'],
    [[50, 0, false], 'split_log_check'],
    [[21, 0, false], 'split_log'],
    [[4, 0, true], 'frost_protection'],
    [[99, 0, false], 'unknown'],
    [[null, null, false], 'unknown'],
  ];
  for (const [[main, sub, frost], state] of cases) {
    assert.equal(stateOf(main, sub, frost), state, `${main}/${sub}`);
    assert.ok(STATES.includes(state));
  }
  assert.ok(BURNING.every((state) => STATES.includes(state)));
});

test('a status read: numbers from strings, mode, MultiAir, frost protection', () => {
  const values = readStove(stoveStatus({ strings: true }));
  assert.equal(values.model, 'RIKA DOMO');
  assert.equal(values.state, 'running');
  assert.equal(values.burning, true);
  assert.equal(values.online, true);
  assert.equal(values.on, true);
  assert.equal(values.mode, 'comfort');
  assert.equal(values.targetTemperature, 21);
  assert.equal(values.heatingPower, 60);
  assert.equal(values.roomTemperature, 19.6);
  assert.equal(values.flameTemperature, 412);
  assert.equal(values.schedule, false);
  assert.equal(values.frostProtection, true);
  assert.deepEqual(values.fans, [
    { active: true, level: 0 },
    { active: false, level: 2 },
  ]);
  assert.equal(values.pelletsKg, 3120);
  assert.equal(values.pelletHours, 1450);
  assert.equal(values.errorCode, 0);
  // The controls are kept as RIKA sent them, to be sent back.
  assert.equal(values.controls.targetTemperature, '21');
});

test('no MultiAir, no frost protection, an error, offline', () => {
  const status = stoveStatus({ multiAir: false });
  status.stoveFeatures.frostProtection = false;
  status.sensors.statusError = 13;
  status.sensors.statusSubError = 2;
  status.lastSeenMinutes = 25;
  const values = readStove(status);
  assert.deepEqual(values.fans, [null, null]);
  assert.equal(values.frostProtection, null);
  assert.equal(values.errorCode, 13);
  assert.equal(values.errorSubCode, 2);
  assert.equal(values.online, false);
  assert.equal(values.state, 'offline');
  assert.equal(values.burning, false);
  status.controls.operatingMode = 7;
  assert.equal(readStove(status).mode, null);
});

test('a status without controls or sensors is refused', () => {
  assert.throws(() => readStove(null), /without controls or sensors/);
  assert.throws(() => readStove({ controls: {} }), /without controls or sensors/);
  assert.throws(() => readStove({ controls: [], sensors: {} }), /without controls or sensors/);
});

test('bounds of the commands', () => {
  assert.deepEqual(
    [clampPower(25), clampPower(64), clampPower('100'), clampPower(150)],
    [30, 60, 100, 100],
  );
  assert.deepEqual(
    [clampTemperature(10), clampTemperature('21.4'), clampTemperature(35)],
    [14, 21, 28],
  );
  assert.throws(() => clampPower('x'), /Invalid heating power/);
  assert.throws(() => clampTemperature(undefined), /Invalid temperature/);
  assert.deepEqual([modeCode('manual'), modeCode('auto'), modeCode('comfort')], [0, 1, 2]);
  assert.throws(() => modeCode('eco'), /Unknown operating mode/);
});
