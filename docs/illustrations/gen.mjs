// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) and the real HTTP client,
// wired to the fake Gladys of the SDK and the made-up RIKA Firenet of the
// tests (test/helpers/rika.js, served on 127.0.0.1), on a made-up Tuesday,
// 8 December 2026 at 18:00 in Paris, after two weeks of readings of a stove
// that burnt 6 to 14 kg of pellets a day (cold snap at the end). Never real
// data.
// Written as JSON for render.js: node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { LANGUAGES } = await load('src/i18n.js');
const { startFakeRika, EMAIL, PASSWORD } = await load('test/helpers/rika.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['stove', 'pellets'];
const DAY = 24 * 60 * 60 * 1000;
const T_END = Date.parse('2026-12-08T17:00:00Z');
// kg burnt each day, oldest first (14 days), then today until 18:00.
const DAILY = [7.2, 6.4, 8.1, 9.5, 8.8, 7.0, 6.2, 8.4, 10.6, 11.9, 12.4, 13.8, 12.1, 13.2];
const TODAY = 8.6;

/**
 * @description One language: the two widgets.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents.
 */
async function contents(language) {
  const rika = await startFakeRika();
  const salon = rika.stoves['84512'];
  const clock = { now: T_END - (DAILY.length + 1.5) * DAY };
  const gladys = createFakeGladys({
    config: { email: EMAIL, password: PASSWORD, language },
  });
  const app = createApp(gladys, {
    baseUrl: rika.baseUrl,
    now: () => clock.now,
    sleep: async () => {},
    statePath: null,
    clock: false,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  await app.idle();
  let total = salon.sensors.parameterFeedRateTotal;
  for (const kg of DAILY) {
    // One reading a day: each one closes the day before.
    clock.now += DAY;
    total += kg;
    salon.sensors.parameterFeedRateTotal = Math.round(total * 10) / 10;
    await app.read();
  }
  clock.now = T_END;
  salon.sensors.parameterFeedRateTotal = Math.round((total + TODAY) * 10) / 10;
  salon.sensors.parameterRuntimePellets = 1712;
  salon.sensors.inputRoomTemperature = 20.8;
  salon.sensors.inputFlameTemperature = 438;
  salon.controls.targetTemperature = 22;
  salon.controls.heatingPower = 70;
  await app.read();
  await app.idle();
  const result = {};
  for (const key of WIDGET_KEYS) {
    result[key] = (await gladys.fake.widgetGet(key, { language, settings: {} })).data.content;
  }
  await gladys.fake.shutdown();
  await rika.close();
  return result;
}

const all = {};
for (const language of LANGUAGES) {
  all[language] = await contents(language);
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    contents: all,
    images: {},
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
