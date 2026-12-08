// -----------------------------------------------------------------------------
// Dashboard widgets, built from the last readings (no request to RIKA
// Firenet while building):
//
//   - stove:   one stove (setting `device`, the first when empty): room
//              temperature, set point, flame temperature and power as tiles,
//              its state, mode and any error, and buttons to switch it on or
//              off and to change the set point by one degree;
//   - pellets: the pellets one stove burnt each day of the last two weeks,
//              counted from its total counter (state.js), with today, the
//              7-day average and its pellet hours.
//
// The content stays within the budget of the core (8 components, 6 tiles, 2
// texts, 1 status, 1 chart, 4 buttons) and every text exists in the four
// languages (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { stateText } from './device.js';
import { TEMPERATURE } from './stove.js';
import { t, minutesAgo } from './i18n.js';

const WIDGETS = { STOVE: 'stove', PELLETS: 'pellets' };
const WIDGET_ACTIONS = { ON: 'switch_on', OFF: 'switch_off', DOWN: 'target_down', UP: 'target_up' };
const TTL = { STOVE: 30, PELLETS: 600 };
const CHART_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const BURNING_COLOR = WIDGET_COLORS.SUCCESS;
const ALERT_STATES = ['offline', 'unknown'];

/**
 * @description A text-only content.
 * @param {string} text - The text.
 * @param {number} [ttl] - Its lifetime, in seconds.
 * @returns {object} The content.
 */
const messageContent = (text, ttl = 30) => ({
  ttl_seconds: ttl,
  components: [{ type: 'text', variant: 'body', text }],
});

/**
 * @description The stove a widget shows.
 * @param {object[]} stoves - The stoves (with `externalId`).
 * @param {object} [settings] - The widget settings (`device`).
 * @returns {object|null} The stove.
 */
function stoveOf(stoves, settings) {
  const wanted = String(settings?.device ?? '');
  return stoves.find((stove) => stove.externalId === wanted) ?? stoves[0] ?? null;
}

/**
 * @description The color of a state.
 * @param {object} values - The stove values.
 * @returns {string} A widget color.
 */
function stateColor(values) {
  if (values.errorCode) return WIDGET_COLORS.DANGER;
  if (ALERT_STATES.includes(values.state)) return WIDGET_COLORS.WARNING;
  if (values.burning) return BURNING_COLOR;
  return WIDGET_COLORS.NEUTRAL;
}

/**
 * @description A temperature tile (absent value: no tile).
 * @param {string} label - Its label.
 * @param {number|null} value - °C.
 * @param {string} icon - Its icon.
 * @param {string} [color] - Its color.
 * @returns {object|null} The tile.
 */
const temperatureTile = (label, value, icon, color = WIDGET_COLORS.NEUTRAL) =>
  value === null || value === undefined
    ? null
    : { type: 'value', label, value: Math.round(value * 10) / 10, unit: '°C', icon, color };

/**
 * @description The stove widget.
 * @param {object} options - Options.
 * @param {object[]} options.stoves - The stoves (with `externalId`).
 * @param {object} [options.settings] - The widget settings.
 * @param {string} options.language - The language.
 * @returns {object} The content.
 */
