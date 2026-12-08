// -----------------------------------------------------------------------------
// Entry point of the RIKA Firenet external integration.
//
// Brings the RIKA and ANIMO pellet stoves of a RIKA Firenet account into
// Gladys, through the RIKA Firenet cloud:
//   - devices: one per stove: on/off, set point, operating mode, heating
//     power, weekly schedule, room and flame temperatures, state, error,
//     pellets burnt and pellet hours; frost protection and MultiAir fans when
//     the stove has them;
//   - scene triggers: the stove changes state, reports an error or clears
//     it, goes offline or comes back;
//   - scene action: several heating settings in one command;
//   - dashboard widgets: the stove (with on/off and set point buttons) and
//     the pellets burnt per day.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';

const { version, homepage } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);

const gladys = new GladysIntegration();
createApp(gladys, { userAgent: `gladys-rika-firenet/${version} (+${homepage})` });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the RIKA Firenet integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
