// -----------------------------------------------------------------------------
// Scene triggers and actions of the RIKA Firenet integration.
//
// Triggers (one event per transition between two readings, never in answer
// to a command Gladys sent itself: the stoves it changes are marked for a
// while, see app.js):
//   - state_changed       the stove changes state: ignition, running,
//                         cleaning, burn-off, standby, off, frost protection,
//                         offline… (`state` filter);
//   - error_changed       the stove reports an error (raised, with its code)
//                         or no longer does (cleared);
//   - connection_changed  the stove has not spoken to RIKA Firenet for 10
//                         minutes, or RIKA Firenet does not answer (lost), or
//                         it is back.
// The data carry the external id of the stove under `device`: the scene
// filter on a device compares it.
//
// Action: set_heating, several settings in one command (on/off, operating
// mode, set point, power). The keys, fields, options and variables are
// forever.
// -----------------------------------------------------------------------------

const TRIGGERS = {
  STATE_CHANGED: 'state_changed',
  ERROR_CHANGED: 'error_changed',
  CONNECTION_CHANGED: 'connection_changed',
};
const SCENE_ACTIONS = { SET_HEATING: 'set_heating' };
const ERROR_STATES = { RAISED: 'raised', CLEARED: 'cleared' };
const CONNECTION = { LOST: 'lost', BACK: 'back' };
// The `power` field of set_heating: keep, on, off.
const POWER_CHOICES = { KEEP: 'keep', ON: 'on', OFF: 'off' };

const clip = (value, max) => String(value ?? '').slice(0, max);

export { TRIGGERS, SCENE_ACTIONS, ERROR_STATES, CONNECTION, POWER_CHOICES, clip };