function buildStoveWidget({ stoves, settings, language }) {
  const stove = stoveOf(stoves, settings);
  if (!stove) return messageContent(t('widgetNoStove', language));
  if (!stove.values) return messageContent(t('widgetNotRead', language));
  const values = stove.values;
  const components = [];
  const tiles = [
    temperatureTile(t('tileRoom', language), values.roomTemperature, 'thermometer'),
    temperatureTile(t('tileTarget', language), values.targetTemperature, 'target'),
    temperatureTile(
      t('tileFlame', language),
      values.flameTemperature,
      'zap',
      values.burning ? BURNING_COLOR : WIDGET_COLORS.NEUTRAL,
    ),
    values.heatingPower === null
      ? null
      : {
          type: 'value',
          label: t('tilePower', language),
          value: values.heatingPower,
          unit: '%',
          icon: 'bar-chart-2',
          color: WIDGET_COLORS.NEUTRAL,
        },
  ].filter(Boolean);
  components.push(...tiles);

  const rows = [
    {
      label: t('rowState', language),
      value: (stateText(values.state, language) ?? '?').slice(0, 40),
      color: stateColor(values),
    },
  ];
  if (values.mode) {
    rows.push({
      label: t('rowMode', language),
      value: [
        t(`mode_${values.mode}`, language),
        values.schedule ? t('scheduleOn', language) : null,
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 40),
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  if (values.errorCode) {
    rows.push({
      label: t('rowError', language),
      value: t('errorValue', language, { code: values.errorCode, sub: values.errorSubCode }),
      icon: 'alert-triangle',
      color: WIDGET_COLORS.DANGER,
    });
  }
  if (!values.online) {
    rows.push({
      label: t('rowSeen', language),
      value: minutesAgo(values.lastSeenMinutes, language).slice(0, 40),
      color: WIDGET_COLORS.WARNING,
    });
  }
  components.push({ type: 'status', items: rows });

  const params = { device: stove.externalId };
  components.push(
    values.on
      ? {
          type: 'button',
          label: t('buttonOff', language),
          icon: 'power',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.OFF, params, confirm: true },
        }
      : {
          type: 'button',
          label: t('buttonOn', language),
          icon: 'power',
          style: 'primary',
          action: { key: WIDGET_ACTIONS.ON, params, confirm: true },
        },
  );
  if (values.targetTemperature !== null) {
    if (values.targetTemperature > TEMPERATURE.MIN) {
      components.push({
        type: 'button',
        label: t('buttonDown', language),
        icon: 'minus',
        style: 'secondary',
        action: { key: WIDGET_ACTIONS.DOWN, params },
      });
    }
    if (values.targetTemperature < TEMPERATURE.MAX) {
      components.push({
        type: 'button',
        label: t('buttonUp', language),
        icon: 'plus',
        style: 'secondary',
        action: { key: WIDGET_ACTIONS.UP, params },
      });
    }
  }
  return { ttl_seconds: TTL.STOVE, components };
}

/**
 * @description The day bars of the chart (the days without data at 0).
 * @param {object} history - `{ YYYY-MM-DD: kg }`.
 * @param {number|null} today - kg today.
 * @param {string} todayKey - Today, YYYY-MM-DD.
 * @returns {Array<{t: string, v: number}>} The points, oldest first.
 */
function dayPoints(history, today, todayKey) {
  const end = Date.parse(`${todayKey}T12:00:00Z`);
  const points = [];
  for (let i = CHART_DAYS - 1; i >= 0; i -= 1) {
    const day = new Date(end - i * DAY_MS).toISOString().slice(0, 10);
    const kg = i === 0 ? (today ?? 0) : (history[day] ?? 0);
    points.push({ t: `${day}T12:00:00.000Z`, v: Math.round(kg * 10) / 10 });
  }
  return points;
}

/**
 * @description The pellets widget.
 * @param {object} options - Options.
 * @param {object[]} options.stoves - The stoves (with `externalId`).
 * @param {object} [options.settings] - The widget settings.
 * @param {Function} options.pellets - `(id) => { today, history }`.
 * @param {string} options.todayKey - Today, YYYY-MM-DD.
 * @param {string} options.language - The language.
 * @returns {object} The content.
 */
function buildPelletsWidget({ stoves, settings, pellets, todayKey, language }) {
  const stove = stoveOf(stoves, settings);
  if (!stove) return messageContent(t('widgetNoStove', language), TTL.PELLETS);
  if (!stove.values) return messageContent(t('widgetNotRead', language));
  const { today, history } = pellets(stove.id);
  const components = [];
  const kg = (value) => ({ value: Math.round(value * 10) / 10, unit: t('unitKg', language) });
  if (today !== null) {
    components.push({
      type: 'value',
      label: t('tileToday', language),
      ...kg(today),
      icon: 'trending-up',
      color: WIDGET_COLORS.PRIMARY,
    });
  }
  const past = Object.entries(history)
    .filter(([day]) => day < todayKey)
    .sort()
    .slice(-7);
  if (past.length > 0) {
    components.push({
      type: 'value',
      label: t('tileWeek', language),
      ...kg(past.reduce((sum, [, value]) => sum + value, 0) / past.length),
      icon: 'calendar',
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  if (stove.values.pelletHours !== null) {
    components.push({
      type: 'value',
      label: t('tileHours', language),
      value: stove.values.pelletHours,
      unit: t('unitHours', language),
      icon: 'clock',
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  if (stove.values.pelletsKg !== null) {
    components.push({
      type: 'value',
      label: t('tileTotal', language),
      value: Math.round(stove.values.pelletsKg),
      unit: t('unitKg', language),
      icon: 'archive',
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  if (past.length > 0) {
    components.push({
      type: 'chart',
      chart_type: 'bar',
      title: t('chartTitle', language),
      series: [{ name: t('seriesKg', language), points: dayPoints(history, today, todayKey) }],
    });
  } else {
    components.push({ type: 'text', variant: 'caption', text: t('pelletsNoHistory', language) });
  }
  return { ttl_seconds: TTL.PELLETS, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  TTL,
  CHART_DAYS,
  stoveOf,
  stateColor,
  dayPoints,
  buildStoveWidget,
  buildPelletsWidget,
};
