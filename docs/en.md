# RIKA Firenet

## Overview

This integration brings your **RIKA** and **ANIMO** pellet stoves into Gladys through **RIKA Firenet**, the cloud service behind the RIKA Firenet app: switch the stove on or off, change the set point, the operating mode and the power, follow its state, its temperatures and the pellets it burns.

Typical uses: warm up the living room before you get home; switch the stove off when everyone leaves; get a notification when the stove reports an error or goes offline; keep the history of the room temperature and of the pellets burnt each day.

## Prerequisites

- Gladys Assistant 5.3.0 or later.
- A RIKA or ANIMO stove with its **Firenet** module, connected to the internet and visible in the RIKA Firenet app.
- The email and the password of your RIKA Firenet account (www.rika-firenet.com).
- A stove whose Firenet module was replaced by an **Open Firenet** bridge no longer shows in the cloud: that bridge publishes over MQTT with the Home Assistant discovery, which the MQTT integration of Gladys reads.

## Configuration

1. Install the integration.
2. **RIKA Firenet email** and **Password**: those of the RIKA Firenet app. Gladys keeps the password and sends it only to RIKA Firenet.
3. **Reading interval**: how often Gladys reads the stoves, 60 seconds by default (30 to 600). Each reading is one request per stove to the RIKA cloud.
4. Press **Test the connection**: it logs in, lists your stoves and shows what Gladys reads for each one.

## Usage

### Devices

Open **Discover** and run a scan: one Gladys device per stove of the account, with the name it has in RIKA Firenet.

| Feature                         | Gladys feature                                      | Command |
| ------------------------------- | --------------------------------------------------- | ------- |
| Heating                         | Thermostat mode: off / heating (switches the stove) | yes     |
| Set point                       | Thermostat set point, 14 to 28 °C                   | yes     |
| Fire burning                    | Thermostat operating state: idle / heating          | no      |
| Operating mode                  | Manual, automatic or comfort                        | yes     |
| Heating power                   | 30 to 100 % (manual mode)                           | yes     |
| Weekly schedule                 | The weekly heating schedule is followed             | yes     |
| Room and flame temperatures     | °C                                                  | no      |
| State                           | Ignition, running, cleaning, burning off, standby…  | no      |
| Error                           | The stove reports an error                          | no      |
| Pellets burnt, pellet hours     | kg, hours                                           | no      |
| Frost protection                | When the stove has it                               | yes     |
| MultiAir fans 1 and 2 and level | When the stove has them (level 0 = automatic)       | yes     |

A command takes a few seconds to reach the stove: Gladys shows the new value at once and reads the stove again 5 seconds later.

### Dashboard widgets

![Generated illustration of the two widgets: the stove with its temperatures, state and buttons, and the pellets burnt per day — not a screenshot](https://raw.githubusercontent.com/William-De71/gladys-rika-firenet/main/docs/assets/widgets.en.png)

- **Pellet stove**: room temperature, set point, flame temperature and power; the state, the mode and any error; buttons to switch on or off and to change the set point by one degree. The stove of the widget setting, the first one when empty.
- **Pellets burnt**: the pellets burnt each day over two weeks, today, the 7-day average, the pellet hours and the total. The count starts with the first readings: the first day is partial.

### Scenes

Triggers:

- **Stove state changed**: ignition, running, cleaning, burning off, standby, off, frost protection… Filter by stove and by new state. Not for a change Gladys made in the last 2 minutes, so that a scene cannot loop.
- **Stove error**: the stove reports an error (with its code) or the error is cleared.
- **Stove offline or back**: the stove has not spoken to RIKA Firenet for 10 minutes, or RIKA Firenet does not answer for 5 minutes, or it is back.

Action: **Set the heating**: several settings in one command (on/off, operating mode, set point, power); an empty field keeps its value.

A temperature is a device value: use the usual "Device value" condition to compare it.

Examples:

- At 17:30 on weekdays, if nobody is home → set the heating: on, comfort, 21 °C.
- When the stove reports an error → send a message with `{{triggerEvent.data.error_code}}`.
- When the alarm is armed → switch the stove off.

### Transport

Cloud: the integration talks to `www.rika-firenet.com` over HTTPS, with your account, like the RIKA Firenet app (`/web/login`, `/api/client/<id>/status`, `/api/client/<id>/controls`). RIKA publishes no API: these routes may change without notice.

## Troubleshooting

- **"refuses this email or password"**: check them in the RIKA Firenet app. After a refusal, Gladys waits 30 minutes before trying again, or until you change the configuration.
- **A stove "Offline"**: it has not spoken to RIKA Firenet for 10 minutes. Check its Firenet module and its internet connection in the RIKA Firenet app.
- **No stove found**: the stove must be linked to the account in the RIKA Firenet app; press "Test the connection".
- **A command is refused**: the RIKA Firenet app shows whether the stove accepts it (for example the set point is only used in comfort mode).
- To report a problem: the versions of Gladys and of the integration, the stove model and the mainboard version (menu Info of the stove), the result of "Test the connection" and the logs of the integration (Integrations → RIKA Firenet).
