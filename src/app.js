// -----------------------------------------------------------------------------
// The RIKA Firenet integration: every handler, registered on a Gladys client.
//
//   - the account: the email and password of RIKA Firenet (configuration);
//     a refused login stops the readings for 30 minutes, or until the
//     configuration changes, so that a wrong password is not tried again
//     every minute;
//   - the stoves: the list of the account (re-read every hour), their names
//     kept in /data/state.json;
//   - readings: every stove every `refresh_seconds` (60 s by default), by the
//     integration's own clock (should_poll stays false), one request at a
//     time for the account;
//   - devices: one Gladys device per stove (device.js); the states of the
//     created devices only, through publishChangedStates;
//   - scene triggers on the transitions between two readings (events.js),
//     never echoing a command Gladys just sent;
//   - commands: the whole `controls` object goes back to RIKA Firenet with
//     the values changed; the new values show at once, and the stove is read
//     again a few seconds later;
//   - the pellets burnt per day, counted from the total counter (state.js).
//
// Transport: cloud. index.js only creates the SDK client; the tests drive
// this module with the fake Gladys of the SDK and a made-up RIKA Firenet
// served on 127.0.0.1.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import { createRikaClient, AuthError } from './rika-api.js';
import { readStove, clampPower, clampTemperature, modeCode, FAN_LEVEL } from './stove.js';
import { FEATURE_KEYS, idsOf, stoveName, stateText, buildDevices, buildStates } from './device.js';
import {
  TRIGGERS,
  SCENE_ACTIONS,
  ERROR_STATES,
  CONNECTION,
  POWER_CHOICES,
  clip,
} from './events.js';
import {
  WIDGETS,
  WIDGET_ACTIONS,
  buildStoveWidget,
  buildPelletsWidget,
  stoveOf,
} from './widgets.js';
import { createState, dayOf, DEFAULT_PATH } from './state.js';
import { t, all, isLanguage, minutesAgo, formatNumber } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
// The list of stoves of the account is read again this often.
const LIST_MS = 60 * 60 * 1000;
// After a refused login, wait this long before trying again.
const AUTH_PAUSE_MS = 30 * 60 * 1000;
// A stove RIKA Firenet does not give is "lost" after this long.
const LOST_GRACE_MS = 5 * 60 * 1000;
// A change Gladys asked for is not announced back for this long.
const OWN_COMMAND_MS = 2 * 60 * 1000;
// After a command, read the stove again this soon (the cloud passes it on).
const AFTER_COMMAND_MS = 5000;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;

