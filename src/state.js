// -----------------------------------------------------------------------------
// What the integration remembers across restarts, in /data/state.json (mode
// 0600, the only writable place of the container), per stove:
//   - `name`: its name in RIKA Firenet, so a restart publishes it at once;
//   - `pellets`: the pellets burnt per day, from the total counter of the
//     stove (`parameterFeedRateTotal`, kg): `day` (YYYY-MM-DD in the timezone
//     of Gladys), `startKg` (the counter when the day began), `lastKg`, and
//     `history` (kg burnt on each past day, 60 days at most).
// A missing or unreadable file is an empty state.
// -----------------------------------------------------------------------------

import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DEFAULT_PATH = '/data/state.json';
const MAX_STOVES = 16;
const HISTORY_DAYS = 60;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const finite = (value) => (Number.isFinite(value) ? value : null);

/**
 * @description The day of an instant in a timezone.
 * @param {number} at - The instant (ms).
 * @param {string} timezone - IANA timezone.
 * @returns {string} YYYY-MM-DD.
 */
function dayOf(at, timezone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(at));
  } catch {
    return new Date(at).toISOString().slice(0, 10);
  }
}

/**
 * @description A pellet record read back from the file.
 * @param {unknown} value - The stored value.
 * @returns {object|null} The record.
 */
function cleanPellets(value) {
  if (!isObject(value) || !DAY.test(String(value.day))) return null;
  const history = {};
  for (const [day, kg] of Object.entries(isObject(value.history) ? value.history : {})) {
    if (DAY.test(day) && Number.isFinite(kg) && kg >= 0) history[day] = kg;
  }
  return {
    day: value.day,
    startKg: finite(value.startKg),
    lastKg: finite(value.lastKg),
    history,
  };
}

/**
 * @description Keep the last days of a history.
 * @param {object} history - `{ day: kg }`.
 * @returns {object} The history, HISTORY_DAYS at most.
 */
const trim = (history) => Object.fromEntries(Object.entries(history).sort().slice(-HISTORY_DAYS));

/**
 * @description Create the store.
 * @param {object} [options] - Options.
 * @param {string|null} [options.path] - The file (null: memory only, tests).
 * @param {object} [options.logger] - Logger.
 * @returns {object} The store.
 */
function createState({ path = DEFAULT_PATH, logger = null } = {}) {
  const stoves = new Map();
  let dirty = false;

  if (path) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      for (const [id, value] of Object.entries(isObject(parsed?.stoves) ? parsed.stoves : {})) {
        if (!isObject(value)) continue;
        stoves.set(id, {
          name: typeof value.name === 'string' ? value.name.slice(0, 80) : '',
          pellets: cleanPellets(value.pellets),
        });
      }
    } catch (err) {
      if (err.code !== 'ENOENT') logger?.warn(`Unreadable ${path}, starting afresh`);
    }
  }

  const record = (id) => {
    if (!stoves.has(id)) {
      stoves.set(id, { name: '', pellets: null });
      while (stoves.size > MAX_STOVES) stoves.delete(stoves.keys().next().value);
    }
    return stoves.get(id);
  };

  return {
    /** @returns {Array<{id: string, name: string}>} The stoves known. */
    stoves: () => [...stoves.entries()].map(([id, value]) => ({ id, name: value.name })),
    /**
     * @param {string} id - The stove.
     * @param {string} name - Its name.
     */
    rememberStove(id, name) {
      const entry = record(id);
      const clean = String(name ?? '').slice(0, 80);
      if (entry.name === clean) return;
      entry.name = clean;
      dirty = true;
    },
    /**
     * @description Count the pellets of a reading.
     * @param {string} id - The stove.
     * @param {number|null} totalKg - The total counter.
     * @param {number} at - The instant (ms).
     * @param {string} timezone - IANA timezone.
     */
    recordPellets(id, totalKg, at, timezone) {
      if (!Number.isFinite(totalKg) || totalKg < 0) return;
      const entry = record(id);
      const day = dayOf(at, timezone);
      const pellets = entry.pellets;
      if (!pellets || pellets.lastKg === null || totalKg < pellets.lastKg) {
        // First reading, or a counter set back (new mainboard): start again.
        entry.pellets = {
          day,
          startKg: totalKg,
          lastKg: totalKg,
          history: pellets?.history ?? {},
        };
        dirty = true;
        return;
      }
      if (pellets.day !== day) {
        if (pellets.day < day && pellets.startKg !== null) {
          pellets.history[pellets.day] = Math.max(0, pellets.lastKg - pellets.startKg);
          pellets.history = trim(pellets.history);
        }
        pellets.day = day;
        pellets.startKg = pellets.lastKg;
        dirty = true;
      }
      if (pellets.lastKg !== totalKg) {
        pellets.lastKg = totalKg;
        dirty = true;
      }
    },
    /**
     * @description The pellets burnt per day.
     * @param {string} id - The stove.
     * @param {number} at - Now (ms).
     * @param {string} timezone - IANA timezone.
     * @returns {{today: number|null, history: object}} kg today (null when
     *   unknown) and on the past days.
     */
    pellets(id, at, timezone) {
      const pellets = stoves.get(id)?.pellets;
      if (!pellets) return { today: null, history: {} };
      const history = { ...pellets.history };
      const day = dayOf(at, timezone);
      if (pellets.day !== day) {
        if (pellets.day < day && pellets.startKg !== null) {
          history[pellets.day] = Math.max(0, pellets.lastKg - pellets.startKg);
        }
        return { today: 0, history };
      }
      return { today: Math.max(0, pellets.lastKg - pellets.startKg), history };
    },
    /** @description Write the file when something changed (atomically). */
    save() {
      if (!dirty || !path) return;
      try {
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        writeFileSync(temporary, JSON.stringify({ stoves: Object.fromEntries(stoves) }), {
          mode: 0o600,
        });
        renameSync(temporary, path);
        dirty = false;
      } catch (err) {
        logger?.warn(`Unable to write ${path}: ${err.message}`);
      }
    },
  };
}

export { DEFAULT_PATH, MAX_STOVES, HISTORY_DAYS, dayOf, createState };
