// -----------------------------------------------------------------------------
// The Gladys device of each RIKA stove, and its states.
//
// One device per stove of the account (`stove:<RIKA id>`), with:
//   - `mode`              thermostat mode: off / heating (switches the stove
//                         off or on);
//   - `target_temperature`  room set point, 14 to 28 °C (comfort mode);
//   - `operating_state`   idle / heating (the fire burns);
//   - `operating_mode`    manual, automatic or comfort (select);
//   - `heating_power`     power in manual mode, 30 to 100 % (select);
//   - `schedule`          the weekly heating schedule is followed (switch);
//   - `room_temperature`, `flame_temperature`;
//   - `status`            the state in words (ignition, running, cleaning…);
//   - `error`             the stove reports an error;
//   - `pellets_total`     pellets burnt in total (kg), `pellet_hours`;
// and, when the stove has them:
//   - `frost_protection`  frost protection (switch);
//   - `fan1`, `fan1_level`, `fan2`, `fan2_level`   MultiAir fans (switch,
//                         level 0 automatic to 5).
// The feature keys, categories, types, units and bounds are forever
// (test/structure.test.js).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { POWER, TEMPERATURE, FAN_LEVEL } from './stove.js';
import { t } from './i18n.js';

const KIND = 'stove';
const FEATURE_KEYS = {
  MODE: 'mode',
  TARGET_TEMPERATURE: 'target_temperature',
  OPERATING_STATE: 'operating_state',
  OPERATING_MODE: 'operating_mode',
  HEATING_POWER: 'heating_power',
  SCHEDULE: 'schedule',
  ROOM_TEMPERATURE: 'room_temperature',
  FLAME_TEMPERATURE: 'flame_temperature',
  STATUS: 'status',
  ERROR: 'error',
  PELLETS_TOTAL: 'pellets_total',
  PELLET_HOURS: 'pellet_hours',
  FROST_PROTECTION: 'frost_protection',
  FAN1: 'fan1',
  FAN1_LEVEL: 'fan1_level',
  FAN2: 'fan2',
  FAN2_LEVEL: 'fan2_level',
};
// Values of the core (server/utils/constants.js): THERMOSTAT_MODE and
// THERMOSTAT_OPERATING_STATE.
const THERMOSTAT_MODE = { OFF: 0, HEATING: 1 };
const OPERATING_STATE = { IDLE: 0, HEATING: 1 };
const MAX_PELLETS_KG = 10000000;
const MAX_HOURS = 1000000;

const readOnly = { read_only: true, has_feedback: false };
const writable = { read_only: false, has_feedback: true };

const sensor = (category, type, unit, min, max) => ({
  category,
  type,
  ...(unit ? { unit } : {}),
  min,
  max,
  ...readOnly,
});
const text = () => ({
  category: CATEGORIES.TEXT,
  type: TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  ...readOnly,
});
const select = (options) => ({
  category: CATEGORIES.TEXT,
  type: TYPES.TEXT.SELECT,
  min: 0,
  max: 0,
  supported_options: options,
  ...writable,
});
const toggle = () => ({
  category: CATEGORIES.SWITCH,
  type: TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  ...writable,
});

/**
 * @description The external ids of a stove.
 * @param {object} gladys - The SDK client (externalIds).
 * @param {object} stove - `{ id }`.
 * @returns {{device: string, feature: Function}} The ids.
 */
const idsOf = (gladys, stove) => gladys.externalIds(KIND, stove.id);

/**
 * @description The name of a stove as Gladys shows it: its name in RIKA
 *   Firenet, or the model when it has none.
 * @param {object} stove - `{ id, name, values }`.
 * @returns {string} The name.
 */
function stoveName(stove) {
  const name = String(stove.name ?? '').trim();
  if (name && name !== stove.id) return name.slice(0, 80);
  const model = stove.values?.model || 'RIKA';
  return `${model} ${stove.id}`.slice(0, 80);
}

