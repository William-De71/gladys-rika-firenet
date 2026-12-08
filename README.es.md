# Gladys RIKA Firenet

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-rika-firenet?sort=semver)](https://github.com/William-De71/gladys-rika-firenet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-rika-firenet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-rika-firenet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![RIKA Firenet para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para las estufas de pellets **RIKA** y **ANIMO**, a través de la nube **RIKA Firenet**: encendido y apagado, consigna, modo de funcionamiento y potencia, estado, temperaturas y pellets quemados, con escenas sobre el estado, los errores y la conexión de la estufa, y dos widgets.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sin relación con RIKA. RIKA no publica ninguna API: escrita a partir de las rutas de la aplicación web RIKA Firenet tal como las usan las integraciones libres [Fockaert/rika-firenet-custom-component](https://github.com/Fockaert/rika-firenet-custom-component) (Home Assistant, MIT) e [ioBroker.rika-firenet](https://github.com/iobroker-community-adapters/ioBroker.rika-firenet) (MIT) (sin copiar código), y probada contra un RIKA Firenet simulado servido por HTTP; todavía no con una cuenta y una estufa reales.

## Funciones

- **Su cuenta RIKA Firenet**: correo y contraseña, las estufas de la cuenta encontradas por una búsqueda, leídas cada 60 s.
- **Un dispositivo de Gladys por estufa**: encendido/apagado y consigna como termostato, fuego encendido, modo de funcionamiento (manual, automático, confort), potencia de calefacción, programa semanal, temperaturas de la estancia y de llama, estado en palabras, error, pellets quemados y horas; antiheladas y ventiladores MultiAir si la estufa los tiene.
- **3 disparadores de escena**, **1 acción de escena** y **2 widgets** (abajo), un botón **Probar la conexión**.
- **Pellets por día**: contados desde el contador total de la estufa, guardados 60 días.
- Cuatro idiomas en todas partes: inglés, francés, alemán, español.

## Cómo funciona

![Arquitectura: el contenedor de la integración entra en RIKA Firenet con la cuenta del usuario, lee las estufas y envía las órdenes por HTTPS (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-rika-firenet]
  I -- "dispositivos, estados cambiados, eventos de escena, widgets" --> G
  I -- "POST /web/login, GET /web/summary" --> R[nube RIKA Firenet]
  I -- "GET /api/client/id/status (cada 60 s)" --> R
  I -- "POST /api/client/id/controls" --> R
  R -- "módulo Firenet" --> S[estufa RIKA / ANIMO]
  D[(/data/state.json)] -- "estufas, pellets por día" --> I
```

De una lectura a una orden:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant R as RIKA Firenet
  U->>G: Descubrimiento, búsqueda
  G->>I: petición de búsqueda
  I->>R: POST /web/login, GET /web/summary
  R-->>I: las estufas de la cuenta
  I->>R: GET /api/client/<id>/status
  I->>G: dispositivos descubiertos
  U->>G: añade la estufa
  I->>R: GET /api/client/<id>/status (cada 60 s)
  I->>G: estados cambiados
  G->>I: valor: consigna 22 °C
  I->>R: POST /api/client/<id>/controls (todos los ajustes)
  R-->>I: OK
  I->>G: consigna 22 °C
```

### Transporte

Nube: HTTPS hacia `www.rika-firenet.com` con su cuenta, una petición cada vez. La contraseña solo se envía a RIKA Firenet. Una estufa cuyo módulo Firenet se sustituyó por un puente Open Firenet ya no aparece en la nube: ese puente publica por MQTT con el descubrimiento de Home Assistant, que lee la integración MQTT de Gladys.

## Dispositivos y funciones

| Función                          | Categoría / tipo                       | Unidad | Orden |
| -------------------------------- | -------------------------------------- | ------ | ----- |
| Calefacción (encendido/apagado)  | `thermostat` / mode                    | —      | sí    |
| Consigna                         | `thermostat` / target-temperature      | °C     | sí    |
| Fuego encendido                  | `thermostat` / operating-state         | —      | no    |
| Modo de funcionamiento, potencia | `text` / select                        | —, %   | sí    |
| Programa semanal                 | `switch` / binary                      | —      | sí    |
| Temperatura de la estancia       | `temperature-sensor` / decimal         | °C     | no    |
| Temperatura de llama             | `temperature-sensor` / probe           | °C     | no    |
| Estado                           | `text` / text                          | —      | no    |
| Error                            | `unknown` / binary                     | —      | no    |
| Pellets quemados, horas          | `counter-sensor` / integer, `duration` | kg, h  | no    |
| Antiheladas                      | `switch` / binary (si existe)          | —      | sí    |
| Ventilador MultiAir 1 / 2, nivel | `switch` / binary, `text` / select     | —      | sí    |

Los ajustes que lee RIKA Firenet (`/api/client/<id>/status`): `onOff`, `operatingMode`, `targetTemperature`, `heatingPower`, `heatingTimesActiveForComfort`, `frostProtectionActive`, `convectionFan<n>Active` / `Level`; las medidas: `statusMainState`, `statusSubState`, `statusError`, `inputRoomTemperature`, `inputFlameTemperature`, `parameterFeedRateTotal`, `parameterRuntimePellets`.

## Disparadores, acciones de escena y widgets

![Ilustración generada de los dos widgets: la estufa con sus temperaturas, su estado y sus botones, y los pellets quemados por día — no es una captura de pantalla](docs/assets/widgets.es.png)

| Tipo       | Clave                | Uso                                                                    |
| ---------- | -------------------- | ---------------------------------------------------------------------- |
| Disparador | `state_changed`      | Encendido, calentando, limpieza, apagándose, espera, apagada, heladas… |
| Disparador | `error_changed`      | Un error aparecido (con su código) o resuelto                          |
| Disparador | `connection_changed` | Estufa muda 10 min en RIKA Firenet, o nube caída                       |
| Acción     | `set_heating`        | Encendido/apagado, modo, consigna y potencia en una orden              |
| Widget     | `stove`              | Temperaturas, potencia, estado, botones de encendido y consigna        |
| Widget     | `pellets`            | Pellets por día durante dos semanas, media de 7 días, horas, total     |

Ejemplos: a las 17:30 entre semana → calefacción en confort a 21 °C; cuando la estufa indica un error → mensaje con su código; cuando se activa la alarma → apagar la estufa.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias más antiguas no pueden instalarla).
- Una estufa RIKA o ANIMO con su módulo Firenet, conectada y visible en la aplicación RIKA Firenet.
- El correo y la contraseña de la cuenta RIKA Firenet.

## Instalación

- **Desde la tienda**: Integraciones → RIKA Firenet → Instalar.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-rika-firenet`.
- **Modo desarrollador**: ejecute `npm start` con las variables que da Gladys (ver Desarrollo).

## Configuración

| Campo o botón          | Por defecto | Significado                                            |
| ---------------------- | ----------- | ------------------------------------------------------ |
| Correo de RIKA Firenet | —           | El correo de la aplicación RIKA Firenet                |
| Contraseña             | —           | Su contraseña (secreta)                                |
| Intervalo de lectura   | 60 s        | De 30 a 600 segundos, una petición por estufa cada vez |
| Idioma de los textos   | automático  | Nombres de las funciones y estados                     |
| Probar la conexión     | —           | Entra, lista las estufas, muestra lo que lee Gladys    |

## Uso

1. Instale la integración, escriba el correo y la contraseña, pulse **Probar la conexión**.
2. **Descubrimiento**, búsqueda, y añada sus estufas.
3. Añada los widgets **Estufa de pellets** y **Pellets quemados** a un panel.
4. Escriba sus escenas: calentar antes de volver, apagar al salir, un mensaje ante un error.

## Desarrollo

```bash
npm install
npm test                       # node --test, solo un RIKA Firenet simulado en 127.0.0.1
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (que da Gladys en modo desarrollador), y la integración lee `TZ` (los días del recuento de pellets, primera estimación del idioma). `DEBUG=gladys-integration-sdk` muestra los registros del SDK.

Las pruebas ejecutan un RIKA Firenet simulado en 127.0.0.1 (formulario de acceso, página de resumen, estado, ajustes, sesión terminada, rechazo, servicio caído): el cliente, el modelo de una estufa, los dispositivos (campos que exige el descubrimiento, pares categoría / tipo, unidades, estados), los pellets por día, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de release y toda la integración contra el Gladys simulado del SDK (disparadores, órdenes, sin eco, contraseña rechazada, nube caída). `test/structure.test.js` congela todas las claves que guardan los usuarios.

## Proceso de release

![Cadena de release (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y después calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, después `main` recibe el commit de release, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y después en la línea del changelog: escríbalo en inglés, para el usuario (`pr-title.yml` lo comprueba). No edite nunca `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar nada.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La release sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la release los llama, o láncelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una release.
- Tras la primera release, haga público el paquete `ghcr.io` (Package settings → Change visibility), o Gladys no podrá descargarlo.

## Solución de problemas

Vea [docs/es.md](docs/es.md#solución-de-problemas). Informe de los problemas con las versiones de Gladys y de la integración, el modelo de la estufa y la versión de su placa, el resultado de «Probar la conexión» y los registros de la integración.

## Contribuir

Issues y pull requests son bienvenidas. Ejecute `npm run format:check && npm run lint && npm test` antes de abrir una pull request y mantenga sin cambios todos los identificadores externos y claves guardadas (vea [CLAUDE.md](CLAUDE.md)). Un JSON de estado de una estufa real (sin el correo) ayuda a comprobar los campos.

## Seguridad

Vea [SECURITY.md](SECURITY.md): informe de las vulnerabilidades en privado. Gladys guarda la contraseña de la cuenta RIKA Firenet como secreto, nunca la registra y solo la envía a `www.rika-firenet.com` por HTTPS. Quien tenga la cuenta puede controlar la estufa: use una contraseña robusta.

## Capturas próximamente

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (la cuenta y «Probar la conexión»), `discovery.png` (las estufas encontradas), `device.png` (las funciones de una estufa), `scene.png` (una escena sobre un error).

## Licencia

[Licencia Apache 2.0](LICENSE) — vea también [NOTICE](NOTICE). RIKA, ANIMO, Firenet y MultiAir son marcas de RIKA Innovative Ofentechnik GmbH, citadas aquí solo para indicar con qué estufas funciona la integración. Gracias a la documentación y al SDK de Gladys, y a los autores de las integraciones RIKA Firenet de Home Assistant e ioBroker.
