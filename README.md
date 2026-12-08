# Gladys RIKA Firenet

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-rika-firenet?sort=semver)](https://github.com/William-De71/gladys-rika-firenet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-rika-firenet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-rika-firenet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![RIKA Firenet for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for the **RIKA** and **ANIMO** pellet stoves, through the **RIKA Firenet** cloud: switch on and off, set point, operating mode and power, state, temperatures and pellets burnt, with scenes on the state, errors and connection of the stove, and two dashboard widgets.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Not affiliated with RIKA. RIKA publishes no API: written after the routes of the RIKA Firenet web app as the open source integrations [Fockaert/rika-firenet-custom-component](https://github.com/Fockaert/rika-firenet-custom-component) (Home Assistant, MIT) and [ioBroker.rika-firenet](https://github.com/iobroker-community-adapters/ioBroker.rika-firenet) (MIT) use them (no code copied), and tested against a made-up RIKA Firenet served over HTTP; not yet against a real account and stove.

## Features

- **Your RIKA Firenet account**: email and password, the stoves of the account found by a scan, read every 60 s.
- **One Gladys device per stove**: on/off and set point as a thermostat, fire burning, operating mode (manual, automatic, comfort), heating power, weekly schedule, room and flame temperatures, state in words, error, pellets burnt and pellet hours; frost protection and MultiAir fans when the stove has them.
- **3 scene triggers**, **1 scene action** and **2 dashboard widgets** (below), a **Test the connection** button.
- **Pellets per day**: counted from the total counter of the stove, kept for 60 days.
- Four languages everywhere: English, French, German, Spanish.

## How it works

![Architecture: the integration container logs in to RIKA Firenet with the account of the user, reads the stoves and sends the commands over HTTPS (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-rika-firenet container]
  I -- "devices, changed states, scene events, widgets" --> G
  I -- "POST /web/login, GET /web/summary" --> R[RIKA Firenet cloud]
  I -- "GET /api/client/id/status (every 60 s)" --> R
  I -- "POST /api/client/id/controls" --> R
  R -- "Firenet module" --> S[RIKA / ANIMO stove]
  D[(/data/state.json)] -- "stoves, pellets per day" --> I
```

From a reading to a command:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant R as RIKA Firenet
  U->>G: Discover, scan
  G->>I: scan request
  I->>R: POST /web/login, GET /web/summary
  R-->>I: the stoves of the account
  I->>R: GET /api/client/<id>/status
  I->>G: discovered devices
  U->>G: add the stove
  I->>R: GET /api/client/<id>/status (every 60 s)
  I->>G: changed states
  G->>I: set value: set point 22 °C
  I->>R: POST /api/client/<id>/controls (whole controls)
  R-->>I: OK
  I->>G: set point 22 °C
```

### Transport

Cloud: HTTPS to `www.rika-firenet.com` with your account, one request at a time. The password is sent only to RIKA Firenet. A stove whose Firenet module was replaced by an Open Firenet bridge no longer shows in the cloud: that bridge publishes over MQTT with the Home Assistant discovery, which the MQTT integration of Gladys reads.

## Devices and features

| Feature                       | Category / type                        | Unit  | Command |
| ----------------------------- | -------------------------------------- | ----- | ------- |
| Heating (on/off)              | `thermostat` / mode                    | —     | yes     |
| Set point                     | `thermostat` / target-temperature      | °C    | yes     |
| Fire burning                  | `thermostat` / operating-state         | —     | no      |
| Operating mode, heating power | `text` / select                        | —, %  | yes     |
| Weekly schedule               | `switch` / binary                      | —     | yes     |
| Room temperature              | `temperature-sensor` / decimal         | °C    | no      |
| Flame temperature             | `temperature-sensor` / probe           | °C    | no      |
| State                         | `text` / text                          | —     | no      |
| Error                         | `unknown` / binary                     | —     | no      |
| Pellets burnt, pellet hours   | `counter-sensor` / integer, `duration` | kg, h | no      |
| Frost protection              | `switch` / binary (when present)       | —     | yes     |
| MultiAir fan 1 / 2, level     | `switch` / binary, `text` / select     | —     | yes     |

The controls RIKA Firenet reads (`/api/client/<id>/status`): `onOff`, `operatingMode`, `targetTemperature`, `heatingPower`, `heatingTimesActiveForComfort`, `frostProtectionActive`, `convectionFan<n>Active` / `Level`; the sensors: `statusMainState`, `statusSubState`, `statusError`, `inputRoomTemperature`, `inputFlameTemperature`, `parameterFeedRateTotal`, `parameterRuntimePellets`.

## Scene triggers, actions and widgets

![Generated illustration of the two widgets: the stove with its temperatures, state and buttons, and the pellets burnt per day — not a screenshot](docs/assets/widgets.en.png)

| Kind    | Key                  | Use                                                               |
| ------- | -------------------- | ----------------------------------------------------------------- |
| Trigger | `state_changed`      | Ignition, running, cleaning, burning off, standby, off, frost…    |
| Trigger | `error_changed`      | An error raised (with its code) or cleared                        |
| Trigger | `connection_changed` | The stove silent for 10 min in RIKA Firenet, or the cloud down    |
| Action  | `set_heating`        | On/off, operating mode, set point and power in one command        |
| Widget  | `stove`              | Temperatures, power, state, on/off and set point buttons          |
| Widget  | `pellets`            | Pellets burnt per day over two weeks, 7-day average, hours, total |

Examples: at 17:30 on weekdays → set the heating to comfort 21 °C; when the stove reports an error → send a message with its code; when the alarm is armed → switch the stove off.

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- A RIKA or ANIMO stove with its Firenet module, connected and visible in the RIKA Firenet app.
- The email and the password of the RIKA Firenet account.

## Installation

- **From the store**: Integrations → RIKA Firenet → Install.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-rika-firenet`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button       | Default   | Meaning                                            |
| --------------------- | --------- | -------------------------------------------------- |
| RIKA Firenet email    | —         | The email of the RIKA Firenet app                  |
| Password              | —         | Its password (secret)                              |
| Reading interval      | 60 s      | 30 to 600 seconds, one request per stove each time |
| Language of the texts | automatic | Feature names and states                           |
| Test the connection   | —         | Logs in, lists the stoves, shows what Gladys reads |

## Usage

1. Install the integration, type the email and the password, press **Test the connection**.
2. **Discover**, scan, then add your stoves.
3. Add the **Pellet stove** and **Pellets burnt** widgets to a dashboard.
4. Write your scenes: warm up before you come home, switch off when you leave, a message on an error.

## Development

```bash
npm install
npm test                       # node --test, a made-up RIKA Firenet on 127.0.0.1 only
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (the days of the pellet count, first guess of the language). `DEBUG=gladys-integration-sdk` shows the SDK logs.

The tests run a made-up RIKA Firenet on 127.0.0.1 (login form, summary page, status, controls, an ended session, a refusal, a service down): the client, the model of a stove, the devices (fields Discovery requires, category / type pairs, units, states), the pellets per day, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK (triggers, commands, no echo, a refused password, the cloud down). `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, the stove model and mainboard version, the result of "Test the connection" and the logs of the integration.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)). A status JSON of a real stove (without the email) helps check the fields.

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The password of the RIKA Firenet account is stored by Gladys as a secret, never logged, and sent only to `www.rika-firenet.com` over HTTPS. Anyone with the account can drive the stove: use a strong password.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (the account and "Test the connection"), `discovery.png` (the stoves found), `device.png` (the features of a stove), `scene.png` (a scene on an error).

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). RIKA, ANIMO, Firenet and MultiAir are trademarks of RIKA Innovative Ofentechnik GmbH, named here only to say which stoves the integration works with. Thanks to the Gladys documentation and SDK, and to the authors of the Home Assistant and ioBroker RIKA Firenet integrations.