/**
 * @description The name of a state in a language.
 * @param {string|null} state - One of STATES.
 * @param {string} language - The language.
 * @returns {string|null} The text.
 */
const stateText = (state, language) => (state ? t(`state_${state}`, language) : null);

const powerOptions = (language) => {
  const options = [];
  for (let power = POWER.MIN; power <= POWER.MAX; power += POWER.STEP) {
    options.push({ value: String(power), label: t('optionPower', language, { power }) });
  }
  return options;
};
const fanOptions = (language) => {
  const options = [];
  for (let level = FAN_LEVEL.MIN; level <= FAN_LEVEL.MAX; level += 1) {
    options.push({
      value: String(level),
      label: level === 0 ? t('fan_auto', language) : t('optionLevel', language, { level }),
    });
  }
  return options;
};

/**
 * @description The features of a stove: spec, name and current value.
 * @param {object} stove - `{ id, name, values }` (app.js).
 * @param {string} language - The language of the names.
 * @returns {Array<{key: string, name: string, spec: object, value: unknown}>} The features.
 */
function featuresOf(stove, language) {
  const values = stove.values ?? {};
  const list = [];
  const add = (key, spec, value, label = t(`feature_${key}`, language)) =>
    list.push({ key, name: label.slice(0, 80), spec, value });
  const binary = (value) => (value === null || value === undefined ? null : value ? 1 : 0);

  add(
    FEATURE_KEYS.MODE,
    {
      category: CATEGORIES.THERMOSTAT,
      type: TYPES.THERMOSTAT.MODE,
      min: THERMOSTAT_MODE.OFF,
      max: THERMOSTAT_MODE.HEATING,
      ...writable,
    },
    values.on === null || values.on === undefined
      ? null
      : values.on
        ? THERMOSTAT_MODE.HEATING
        : THERMOSTAT_MODE.OFF,
  );
  add(
    FEATURE_KEYS.TARGET_TEMPERATURE,
    {
      category: CATEGORIES.THERMOSTAT,
      type: TYPES.THERMOSTAT.TARGET_TEMPERATURE,
      unit: UNITS.CELSIUS,
      min: TEMPERATURE.MIN,
      max: TEMPERATURE.MAX,
      step: 1,
      ...writable,
    },
    values.targetTemperature,
  );
  add(
    FEATURE_KEYS.OPERATING_STATE,
    sensor(
      CATEGORIES.THERMOSTAT,
      TYPES.THERMOSTAT.OPERATING_STATE,
      null,
      OPERATING_STATE.IDLE,
      OPERATING_STATE.HEATING,
    ),
    values.burning === undefined
      ? null
      : values.burning
        ? OPERATING_STATE.HEATING
        : OPERATING_STATE.IDLE,
  );
  add(
    FEATURE_KEYS.OPERATING_MODE,
    select(
      ['manual', 'auto', 'comfort'].map((mode) => ({
        value: mode,
        label: t(`mode_${mode}`, language),
      })),
    ),
    values.mode ?? null,
  );
  add(
    FEATURE_KEYS.HEATING_POWER,
    select(powerOptions(language)),
    values.heatingPower === null || values.heatingPower === undefined
      ? null
      : String(values.heatingPower),
  );
  add(FEATURE_KEYS.SCHEDULE, toggle(), binary(values.schedule));
  add(
    FEATURE_KEYS.ROOM_TEMPERATURE,
    sensor(CATEGORIES.TEMPERATURE_SENSOR, TYPES.SENSOR.DECIMAL, UNITS.CELSIUS, -20, 60),
    values.roomTemperature,
  );
  add(
    FEATURE_KEYS.FLAME_TEMPERATURE,
    sensor(CATEGORIES.TEMPERATURE_SENSOR, TYPES.TEMPERATURE_SENSOR.PROBE, UNITS.CELSIUS, 0, 1200),
    values.flameTemperature,
  );
  add(FEATURE_KEYS.STATUS, text(), stateText(values.state ?? null, language));
  add(
    FEATURE_KEYS.ERROR,
    sensor(CATEGORIES.UNKNOWN, TYPES.SENSOR.BINARY, null, 0, 1),
    values.errorCode === undefined ? null : values.errorCode !== 0 ? 1 : 0,
  );
  add(
    FEATURE_KEYS.PELLETS_TOTAL,
    sensor(CATEGORIES.COUNTER_SENSOR, TYPES.SENSOR.INTEGER, null, 0, MAX_PELLETS_KG),
    values.pelletsKg,
  );
  add(
    FEATURE_KEYS.PELLET_HOURS,
    sensor(CATEGORIES.DURATION, TYPES.DURATION.INTEGER, UNITS.HOURS, 0, MAX_HOURS),
    values.pelletHours,
  );
  if (values.frostProtection !== null && values.frostProtection !== undefined) {
    add(FEATURE_KEYS.FROST_PROTECTION, toggle(), binary(values.frostProtection));
  }
  (values.fans ?? []).forEach((fan, index) => {
    if (!fan) return;
    const n = index + 1;
    add(`fan${n}`, toggle(), binary(fan.active), t('feature_fan', language, { n }));
    add(
      `fan${n}_level`,
      select(fanOptions(language)),
      fan.level === null ? null : String(fan.level),
      t('feature_fan_level', language, { n }),
    );
  });
  return list;
}

