# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for the **RIKA** and **ANIMO**
pellet stoves, through the **RIKA Firenet** cloud: a Node.js service (Node
22+, ESM, no build step) that runs in its own sandboxed Docker container and
talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. RIKA publishes no API: the integration uses the
routes of the RIKA Firenet web app, with the email and password of the user:
`POST /web/login` (form; 302 to `/web/summary` and a `connect.sid` cookie,
302 back to `/web/login` when refused), `GET /web/summary` (HTML, the stoves
in `<ul id="stoveList">`), `GET /api/client/<id>/status` (JSON: controls,
sensors, stoveFeatures, lastSeenMinutes; 401 without a session),
`POST /api/client/<id>/controls` (the whole controls object back, answer
"OK"). Facts learned from Fockaert/rika-firenet-custom-component (Home
Assistant, MIT) and ioBroker.rika-firenet (MIT), and from the live login page
(no code nor captured data copied); never tested against a real account.
Transport: cloud. A stove with an Open Firenet bridge instead of its Firenet
module is not in the cloud: the MQTT integration of the Gladys core reads that
bridge (Home Assistant discovery), so no local mode here.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

Without an account: the made-up RIKA Firenet of the tests
(`test/helpers/rika.js`) answers like the real routes on 127.0.0.1 (login,
summary, status, controls, an ended session, a refused change, the service
down), with two invented stoves.

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the
                        account (a refused login pauses 30 min), the list of
                        stoves (every hour), the reading clock
                        (refresh_seconds), transitions → scene events, the
                        no-echo window, commands, widgets, Test the connection
src/rika-api.js         the client of the account: login, summary page,
                        status, controls; one request at a time, a 401 logs
                        in again once
src/stove.js            the model: state from the main / sub states, values,
                        bounds of the commands (power, set point, modes)
src/device.js           one Gladys device per stove (thermostat mode, set
                        point and operating state, selects, switches,
                        sensors); their states (numbers as `state`, texts as
                        `text`)
src/events.js           scene trigger and action keys
src/widgets.js          stove and pellets widgets
src/state.js            /data/state.json: stove names, pellets per day
src/config.js           configuration (email, password, interval, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
test/helpers/rika.js    made-up RIKA Firenet served on 127.0.0.1
.github/scripts/release.mjs   version, changelog, bump (tested in test/)
```

## Rules

- **Commands send the whole controls.** RIKA Firenet takes the full
  `controls` object of the last status back, with the values changed; each
  value keeps the type RIKA gave it (some stoves send numbers as strings).
  The new values show at once, and the stove is read again 5 s later.
- **A refused login pauses for 30 minutes** (or until the configuration
  changes): never try a wrong password every minute.
- **No echo.** A stove Gladys changed is not announced back for
  `OWN_COMMAND_MS` (2 min): a scene reacting to a state and switching the
  stove would loop.
- **External ids are forever**, and so is every key users store: the devices
  `ext:<selector>:stove:<RIKA id>`, the feature keys (`mode`,
  `target_temperature`, `operating_state`, `operating_mode`,
  `heating_power`, `schedule`, `room_temperature`, `flame_temperature`,
  `status`, `error`, `pellets_total`, `pellet_hours`, `frost_protection`,
  `fan<n>`, `fan<n>_level`), feature `category` / `type` / `unit` / `min` /
  `max` / `step`, the select options, the keys of `config_schema`, `actions`,
  the widgets and their settings (`device`), the widget buttons
  (`switch_on`, `switch_off`, `target_down`, `target_up`), the scene
  triggers (fields, options, variables) and the scene action (fields).
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Texts are `text` states**: `publishChangedStates` takes a number as
  `state` and a text as `text`; the state and the selects are published in
  the configured language (select values stay the codes).
- **`should_poll` stays false**: the integration reads the stoves with its
  own clock (`refresh_seconds`, 30 to 600 s); `publishChangedStates` drops the
  unchanged values; only the states of created devices are sent.
- **Pellets per day** come from the total counter (`parameterFeedRateTotal`),
  by the days of the Gladys timezone; what burnt between the last reading of
  a day and midnight counts for the next day. 60 days kept in /data.
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** Write only under `/data`.
- **Secrets.** The password is a `secret` field, never logged; only the
  RIKA client sends it, to RIKA Firenet.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget budget**: 8 components, 6 tiles, 1 status, 1 chart, 4 buttons.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code nor data.** The protocol facts come from the Home
  Assistant and ioBroker integrations; the test service holds invented
  values.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0`; no `countries`; no permission. Transport: `["cloud"]`.
- **CI smoke test.** `ci.yml` counts the features (17) and states (17) of a
  stove with MultiAir and frost protection in the Docker image: update it
  with the features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (the made-up service stays on
  127.0.0.1).
