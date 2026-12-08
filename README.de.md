# Gladys RIKA Firenet

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-rika-firenet?sort=semver)](https://github.com/William-De71/gladys-rika-firenet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-rika-firenet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-rika-firenet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![RIKA Firenet für Gladys Assistant](cover.jpg)

Externe Integration von [Gladys Assistant](https://gladysassistant.com) für die **RIKA**- und **ANIMO**-Pelletöfen über die **RIKA-Firenet**-Cloud: Ein und Aus, Solltemperatur, Betriebsart und Leistung, Zustand, Temperaturen und verbrannte Pellets, mit Szenen zu Zustand, Fehlern und Verbindung des Ofens und zwei Widgets.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Nicht mit RIKA verbunden. RIKA veröffentlicht keine API: geschrieben nach den Routen der RIKA-Firenet-Web-App, wie die freien Integrationen [Fockaert/rika-firenet-custom-component](https://github.com/Fockaert/rika-firenet-custom-component) (Home Assistant, MIT) und [ioBroker.rika-firenet](https://github.com/iobroker-community-adapters/ioBroker.rika-firenet) (MIT) sie nutzen (kein Code kopiert), und gegen ein nachgebautes RIKA Firenet über HTTP getestet; noch nicht mit einem echten Konto und Ofen.

## Funktionen

- **Ihr RIKA-Firenet-Konto**: E-Mail und Passwort, die Öfen des Kontos durch eine Suche gefunden, alle 60 s gelesen.
- **Ein Gladys-Gerät pro Ofen**: Ein/Aus und Solltemperatur als Thermostat, Feuer brennt, Betriebsart (manuell, Automatik, Komfort), Heizleistung, Wochenprogramm, Raum- und Flammentemperatur, Zustand im Klartext, Fehler, verbrannte Pellets und Betriebsstunden; Frostschutz und MultiAir-Gebläse, wenn der Ofen sie hat.
- **3 Szenenauslöser**, **1 Szenenaktion** und **2 Widgets** (unten), eine Taste **Verbindung testen**.
- **Pellets pro Tag**: aus dem Gesamtzähler des Ofens gezählt, 60 Tage aufbewahrt.
- Überall vier Sprachen: Englisch, Französisch, Deutsch, Spanisch.

## Funktionsweise

![Architektur: Der Container der Integration meldet sich mit dem Konto des Benutzers bei RIKA Firenet an, liest die Öfen und sendet die Befehle über HTTPS (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-rika-firenet]
  I -- "Geräte, geänderte Zustände, Szenenereignisse, Widgets" --> G
  I -- "POST /web/login, GET /web/summary" --> R[RIKA-Firenet-Cloud]
  I -- "GET /api/client/id/status (alle 60 s)" --> R
  I -- "POST /api/client/id/controls" --> R
  R -- "Firenet-Modul" --> S[RIKA- / ANIMO-Ofen]
  D[(/data/state.json)] -- "Öfen, Pellets pro Tag" --> I
```

Von einer Lesung zu einem Befehl:

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant R as RIKA Firenet
  U->>G: Erkennung, Suche
  G->>I: Suchanfrage
  I->>R: POST /web/login, GET /web/summary
  R-->>I: die Öfen des Kontos
  I->>R: GET /api/client/<id>/status
  I->>G: erkannte Geräte
  U->>G: fügt den Ofen hinzu
  I->>R: GET /api/client/<id>/status (alle 60 s)
  I->>G: geänderte Zustände
  G->>I: Wert: Solltemperatur 22 °C
  I->>R: POST /api/client/<id>/controls (alle Einstellungen)
  R-->>I: OK
  I->>G: Solltemperatur 22 °C
```

### Transport

Cloud: HTTPS zu `www.rika-firenet.com` mit Ihrem Konto, eine Anfrage nach der anderen. Das Passwort wird nur an RIKA Firenet gesendet. Ein Ofen, dessen Firenet-Modul durch eine Open-Firenet-Brücke ersetzt wurde, erscheint nicht mehr in der Cloud: Diese Brücke veröffentlicht über MQTT mit der Home-Assistant-Erkennung, die die MQTT-Integration von Gladys liest.

## Geräte und Funktionen

| Funktion                            | Kategorie / Typ                        | Einheit | Befehl |
| ----------------------------------- | -------------------------------------- | ------- | ------ |
| Heizung (Ein/Aus)                   | `thermostat` / mode                    | —       | ja     |
| Solltemperatur                      | `thermostat` / target-temperature      | °C      | ja     |
| Feuer brennt                        | `thermostat` / operating-state         | —       | nein   |
| Betriebsart, Heizleistung           | `text` / select                        | —, %    | ja     |
| Wochenprogramm                      | `switch` / binary                      | —       | ja     |
| Raumtemperatur                      | `temperature-sensor` / decimal         | °C      | nein   |
| Flammentemperatur                   | `temperature-sensor` / probe           | °C      | nein   |
| Zustand                             | `text` / text                          | —       | nein   |
| Fehler                              | `unknown` / binary                     | —       | nein   |
| Verbrannte Pellets, Betriebsstunden | `counter-sensor` / integer, `duration` | kg, h   | nein   |
| Frostschutz                         | `switch` / binary (wenn vorhanden)     | —       | ja     |
| MultiAir-Gebläse 1 / 2, Stufe       | `switch` / binary, `text` / select     | —       | ja     |

Die Einstellungen, die RIKA Firenet liest (`/api/client/<id>/status`): `onOff`, `operatingMode`, `targetTemperature`, `heatingPower`, `heatingTimesActiveForComfort`, `frostProtectionActive`, `convectionFan<n>Active` / `Level`; die Messwerte: `statusMainState`, `statusSubState`, `statusError`, `inputRoomTemperature`, `inputFlameTemperature`, `parameterFeedRateTotal`, `parameterRuntimePellets`.

## Szenenauslöser, Aktionen und Widgets

![Generierte Illustration der beiden Widgets: der Ofen mit Temperaturen, Zustand und Tasten, und die verbrannten Pellets pro Tag — kein Bildschirmfoto](docs/assets/widgets.de.png)

| Art      | Schlüssel            | Verwendung                                                           |
| -------- | -------------------- | -------------------------------------------------------------------- |
| Auslöser | `state_changed`      | Zündung, Heizbetrieb, Reinigung, Ausbrand, Bereitschaft, Aus, Frost… |
| Auslöser | `error_changed`      | Ein Fehler aufgetreten (mit Code) oder behoben                       |
| Auslöser | `connection_changed` | Ofen 10 Min. still in RIKA Firenet, oder Cloud ausgefallen           |
| Aktion   | `set_heating`        | Ein/Aus, Betriebsart, Solltemperatur und Leistung in einem Befehl    |
| Widget   | `stove`              | Temperaturen, Leistung, Zustand, Tasten Ein/Aus und Solltemperatur   |
| Widget   | `pellets`            | Pellets pro Tag über zwei Wochen, 7-Tage-Mittel, Stunden, gesamt     |

Beispiele: werktags um 17:30 → Heizung auf Komfort 21 °C; wenn der Ofen einen Fehler meldet → Nachricht mit dem Code; wenn die Alarmanlage scharf ist → Ofen ausschalten.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- Ein RIKA- oder ANIMO-Ofen mit seinem Firenet-Modul, verbunden und in der RIKA-Firenet-App sichtbar.
- E-Mail-Adresse und Passwort des RIKA-Firenet-Kontos.

## Installation

- **Aus dem Store**: Integrationen → RIKA Firenet → Installieren.
- **Über die Repository-URL**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-rika-firenet`.
- **Entwicklermodus**: Starten Sie `npm start` mit den von Gladys gegebenen Variablen (siehe Entwicklung).

## Konfiguration

| Feld oder Taste     | Standard    | Bedeutung                                                |
| ------------------- | ----------- | -------------------------------------------------------- |
| RIKA-Firenet-E-Mail | —           | Die E-Mail-Adresse der RIKA-Firenet-App                  |
| Passwort            | —           | Ihr Passwort (geheim)                                    |
| Leseintervall       | 60 s        | 30 bis 600 Sekunden, jedes Mal eine Anfrage pro Ofen     |
| Sprache der Texte   | Automatisch | Namen der Funktionen und Zustände                        |
| Verbindung testen   | —           | Meldet sich an, listet die Öfen, zeigt, was Gladys liest |

## Verwendung

1. Installieren Sie die Integration, geben Sie E-Mail und Passwort ein, drücken Sie **Verbindung testen**.
2. **Erkennung**, Suche, dann Ihre Öfen hinzufügen.
3. Fügen Sie die Widgets **Pelletofen** und **Verbrannte Pellets** einem Dashboard hinzu.
4. Schreiben Sie Ihre Szenen: vor der Heimkehr aufheizen, beim Verlassen ausschalten, eine Nachricht bei einem Fehler.

## Entwicklung

```bash
npm install
npm test                       # node --test, nur ein nachgebautes RIKA Firenet auf 127.0.0.1
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus gegeben), und die Integration liest `TZ` (die Tage der Pelletzählung, erste Schätzung der Sprache). `DEBUG=gladys-integration-sdk` zeigt die Protokolle des SDK.

Die Tests betreiben ein nachgebautes RIKA Firenet auf 127.0.0.1 (Anmeldeformular, Übersichtsseite, Zustand, Einstellungen, beendete Sitzung, Ablehnung, ausgefallener Dienst): der Client, das Modell eines Ofens, die Geräte (von der Erkennung verlangte Felder, Paare Kategorie / Typ, Einheiten, Zustände), die Pellets pro Tag, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das nachgebaute Gladys des SDK (Auslöser, Befehle, kein Echo, abgelehntes Passwort, ausgefallene Cloud). `test/structure.test.js` friert alle Schlüssel ein, die Benutzer speichern.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor vor 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: Schreiben Sie ihn auf Englisch, für den Benutzer (`pr-title.yml` prüft ihn). Bearbeiten Sie `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf von einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starten Sie sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Machen Sie nach dem ersten Release das Paket `ghcr.io` öffentlich (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melden Sie Probleme mit den Versionen von Gladys und der Integration, dem Ofenmodell und der Platinenversion, dem Ergebnis von „Verbindung testen“ und den Protokollen der Integration.

## Mitwirken

Issues und Pull Requests sind willkommen. Führen Sie `npm run format:check && npm run lint && npm test` vor einem Pull Request aus und lassen Sie alle externen IDs und gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)). Ein Zustands-JSON eines echten Ofens (ohne E-Mail) hilft, die Felder zu prüfen.

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Melden Sie Schwachstellen vertraulich. Das Passwort des RIKA-Firenet-Kontos speichert Gladys als Geheimnis, es wird nie protokolliert und nur über HTTPS an `www.rika-firenet.com` gesendet. Wer das Konto hat, kann den Ofen steuern: Wählen Sie ein starkes Passwort.

## Bildschirmfotos folgen

Die Bilder oben sind Illustrationen, keine Bildschirmfotos. Echte Bildschirmfotos kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (das Konto und „Verbindung testen“), `discovery.png` (die gefundenen Öfen), `device.png` (die Funktionen eines Ofens), `scene.png` (eine Szene zu einem Fehler).

## Lizenz

[Apache-Lizenz 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). RIKA, ANIMO, Firenet und MultiAir sind Marken der RIKA Innovative Ofentechnik GmbH und werden hier nur genannt, um zu sagen, mit welchen Öfen die Integration funktioniert. Dank an die Dokumentation und das SDK von Gladys sowie an die Autoren der RIKA-Firenet-Integrationen für Home Assistant und ioBroker.
