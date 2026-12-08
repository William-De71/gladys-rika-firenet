// -----------------------------------------------------------------------------
// The model of a RIKA stove, read from the status JSON of RIKA Firenet.
//
// `readStove(status)` turns the answer of `/api/client/<id>/status` into the
// values the integration uses; the controls keep their RIKA names, because
// a command sends the whole `controls` object back with one value changed.
//
// What the fields mean (from the open source integrations listed in
// rika-api.js, never checked on a real stove):
//   controls.onOff                      the stove is switched on
//   controls.operatingMode              0 manual, 1 automatic, 2 comfort
//   controls.targetTemperature          room set point (°C, comfort mode)
//   controls.heatingPower               power in manual mode (%, 30 to 100)
//   controls.heatingTimesActiveForComfort   the weekly schedule is followed
//   controls.setBackTemperature         the reduced set point outside it
//   controls.convectionFan<n>Active / Level (0 auto, 1-5)   MultiAir fans
//   controls.frostProtectionActive      frost protection
//   sensors.inputRoomTemperature        room temperature (°C)
//   sensors.inputFlameTemperature       flame temperature (°C)
//   sensors.statusMainState / statusSubState / statusFrostStarted   state
//   sensors.statusError / statusSubError    error code (0: none)
//   sensors.parameterFeedRateTotal      pellets burnt in total (kg)
//   sensors.parameterRuntimePellets     hours of pellet operation
//   lastSeenMinutes                     minutes since the stove last spoke
//                                       to the cloud
// -----------------------------------------------------------------------------

// The state of a stove, as a word (the keys are forever: scene filters).
const STATES = [
  'off',
  'standby',
  'external_request',
  'ignition',
  'starting_up',
  'running',
  'cleaning',
  'big_cleaning',
  'burn_off',
  'split_log_check',
  'split_log',
  'frost_protection',
  'offline',
  'unknown',
];
// The states where the fire burns.
const BURNING = ['ignition', 'starting_up', 'running', 'cleaning', 'big_cleaning', 'split_log'];
// The operating modes of RIKA, by code.
const OPERATING_MODES = { 0: 'manual', 1: 'auto', 2: 'comfort' };
// A stove that has not spoken to the cloud for this long is offline (it
// reports about every minute while its Firenet module is connected).
const OFFLINE_MINUTES = 10;
const POWER = { MIN: 30, MAX: 100, STEP: 10 };
const TEMPERATURE = { MIN: 14, MAX: 28 };
const FAN_LEVEL = { MIN: 0, MAX: 5 };

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * @description A number from the JSON (RIKA sends some as strings).
 * @param {unknown} value - The value.
 * @returns {number|null} The number, null when absent.
 */