/**
 * @description The Gladys device of a stove.
 * @param {object} gladys - The SDK client.
 * @param {object} stove - `{ id, name, values }`.
 * @param {string} [language] - The language of the names.
 * @returns {object} The device.
 */
function buildDevice(gladys, stove, language = 'en') {
  const ids = idsOf(gladys, stove);
  return {
    name: stoveName(stove),
    external_id: ids.device,
    model: stove.values?.model || 'RIKA',
    should_poll: false,
    params: [{ name: 'RIKA_STOVE_ID', value: stove.id }],
    features: featuresOf(stove, language).map(({ key, name, spec }) => ({
      name,
      external_id: ids.feature(key),
      selector: ids.feature(key),
      ...spec,
    })),
  };
}

/**
 * @description The Gladys devices of the stoves read at least once.
 * @param {object} gladys - The SDK client.
 * @param {object[]} stoves - The stoves.
 * @param {string} [language] - The language.
 * @returns {object[]} The devices.
 */
const buildDevices = (gladys, stoves, language = 'en') =>
  stoves.filter((stove) => stove.values).map((stove) => buildDevice(gladys, stove, language));

/**
 * @description The states of the stoves (the values known).
 * @param {object} gladys - The SDK client.
 * @param {object[]} stoves - The stoves.
 * @param {string} [language] - The language of the texts.
 * @returns {Array<object>} `{ device_feature_external_id, state }` for a
 *   number, `{ device_feature_external_id, text }` for a text.
 */
function buildStates(gladys, stoves, language = 'en') {
  const states = [];
  for (const stove of stoves) {
    if (!stove.values) continue;
    const ids = idsOf(gladys, stove);
    for (const { key, spec, value } of featuresOf(stove, language)) {
      if (value === null || value === undefined) continue;
      if (spec.category === CATEGORIES.TEXT) {
        states.push({
          device_feature_external_id: ids.feature(key),
          text: String(value).slice(0, 255),
        });
      } else if (Number.isFinite(value)) {
        const bounded = Math.min(spec.max, Math.max(spec.min, value));
        const rounded = spec.type.endsWith('integer')
          ? Math.round(bounded)
          : Math.round(bounded * 10) / 10;
        states.push({ device_feature_external_id: ids.feature(key), state: rounded });
      }
    }
  }
  return states;
}

export {
  KIND,
  FEATURE_KEYS,
  THERMOSTAT_MODE,
  OPERATING_STATE,
  idsOf,
  stoveName,
  stateText,
  featuresOf,
  buildDevice,
  buildDevices,
  buildStates,
};
