# Gladys RIKA Firenet

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-rika-firenet?sort=semver)](https://github.com/William-De71/gladys-rika-firenet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-rika-firenet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-rika-firenet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![RIKA Firenet pour Gladys Assistant](cover.jpg)

Intégration externe de [Gladys Assistant](https://gladysassistant.com) pour les poêles à granulés **RIKA** et **ANIMO**, par le cloud **RIKA Firenet** : marche et arrêt, consigne, mode de fonctionnement et puissance, état, températures et granulés brûlés, avec des scènes sur l’état, les erreurs et la connexion du poêle, et deux widgets.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Non affiliée à RIKA. RIKA ne publie pas d’API : écrite d’après les routes de l’application web RIKA Firenet telles que les intégrations libres [Fockaert/rika-firenet-custom-component](https://github.com/Fockaert/rika-firenet-custom-component) (Home Assistant, MIT) et [ioBroker.rika-firenet](https://github.com/iobroker-community-adapters/ioBroker.rika-firenet) (MIT) les utilisent (aucun code copié), et testée contre un faux RIKA Firenet servi en HTTP ; pas encore avec un vrai compte et un vrai poêle.

## Fonctionnalités

- **Votre compte RIKA Firenet** : e-mail et mot de passe, les poêles du compte trouvés par une recherche, lus toutes les 60 s.
- **Un appareil Gladys par poêle** : marche/arrêt et consigne en thermostat, feu allumé, mode de fonctionnement (manuel, automatique, confort), puissance de chauffe, programme hebdomadaire, températures de la pièce et de flamme, état en clair, erreur, granulés brûlés et heures ; hors-gel et ventilateurs MultiAir si le poêle les a.
- **3 déclencheurs de scène**, **1 action de scène** et **2 widgets** (ci-dessous), un bouton **Tester la connexion**.
- **Granulés par jour** : comptés depuis le compteur total du poêle, gardés 60 jours.
- Quatre langues partout : anglais, français, allemand, espagnol.

## Fonctionnement

![Architecture : le conteneur de l’intégration se connecte à RIKA Firenet avec le compte de l’utilisateur, lit les poêles et envoie les commandes en HTTPS (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-rika-firenet]
  I -- "appareils, états changés, événements de scène, widgets" --> G
  I -- "POST /web/login, GET /web/summary" --> R[cloud RIKA Firenet]
  I -- "GET /api/client/id/status (toutes les 60 s)" --> R
  I -- "POST /api/client/id/controls" --> R
  R -- "module Firenet" --> S[poêle RIKA / ANIMO]
  D[(/data/state.json)] -- "poêles, granulés par jour" --> I
```

D’une lecture à une commande :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant R as RIKA Firenet
  U->>G: Découverte, recherche
  G->>I: demande de recherche
  I->>R: POST /web/login, GET /web/summary
  R-->>I: les poêles du compte
  I->>R: GET /api/client/<id>/status
  I->>G: appareils découverts
  U->>G: ajoute le poêle
  I->>R: GET /api/client/<id>/status (toutes les 60 s)
  I->>G: états changés
  G->>I: valeur : consigne 22 °C
  I->>R: POST /api/client/<id>/controls (tous les réglages)
  R-->>I: OK
  I->>G: consigne 22 °C
```

### Transport

Cloud : HTTPS vers `www.rika-firenet.com` avec votre compte, une requête à la fois. Le mot de passe n’est envoyé qu’à RIKA Firenet. Un poêle dont le module Firenet a été remplacé par un pont Open Firenet n’apparaît plus dans le cloud : ce pont publie en MQTT avec la découverte Home Assistant, que l’intégration MQTT de Gladys lit.

## Appareils et fonctionnalités

| Fonctionnalité                      | Catégorie / type                       | Unité | Commande |
| ----------------------------------- | -------------------------------------- | ----- | -------- |
| Chauffage (marche/arrêt)            | `thermostat` / mode                    | —     | oui      |
| Consigne                            | `thermostat` / target-temperature      | °C    | oui      |
| Feu allumé                          | `thermostat` / operating-state         | —     | non      |
| Mode de fonctionnement, puissance   | `text` / select                        | —, %  | oui      |
| Programme hebdomadaire              | `switch` / binary                      | —     | oui      |
| Température de la pièce             | `temperature-sensor` / decimal         | °C    | non      |
| Température de flamme               | `temperature-sensor` / probe           | °C    | non      |
| État                                | `text` / text                          | —     | non      |
| Erreur                              | `unknown` / binary                     | —     | non      |
| Granulés brûlés, heures             | `counter-sensor` / integer, `duration` | kg, h | non      |
| Hors-gel                            | `switch` / binary (si présent)         | —     | oui      |
| Ventilateur MultiAir 1 / 2, vitesse | `switch` / binary, `text` / select     | —     | oui      |

Les réglages que lit RIKA Firenet (`/api/client/<id>/status`) : `onOff`, `operatingMode`, `targetTemperature`, `heatingPower`, `heatingTimesActiveForComfort`, `frostProtectionActive`, `convectionFan<n>Active` / `Level` ; les mesures : `statusMainState`, `statusSubState`, `statusError`, `inputRoomTemperature`, `inputFlameTemperature`, `parameterFeedRateTotal`, `parameterRuntimePellets`.

## Déclencheurs, actions de scène et widgets

![Illustration générée des deux widgets : le poêle avec ses températures, son état et ses boutons, et les granulés brûlés par jour — pas une capture d’écran](docs/assets/widgets.fr.png)

| Type        | Clé                  | Usage                                                              |
| ----------- | -------------------- | ------------------------------------------------------------------ |
| Déclencheur | `state_changed`      | Allumage, chauffe, nettoyage, extinction, veille, arrêt, hors-gel… |
| Déclencheur | `error_changed`      | Une erreur apparue (avec son code) ou disparue                     |
| Déclencheur | `connection_changed` | Poêle muet 10 min dans RIKA Firenet, ou cloud en panne             |
| Action      | `set_heating`        | Marche/arrêt, mode, consigne et puissance en une commande          |
| Widget      | `stove`              | Températures, puissance, état, boutons marche/arrêt et consigne    |
| Widget      | `pellets`            | Granulés par jour sur deux semaines, moyenne 7 j, heures, total    |

Exemples : à 17 h 30 en semaine → chauffage en confort à 21 °C ; quand le poêle signale une erreur → message avec son code ; quand l’alarme est armée → éteindre le poêle.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l’installer).
- Un poêle RIKA ou ANIMO avec son module Firenet, connecté et visible dans l’application RIKA Firenet.
- L’e-mail et le mot de passe du compte RIKA Firenet.

## Installation

- **Depuis le store** : Intégrations → RIKA Firenet → Installer.
- **Depuis l’URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-rika-firenet`.
- **Mode développeur** : lancez `npm start` avec les variables données par Gladys (voir Développement).

## Configuration

| Champ ou bouton       | Défaut      | Rôle                                                    |
| --------------------- | ----------- | ------------------------------------------------------- |
| E-mail RIKA Firenet   | —           | L’e-mail de l’application RIKA Firenet                  |
| Mot de passe          | —           | Son mot de passe (secret)                               |
| Intervalle de lecture | 60 s        | 30 à 600 secondes, une requête par poêle à chaque fois  |
| Langue des textes     | automatique | Noms des fonctionnalités et états                       |
| Tester la connexion   | —           | Se connecte, liste les poêles, montre ce que Gladys lit |

## Utilisation

1. Installez l’intégration, saisissez l’e-mail et le mot de passe, appuyez sur **Tester la connexion**.
2. **Découverte**, recherche, puis ajoutez vos poêles.
3. Ajoutez les widgets **Poêle à granulés** et **Granulés brûlés** à un tableau de bord.
4. Écrivez vos scènes : chauffer avant le retour, éteindre en partant, un message sur une erreur.

## Développement

```bash
npm install
npm test                       # node --test, un faux RIKA Firenet sur 127.0.0.1 seulement
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (donnés par Gladys en mode développeur), et l’intégration lit `TZ` (les jours du décompte des granulés, première estimation de la langue). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK.

Les tests font tourner un faux RIKA Firenet sur 127.0.0.1 (formulaire de connexion, page de synthèse, état, réglages, session terminée, refus, service en panne) : le client, le modèle d’un poêle, les appareils (champs exigés par la découverte, couples catégorie / type, unités, états), les granulés par jour, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l’intégration contre le faux Gladys du SDK (déclencheurs, commandes, pas d’écho, mot de passe refusé, cloud en panne). `test/structure.test.js` fige toutes les clés que les utilisateurs enregistrent.

## Processus de release

![Chaîne de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version depuis les [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l’image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l’image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l’utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` montre la version et les notes sans rien publier.
- **Branche protégée** : des rulesets exigent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l’environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run depuis une autre branche ne l’obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l’image) pour finir une release.
- Après la première release, rendez public le package `ghcr.io` (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l’intégration, le modèle du poêle et la version de sa carte, le résultat de « Tester la connexion » et les journaux de l’intégration.

## Contribuer

Issues et pull requests bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d’ouvrir une pull request, et gardez inchangés tous les identifiants externes et clés enregistrées (voir [CLAUDE.md](CLAUDE.md)). Un JSON d’état d’un vrai poêle (sans l’e-mail) aide à vérifier les champs.

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. Le mot de passe du compte RIKA Firenet est conservé par Gladys comme secret, jamais journalisé, et envoyé seulement à `www.rika-firenet.com` en HTTPS. Quiconque a le compte peut piloter le poêle : choisissez un mot de passe solide.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d’écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (le compte et « Tester la connexion »), `discovery.png` (les poêles trouvés), `device.png` (les fonctionnalités d’un poêle), `scene.png` (une scène sur une erreur).

## Licence

[Licence Apache 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). RIKA, ANIMO, Firenet et MultiAir sont des marques de RIKA Innovative Ofentechnik GmbH, citées ici seulement pour dire avec quels poêles l’intégration fonctionne. Merci à la documentation et au SDK de Gladys, et aux auteurs des intégrations RIKA Firenet de Home Assistant et d’ioBroker.