function num(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * @description A boolean from the JSON (true / false, 1 / 0, "true").
 * @param {unknown} value - The value.
 * @returns {boolean|null} The boolean, null when absent.
 */
function bool(value) {
  if (value === true || value === false) return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return null;
}

/**
 * @description The state of a stove from its main and sub states.
 * @param {number|null} main - statusMainState.
 * @param {number|null} sub - statusSubState.
 * @param {boolean} frost - statusFrostStarted.
 * @returns {string} One of STATES.
 */
function stateOf(main, sub, frost) {
  if (frost) return 'frost_protection';
  switch (main) {
    case 1:
      if (sub === 0) return 'off';
      if (sub === 2) return 'external_request';
      return 'standby';
    case 2:
      return 'ignition';
    case 3:
      return 'starting_up';
    case 4:
      return 'running';
    case 5:
      return sub === 3 || sub === 4 ? 'big_cleaning' : 'cleaning';
    case 6:
      return 'burn_off';
    case 11:
    case 13:
    case 14:
    case 16:
    case 17:
    case 50:
      return 'split_log_check';
    case 20:
    case 21:
      return 'split_log';
    default:
      return 'unknown';
  }
}

/**
 * @description The values of a stove, from its status.
 * @param {object} status - The JSON of /api/client/<id>/status.
 * @returns {object} The values; `controls` is the object to send back.
 * @example
 * readStove({ controls: { onOff: true }, sensors: { statusMainState: 4 } }).state; // 'running'
 */
function readStove(status) {
  if (!isObject(status) || !isObject(status.controls) || !isObject(status.sensors)) {
    throw new Error('RIKA Firenet sent a status without controls or sensors');
  }
  const { controls, sensors } = status;
  const features = isObject(status.stoveFeatures) ? status.stoveFeatures : {};
  const lastSeen = num(status.lastSeenMinutes);
  const online = lastSeen === null || lastSeen < OFFLINE_MINUTES;
  const mode = OPERATING_MODES[num(controls.operatingMode)] ?? null;
  const main = num(sensors.statusMainState);
  const errorCode = num(sensors.statusError);
  const state = online
    ? stateOf(main, num(sensors.statusSubState), bool(sensors.statusFrostStarted) === true)
    : 'offline';
  const fan = (n) => {
    const present =
      bool(features[`multiAir${n}`]) === true || bool(features[`convectionFan${n}`]) === true;
    if (!present) return null;
    return {
      active: bool(controls[`convectionFan${n}Active`]),
      level: num(controls[`convectionFan${n}Level`]),
    };
  };
  return {
    controls: { ...controls },
    model: [status.oem, status.stoveType].filter((part) => typeof part === 'string').join(' '),
    online,
    lastSeenMinutes: lastSeen,
    state,
    burning: BURNING.includes(state),
    on: bool(controls.onOff),
    mode,
    targetTemperature: num(controls.targetTemperature),
    setBackTemperature: num(controls.setBackTemperature),
    heatingPower: num(controls.heatingPower),
    schedule: bool(controls.heatingTimesActiveForComfort),
    frostProtection:
      bool(features.frostProtection) === false ? null : bool(controls.frostProtectionActive),
    fans: [fan(1), fan(2)],
    roomTemperature: num(sensors.inputRoomTemperature),
    flameTemperature: num(sensors.inputFlameTemperature),
    errorCode: errorCode ?? 0,
    errorSubCode: num(sensors.statusSubError) ?? 0,
    pelletsKg: num(sensors.parameterFeedRateTotal),
    pelletHours: num(sensors.parameterRuntimePellets),
  };
}

/**
 * @description A heating power rounded to the steps RIKA takes.
 * @param {unknown} value - The power (%).
 * @returns {number} 30 to 100, by 10.
 */
function clampPower(value) {
  const n = Math.round(Number(value) / POWER.STEP) * POWER.STEP;
  if (!Number.isFinite(n)) throw new Error(`Invalid heating power: ${value}`);
  return Math.min(POWER.MAX, Math.max(POWER.MIN, n));
}

/**
 * @description A set point within what the stove takes.
 * @param {unknown} value - The temperature (°C).
 * @returns {number} 14 to 28, whole degrees.
 */
function clampTemperature(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) throw new Error(`Invalid temperature: ${value}`);
  return Math.min(TEMPERATURE.MAX, Math.max(TEMPERATURE.MIN, n));
}

/**
 * @description The code of an operating mode.
 * @param {string} mode - manual, auto or comfort.
 * @returns {number} 0, 1 or 2.
 */
function modeCode(mode) {
  const found = Object.entries(OPERATING_MODES).find(([, name]) => name === mode);
  if (!found) throw new Error(`Unknown operating mode: ${mode}`);
  return Number(found[0]);
}

export {
  STATES,
  BURNING,
  OPERATING_MODES,
  OFFLINE_MINUTES,
  POWER,
  TEMPERATURE,
  FAN_LEVEL,
  num,
  bool,
  stateOf,
  readStove,
  clampPower,
  clampTemperature,
  modeCode,
};