const deviceOf = (featureId) => featureId.slice(0, featureId.lastIndexOf(':'));

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {Function} [options.createClient] - `(options) => client` (tests).
 * @param {string} [options.baseUrl] - RIKA Firenet (tests: a local server).
 * @param {string} [options.userAgent] - User-Agent of the requests.
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {Function} [options.sleep] - `(ms) => Promise` (tests).
 * @param {string|null} [options.statePath] - File of the state (null: memory).
 * @param {boolean} [options.clock] - Start the reading clock (false in tests).
 * @param {string} [options.timezone] - IANA timezone (days, language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    createClient = createRikaClient,
    baseUrl,
    userAgent = 'gladys-rika-firenet',
    now = () => Date.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    statePath = DEFAULT_PATH,
    clock = true,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  const state = createState({ path: statePath, logger });
  let config = normalizeConfig({});
  let language = null;
  let client = null;
  // The stoves, by id: { id, name, status, values, ok, error, failingSince,
  // lostFired }.
  const stoves = new Map();
  let listedAt = -Infinity;
  // The account: null (fine), 'credentials', 'auth' or 'unreachable'.
  let account = { problem: 'credentials', error: null, pausedUntil: -Infinity };
  let lastDiscovery = null;
  let lastStatus = null;
  let reading = null;
  let timer = null;
  const ownChanges = new Map();
  const pending = new Set();
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const list = () => [...stoves.values()];

  /**
   * @description Keep a promise for `idle()` (tests), and log its failure.
   * @param {Promise<unknown>} promise - The work.
   * @param {string} what - What it does.
   */
  function track(promise, what) {
    const tracked = Promise.resolve(promise)
      .catch((err) => logger.warn(`${what} failed: ${err?.message ?? err}`))
      .finally(() => pending.delete(tracked));
    pending.add(tracked);
  }

  /**
   * @description Add or rename a stove of the account.
   * @param {string} id - Its RIKA id.
   * @param {string} name - Its name.
   */
  function register(id, name) {
    state.rememberStove(id, name);
    const stove = stoves.get(id);
    if (stove) {
      stove.name = name || stove.name;
      return;
    }
    stoves.set(id, {
      id,
      name,
      status: null,
      values: null,
      ok: false,
      error: null,
      failingSince: null,
      lostFired: false,
    });
  }

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer the stoves on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const devices = buildDevices(gladys, list(), textLanguage());
    if (devices.length === 0 && !force) return;
    const signature = JSON.stringify(devices);
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /** @description Publish the changed states of the created devices. */
  async function publishStates() {
    if (!gladys.connected) return;
    const created = createdIds();
    const states = buildStates(gladys, list(), textLanguage()).filter((s) =>
      created.has(deviceOf(s.device_feature_external_id)),
    );
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /** @description Ask Gladys to fetch the widgets again (10 s apart at least). */
  function refreshWidgets() {
    if (!gladys.connected) return;
    Object.values(WIDGETS).forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /** @description Show the state in the Configuration screen. */
  async function reportStatus() {
    let status;
    if (account.problem === 'credentials') {
      status = { connected: false, message: all('statusNoCredentials') };
    } else if (account.problem === 'auth') {
      status = { connected: false, message: all('statusAuth') };
    } else if (account.problem === 'unreachable') {
      status = {
        connected: false,
        message: all('statusUnreachable', { error: clip(account.error, 120) }),
      };
    } else if (stoves.size === 0) {
      status = { connected: true, message: all('statusNone') };
    } else {
      const offline = list().filter((stove) => stove.values && !stove.values.online);
      const names = (entries) =>
        entries
          .map((stove) => stoveName(stove))
          .join(', ')
          .slice(0, 120);
      status = {
        connected: true,
        message:
          offline.length > 0
            ? all('statusOffline', { stoves: names(offline) })
            : all('statusOk', { stoves: names(list()) }),
      };
    }
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event about a stove; a refusal is logged.
   * @param {string} key - The trigger.
   * @param {object} stove - The stove.
   * @param {object} data - Its data (the device added).
   */
  async function fire(key, stove, data = {}) {
    if (!gladys.connected) return;
    try {
      await gladys.publishSceneEvent(key, {
        device: idsOf(gladys, stove).device,
        device_name: clip(stoveName(stove), 100),
        ...data,
      });
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Commands Gladys sent (no echo) -------------------------------------------

  /** @param {string} id - The stove. */
  function markOwn(id) {
    ownChanges.set(id, now() + OWN_COMMAND_MS);
  }

  /**
   * @description Whether a stove was changed by Gladys a moment ago.
   * @param {string} id - The stove.
   * @returns {boolean} Own.
   */
  function isOwn(id) {
    const until = ownChanges.get(id);
    if (until === undefined) return false;
    if (now() > until) {
      ownChanges.delete(id);
      return false;
    }
    return true;
  }

  // --- Transitions ----------------------------------------------------------------

  /**
   * @description The scene events between two readings of a stove.
   * @param {object} stove - The stove.
   * @param {object|null} before - The previous values.
   * @param {object} after - The new values.
   */
  async function compare(stove, before, after) {
    if (!before) return;
    if (before.online !== after.online) {
      await fire(TRIGGERS.CONNECTION_CHANGED, stove, {
        state: after.online ? CONNECTION.BACK : CONNECTION.LOST,
        error: '',
      });
    }
    if (
      before.state !== after.state &&
      before.state !== 'offline' &&
      after.state !== 'offline' &&
      !isOwn(stove.id)
    ) {
      await fire(TRIGGERS.STATE_CHANGED, stove, {
        state: after.state,
        previous_state: before.state,
        state_label: clip(stateText(after.state, textLanguage()), 60),
        burning: after.burning,
      });
    }
    if (before.errorCode !== after.errorCode) {
      await fire(TRIGGERS.ERROR_CHANGED, stove, {
        state: after.errorCode ? ERROR_STATES.RAISED : ERROR_STATES.CLEARED,
        error_code: after.errorCode || before.errorCode,
        error_sub_code: after.errorCode ? after.errorSubCode : before.errorSubCode,
      });
    }
  }

  // --- Readings ---------------------------------------------------------------------

  /**
   * @description Read one stove; a failure counts towards "lost".
   * @param {object} stove - The stove.
   * @returns {Promise<boolean>} Something changed.
   */
  async function readOne(stove) {
    try {
      const status = await client.status(stove.id);
      const values = readStove(status);
      const before = stove.values;
      const wasLost = stove.lostFired;
      stove.status = status;
      stove.values = values;
      stove.ok = true;
      stove.error = null;
      stove.failingSince = null;
      stove.lostFired = false;
      state.recordPellets(stove.id, values.pelletsKg, now(), timezone);
      if (wasLost && values.online) {
        await fire(TRIGGERS.CONNECTION_CHANGED, stove, { state: CONNECTION.BACK, error: '' });
      }
      await compare(stove, wasLost ? null : before, values);
      return JSON.stringify(before) !== JSON.stringify(values);
    } catch (err) {
      if (err instanceof AuthError) throw err;
      return fail(stove, err?.message ?? String(err));
    }
  }

  /**
   * @description A stove that could not be read; "lost" after a grace delay.
   * @param {object} stove - The stove.
   * @param {string} message - Why.
   * @returns {Promise<boolean>} Something changed (lost now).
   */
  async function fail(stove, message) {
    if (stove.ok || stove.error !== message) {
      logger.warn(`Reading ${stoveName(stove)} failed: ${message}`);
    }
    stove.ok = false;
    stove.error = message;
    stove.failingSince = stove.failingSince ?? now();
    const grace = Math.max(LOST_GRACE_MS, 3 * config.refreshMs);
    if (stove.values && !stove.lostFired && now() - stove.failingSince >= grace) {
      stove.lostFired = true;
      if (stove.values.online) {
        await fire(TRIGGERS.CONNECTION_CHANGED, stove, {
          state: CONNECTION.LOST,
          error: clip(message, 300),
        });
      }
      return true;
    }
    return false;
  }

  /**
   * @description Read the list of stoves (now and then) and every stove.
   * @returns {Promise<void>} Done.
   */
  function read() {
    if (reading) return reading;
    reading = (async () => {
      if (!client || account.problem === 'credentials') {
        await reportStatus();
        return;
      }
      if (account.problem === 'auth' && now() < account.pausedUntil) return;
      let changed = false;
      try {
        if (now() - listedAt >= LIST_MS || stoves.size === 0) {
          const found = await client.listStoves();
          listedAt = now();
          for (const { id, name } of found) register(id, name);
        }
        account = { problem: null, error: null, pausedUntil: -Infinity };
        for (const stove of list()) changed = (await readOne(stove)) || changed;
        // Not one stove answered: RIKA Firenet itself is the problem.
        const failed = list().filter((stove) => !stove.ok);
        if (failed.length > 0 && failed.length === stoves.size) {
          account = { problem: 'unreachable', error: failed[0].error, pausedUntil: -1 };
        }
      } catch (err) {
        if (err instanceof AuthError) {
          if (account.problem !== 'auth') logger.warn(err.message);
          account = { problem: 'auth', error: err.message, pausedUntil: now() + AUTH_PAUSE_MS };
        } else {
          if (account.problem !== 'unreachable') {
            logger.warn(`RIKA Firenet: ${err?.message ?? err}`);
          }
          account = { problem: 'unreachable', error: err?.message ?? String(err), pausedUntil: -1 };
          // The stoves cannot be read either: count towards "lost".
          for (const stove of list()) changed = (await fail(stove, account.error)) || changed;
        }
      }
      state.save();
      await publishDiscovery();
      await publishStates();
      if (changed) refreshWidgets();
      await reportStatus();
    })().finally(() => {
      reading = null;
    });
    return reading;
  }

  /** @description Read again a moment after a command, to show its effect. */
  function readSoon() {
    track(
      sleep(AFTER_COMMAND_MS).then(() => read()),
      'Reading after a command',
    );
  }

  // --- Commands ---------------------------------------------------------------------

  /**
   * @description The stove of an external id, read at least once.
   * @param {string} externalId - Its Gladys external id.
   * @returns {object} The stove.
   */
  function stoveOfDevice(externalId) {
    const stove = list().find(
      (candidate) => idsOf(gladys, candidate).device === String(externalId ?? ''),
    );
    if (!stove) throw new Error(`Unknown RIKA stove: ${externalId}`);
    if (!stove.status?.controls) throw new Error(`${stoveName(stove)} has not been read yet`);
    if (!client) throw new Error('RIKA Firenet account not configured');
    return stove;
  }

  /**
   * @description Send controls changed, keeping the type RIKA gave each one
   *   (some come as strings).
   * @param {object} stove - The stove.
   * @param {object} changes - `{ controlName: value }`.
   * @param {string} what - For the log.
   */
  async function writeControls(stove, changes, what) {
    const current = stove.status.controls;
    const controls = { ...current };
    for (const [key, value] of Object.entries(changes)) {
      controls[key] = typeof current[key] === 'string' ? String(value) : value;
    }
    markOwn(stove.id);
    logger.info(`${stoveName(stove)}: ${what}`);
    await client.setControls(stove.id, controls);
    // Show the change at once; the next reading confirms it.
    stove.status = { ...stove.status, controls };
    stove.values = readStove(stove.status);
    await publishStates();
    refreshWidgets();
    readSoon();
  }

  /**
   * @description Several settings in one command (scene action).
   * @param {object} fields - The action fields.
   */
  async function setHeating(fields = {}) {
    const stove = stoveOfDevice(fields.device);
    const changes = {};
    const parts = [];
    const power = String(fields.power ?? POWER_CHOICES.KEEP);
    if (power === POWER_CHOICES.ON || power === POWER_CHOICES.OFF) {
      changes.onOff = power === POWER_CHOICES.ON;
      parts.push(power);
    }
    if (fields.operating_mode) {
      changes.operatingMode = modeCode(String(fields.operating_mode));
      parts.push(`mode ${fields.operating_mode}`);
    }
    if (
      fields.target_temperature !== undefined &&
      fields.target_temperature !== null &&
      fields.target_temperature !== ''
    ) {
      changes.targetTemperature = clampTemperature(fields.target_temperature);
      parts.push(`set point ${changes.targetTemperature} °C`);
    }
    if (
      fields.heating_power !== undefined &&
      fields.heating_power !== null &&
      fields.heating_power !== ''
    ) {
      changes.heatingPower = clampPower(fields.heating_power);
      parts.push(`power ${changes.heatingPower} %`);
    }
    if (parts.length === 0) return;
    await writeControls(stove, changes, parts.join(', '));
  }

  gladys.onSceneAction(SCENE_ACTIONS.SET_HEATING, async (fields = {}) => {
    await setHeating(fields);
  });

  gladys.onSetValue(async (device, feature, value) => {
    const id = String(feature?.external_id ?? '');
    const key = id.slice(id.lastIndexOf(':') + 1);
    const stove = stoveOfDevice(device?.external_id);
    const on = Number(value) >= 1;
    const fan = /^fan([12])(_level)?$/.exec(key);
    if (fan) {
      if (fan[2]) {
        const level = Math.round(Number(value));
        if (!Number.isFinite(level) || level < FAN_LEVEL.MIN || level > FAN_LEVEL.MAX) {
          throw new Error(`Invalid fan level: ${value}`);
        }
        await writeControls(
          stove,
          { [`convectionFan${fan[1]}Level`]: level },
          `fan ${fan[1]} level ${level}`,
        );
      } else {
        await writeControls(
          stove,
          { [`convectionFan${fan[1]}Active`]: on },
          `fan ${fan[1]} ${on ? 'on' : 'off'}`,
        );
      }
      return;
    }
    switch (key) {
      case FEATURE_KEYS.MODE:
        await writeControls(stove, { onOff: on }, on ? 'on' : 'off');
        return;
      case FEATURE_KEYS.TARGET_TEMPERATURE: {
        const target = clampTemperature(value);
        await writeControls(stove, { targetTemperature: target }, `set point ${target} °C`);
        return;
      }
      case FEATURE_KEYS.OPERATING_MODE:
        await writeControls(stove, { operatingMode: modeCode(String(value)) }, `mode ${value}`);
        return;
      case FEATURE_KEYS.HEATING_POWER: {
        const power = clampPower(value);
        await writeControls(stove, { heatingPower: power }, `power ${power} %`);
        return;
      }
      case FEATURE_KEYS.SCHEDULE:
        await writeControls(
          stove,
          { heatingTimesActiveForComfort: on },
          `weekly schedule ${on ? 'on' : 'off'}`,
        );
        return;
      case FEATURE_KEYS.FROST_PROTECTION:
        await writeControls(
          stove,
          { frostProtectionActive: on },
          `frost protection ${on ? 'on' : 'off'}`,
        );
        return;
      default:
        throw new Error(`Read-only feature: ${id}`);
    }
  });

  // --- Configuration button -----------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    const lines = [];
    if (!client) {
      return all('statusNoCredentials');
    }
    try {
      client.logout();
      await client.login();
      const found = await client.listStoves();
      listedAt = now();
      for (const { id, name } of found) register(id, name);
      account = { problem: null, error: null, pausedUntil: -Infinity };
      lines.push((lang) => t('testLogin', lang, { count: found.length }));
    } catch (err) {
      account =
        err instanceof AuthError
          ? { problem: 'auth', error: err.message, pausedUntil: now() + AUTH_PAUSE_MS }
          : { problem: 'unreachable', error: err.message, pausedUntil: -1 };
      await reportStatus();
      return err instanceof AuthError
        ? all('statusAuth')
        : all('statusUnreachable', { error: clip(err.message, 120) });
    }
    await read();
    for (const stove of list()) {
      lines.push((lang) => {
        const values = stove.values;
        if (!stove.ok || !values) {
          return t('testStoveFailed', lang, {
            name: stoveName(stove),
            error: clip(stove.error, 80),
          });
        }
        const degrees = (value) => (value === null ? '?' : `${formatNumber(value, lang)} °C`);
        return t('testStove', lang, {
          name: stoveName(stove),
          model: values.model || '?',
          state: stateText(values.state, lang),
          room: degrees(values.roomTemperature),
          target: degrees(values.targetTemperature),
          seen: minutesAgo(values.lastSeenMinutes, lang),
        });
      });
    }
    if (stoves.size === 0) lines.push((lang) => t('statusNone', lang));
    return all((lang) =>
      lines
        .map((line) => line(lang))
        .join('\n')
        .slice(0, 1500),
    );
  });

  // --- Widgets ------------------------------------------------------------------

  /**
   * @description Remember the language of a widget request.
   * @param {string} lang - The language.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      track(publishDiscovery(), 'Discovery');
      track(publishStates(), 'States');
    }
  }

  const widgetStoves = () =>
    list().map((stove) => ({ ...stove, externalId: idsOf(gladys, stove).device }));

  gladys.onWidgetGet(WIDGETS.STOVE, async ({ language: lang, settings } = {}) => {
    rememberLanguage(lang);
    return buildStoveWidget({
      stoves: widgetStoves(),
      settings,
      language: isLanguage(lang) ? lang : textLanguage(),
    });
  });

  gladys.onWidgetGet(WIDGETS.PELLETS, async ({ language: lang, settings } = {}) => {
    rememberLanguage(lang);
    return buildPelletsWidget({
      stoves: widgetStoves(),
      settings,
      pellets: (id) => state.pellets(id, now(), timezone),
      todayKey: dayOf(now(), timezone),
      language: isLanguage(lang) ? lang : textLanguage(),
    });
  });

  gladys.onWidgetAction(WIDGETS.STOVE, async (actionKey, params = {}) => {
    try {
      const shown = stoveOf(widgetStoves(), { device: params.device });
      const stove = stoveOfDevice(shown?.externalId ?? params.device);
      const target = stove.values.targetTemperature;
      switch (actionKey) {
        case WIDGET_ACTIONS.ON:
          await writeControls(stove, { onOff: true }, 'on');
          return all('toastOn');
        case WIDGET_ACTIONS.OFF:
          await writeControls(stove, { onOff: false }, 'off');
          return all('toastOff');
        case WIDGET_ACTIONS.DOWN:
        case WIDGET_ACTIONS.UP: {
          if (target === null) throw new Error('no set point');
          const value = clampTemperature(target + (actionKey === WIDGET_ACTIONS.UP ? 1 : -1));
          await writeControls(stove, { targetTemperature: value }, `set point ${value} °C`);
          return all('toastTarget', { value });
        }
        default:
          throw new Error(`Unknown button ${actionKey}`);
      }
    } catch (err) {
      logger.warn(`Widget action ${actionKey} failed: ${err.message}`);
      return all((lang) => t('toastFailed', lang, { error: err.message.slice(0, 120) }));
    }
  });

  // --- Devices and configuration --------------------------------------------------

  gladys.onScanRequest(async () => {
    listedAt = -Infinity;
    await read();
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async () => {
    // States sent before the device existed were dropped by Gladys;
    // publishChangedStates forgot them: publish them again.
    await publishStates();
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async () => {
    await publishStates();
  });

  /** @description (Re)start the reading clock at the configured period. */
  function startClock() {
    if (!clock) return;
    if (timer !== null) clearInterval(timer);
    timer = setInterval(() => track(read(), 'Reading'), config.refreshMs);
    timer.unref?.();
  }

  /**
   * @description Apply a configuration (start-up and changes).
   * @param {object} raw - The raw configuration.
   * @param {boolean} startup - At start-up.
   */
  async function applyConfig(raw, startup) {
    const previous = { ...config, language: textLanguage() };
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    if (startup) {
      for (const { id, name } of state.stoves()) register(id, name);
    }
    const credentialsChanged =
      startup || previous.email !== config.email || previous.password !== config.password;
    if (credentialsChanged) {
      client =
        config.email && config.password
          ? createClient({
              email: config.email,
              password: config.password,
              userAgent,
              ...(baseUrl ? { baseUrl } : {}),
            })
          : null;
      account = client
        ? { problem: null, error: null, pausedUntil: -Infinity }
        : { problem: 'credentials', error: null, pausedUntil: -Infinity };
      listedAt = -Infinity;
    }
    if (startup || previous.refreshMs !== config.refreshMs) startClock();
    if (credentialsChanged) await read();
    if (textLanguage() !== previous.language) {
      await publishDiscovery({ force: true });
      await publishStates();
    }
    await reportStatus();
    refreshWidgets();
  }

  gladys.onConfigUpdated(async (raw) => {
    await applyConfig(raw, false);
  });

  gladys.on('connected', async () => {
    lastStatus = null;
    lastDiscovery = null;
    await applyConfig(gladys.config ?? {}, true);
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    state.save();
  });

  return {
    read,
    stop,
    state,
    stoves: () => list(),
    account: () => ({ ...account }),
    idle: async () => {
      while (pending.size > 0 || reading) {
        await Promise.all([...pending, reading]);
      }
    },
  };
}

export {
  ACTIONS,
  LIST_MS,
  AUTH_PAUSE_MS,
  LOST_GRACE_MS,
  OWN_COMMAND_MS,
  AFTER_COMMAND_MS,
  TRIGGERS,
  createApp,
};
