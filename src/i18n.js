// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, states, widget contents, toasts, messages of the
// Configuration screen. Vocabulary of the Gladys interface (appareil / Gerät /
// dispositivo) and of pellet stoves (granulés / Pellets / pellets, consigne /
// Solltemperatur / consigna, hors-gel / Frostschutz / antiheladas). The RIKA
// names (Firenet, MultiAir) stay as they are.
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // Feature names.
  feature_mode: { en: 'Heating', fr: 'Chauffage', de: 'Heizung', es: 'Calefacción' },
  feature_target_temperature: {
    en: 'Set point',
    fr: 'Consigne',
    de: 'Solltemperatur',
    es: 'Consigna',
  },
  feature_operating_state: {
    en: 'Fire burning',
    fr: 'Feu allumé',
    de: 'Feuer brennt',
    es: 'Fuego encendido',
  },
  feature_operating_mode: {
    en: 'Operating mode',
    fr: 'Mode de fonctionnement',
    de: 'Betriebsart',
    es: 'Modo de funcionamiento',
  },
  feature_heating_power: {
    en: 'Heating power',
    fr: 'Puissance de chauffe',
    de: 'Heizleistung',
    es: 'Potencia de calefacción',
  },
  feature_schedule: {
    en: 'Weekly schedule',
    fr: 'Programme hebdomadaire',
    de: 'Wochenprogramm',
    es: 'Programa semanal',
  },
  feature_room_temperature: {
    en: 'Room temperature',
    fr: 'Température de la pièce',
    de: 'Raumtemperatur',
    es: 'Temperatura de la estancia',
  },
  feature_flame_temperature: {
    en: 'Flame temperature',
    fr: 'Température de flamme',
    de: 'Flammentemperatur',
    es: 'Temperatura de llama',
  },
  feature_status: { en: 'State', fr: 'État', de: 'Zustand', es: 'Estado' },
  feature_error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  feature_pellets_total: {
    en: 'Pellets burnt (kg)',
    fr: 'Granulés brûlés (kg)',
    de: 'Verbrannte Pellets (kg)',
    es: 'Pellets quemados (kg)',
  },
  feature_pellet_hours: {
    en: 'Pellet operating hours',
    fr: 'Heures de fonctionnement aux granulés',
    de: 'Betriebsstunden mit Pellets',
    es: 'Horas de funcionamiento con pellets',
  },
  feature_frost_protection: {
    en: 'Frost protection',
    fr: 'Hors-gel',
    de: 'Frostschutz',
    es: 'Antiheladas',
  },
  feature_fan: {
    en: 'MultiAir fan {n}',
    fr: 'Ventilateur MultiAir {n}',
    de: 'MultiAir-Gebläse {n}',
    es: 'Ventilador MultiAir {n}',
  },
  feature_fan_level: {
    en: 'MultiAir fan {n} level',
    fr: 'Vitesse du ventilateur MultiAir {n}',
    de: 'Stufe MultiAir-Gebläse {n}',
    es: 'Nivel del ventilador MultiAir {n}',
  },

  // Options.
  mode_manual: { en: 'Manual', fr: 'Manuel', de: 'Manuell', es: 'Manual' },
  mode_auto: { en: 'Automatic', fr: 'Automatique', de: 'Automatik', es: 'Automático' },
  mode_comfort: { en: 'Comfort', fr: 'Confort', de: 'Komfort', es: 'Confort' },
  optionPower: { en: '{power} %', fr: '{power} %', de: '{power} %', es: '{power} %' },
  optionLevel: {
    en: 'Level {level}',
    fr: 'Vitesse {level}',
    de: 'Stufe {level}',
    es: 'Nivel {level}',
  },
  fan_auto: { en: 'Automatic', fr: 'Automatique', de: 'Automatik', es: 'Automático' },

  // States.
  state_off: { en: 'Off', fr: 'Arrêté', de: 'Aus', es: 'Apagada' },
  state_standby: { en: 'Standby', fr: 'En veille', de: 'Bereitschaft', es: 'En espera' },
  state_external_request: {
    en: 'Waiting for the thermostat',
    fr: 'En attente du thermostat',
    de: 'Wartet auf den Thermostat',
    es: 'Esperando al termostato',
  },
  state_ignition: { en: 'Ignition', fr: 'Allumage', de: 'Zündung', es: 'Encendido' },
  state_starting_up: { en: 'Starting up', fr: 'Démarrage', de: 'Anlaufphase', es: 'Arranque' },
  state_running: { en: 'Running', fr: 'En chauffe', de: 'Heizbetrieb', es: 'Calentando' },
  state_cleaning: { en: 'Cleaning', fr: 'Nettoyage', de: 'Reinigung', es: 'Limpieza' },
  state_big_cleaning: {
    en: 'Full cleaning',
    fr: 'Grand nettoyage',
    de: 'Große Reinigung',
    es: 'Limpieza completa',
  },
  state_burn_off: { en: 'Burning off', fr: 'Extinction', de: 'Ausbrand', es: 'Apagándose' },
  state_split_log_check: {
    en: 'Log mode check',
    fr: 'Contrôle du mode bûches',
    de: 'Prüfung Scheitholzbetrieb',
    es: 'Control del modo leña',
  },
  state_split_log: { en: 'Log mode', fr: 'Mode bûches', de: 'Scheitholzbetrieb', es: 'Modo leña' },
  state_frost_protection: {
    en: 'Frost protection',
    fr: 'Hors-gel',
    de: 'Frostschutz',
    es: 'Antiheladas',
  },
  state_offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  state_unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },

  // Configuration screen.
  statusNoCredentials: {
    en: 'Enter the email and the password of your RIKA Firenet account.',
    fr: 'Saisissez l’e-mail et le mot de passe de votre compte RIKA Firenet.',
    de: 'Geben Sie die E-Mail-Adresse und das Passwort Ihres RIKA-Firenet-Kontos ein.',
    es: 'Introduzca el correo y la contraseña de su cuenta RIKA Firenet.',
  },
  statusAuth: {
    en: 'RIKA Firenet refuses this email or password.',
    fr: 'RIKA Firenet refuse cet e-mail ou ce mot de passe.',
    de: 'RIKA Firenet lehnt diese E-Mail-Adresse oder dieses Passwort ab.',
    es: 'RIKA Firenet rechaza este correo o esta contraseña.',
  },
  statusUnreachable: {
    en: 'RIKA Firenet does not answer: {error}',
    fr: 'RIKA Firenet ne répond pas : {error}',
    de: 'RIKA Firenet antwortet nicht: {error}',
    es: 'RIKA Firenet no responde: {error}',
  },
  statusNone: {
    en: 'Connected, but this account has no stove.',
    fr: 'Connecté, mais ce compte n’a aucun poêle.',
    de: 'Verbunden, aber dieses Konto hat keinen Ofen.',
    es: 'Conectado, pero esta cuenta no tiene ninguna estufa.',
  },
  statusOk: {
    en: 'Connected: {stoves}.',
    fr: 'Connecté : {stoves}.',
    de: 'Verbunden: {stoves}.',
    es: 'Conectado: {stoves}.',
  },
  statusOffline: {
    en: 'Connected; offline in RIKA Firenet: {stoves}.',
    fr: 'Connecté ; hors ligne dans RIKA Firenet : {stoves}.',
    de: 'Verbunden; in RIKA Firenet offline: {stoves}.',
    es: 'Conectado; sin conexión en RIKA Firenet: {stoves}.',
  },
  testLogin: {
    en: 'RIKA Firenet: login accepted, {count} stove(s).',
    fr: 'RIKA Firenet : connexion acceptée, {count} poêle(s).',
    de: 'RIKA Firenet: Anmeldung angenommen, {count} Ofen/Öfen.',
    es: 'RIKA Firenet: acceso aceptado, {count} estufa(s).',
  },
  testStove: {
    en: '{name} ({model}): {state}, room {room}, set point {target}, last seen {seen}.',
    fr: '{name} ({model}) : {state}, pièce {room}, consigne {target}, vu {seen}.',
    de: '{name} ({model}): {state}, Raum {room}, Soll {target}, zuletzt gesehen {seen}.',
    es: '{name} ({model}): {state}, estancia {room}, consigna {target}, visto {seen}.',
  },
  testStoveFailed: {
    en: '{name}: not read ({error}).',
    fr: '{name} : non lu ({error}).',
    de: '{name}: nicht gelesen ({error}).',
    es: '{name}: no leída ({error}).',
  },

  // Widgets.
  widgetNoStove: {
    en: 'No stove yet: add your RIKA stove in Gladys (Discovery).',
    fr: 'Aucun poêle pour l’instant : ajoutez votre poêle RIKA dans Gladys (Découverte).',
    de: 'Noch kein Ofen: Fügen Sie Ihren RIKA-Ofen in Gladys hinzu (Erkennung).',
    es: 'Ninguna estufa todavía: añada su estufa RIKA en Gladys (Descubrimiento).',
  },
  widgetNotRead: {
    en: 'The stove has not been read yet.',
    fr: 'Le poêle n’a pas encore été lu.',
    de: 'Der Ofen wurde noch nicht gelesen.',
    es: 'La estufa aún no se ha leído.',
  },
  tileRoom: { en: 'Room', fr: 'Pièce', de: 'Raum', es: 'Estancia' },
  tileTarget: { en: 'Set point', fr: 'Consigne', de: 'Soll', es: 'Consigna' },
  tileFlame: { en: 'Flame', fr: 'Flamme', de: 'Flamme', es: 'Llama' },
  tilePower: { en: 'Power', fr: 'Puissance', de: 'Leistung', es: 'Potencia' },
  tileToday: { en: 'Today', fr: 'Aujourd’hui', de: 'Heute', es: 'Hoy' },
  tileWeek: { en: '7-day average', fr: 'Moyenne 7 j', de: 'Mittel 7 Tage', es: 'Media 7 días' },
  tileHours: {
    en: 'Pellet hours',
    fr: 'Heures granulés',
    de: 'Pelletstunden',
    es: 'Horas pellets',
  },
  tileTotal: {
    en: 'Burnt in total',
    fr: 'Brûlés au total',
    de: 'Gesamt verbrannt',
    es: 'Total quemado',
  },
  rowState: { en: 'State', fr: 'État', de: 'Zustand', es: 'Estado' },
  rowError: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  rowMode: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
  rowSeen: { en: 'Last seen', fr: 'Vu', de: 'Zuletzt gesehen', es: 'Visto' },
  errorValue: {
    en: 'Code {code}.{sub}',
    fr: 'Code {code}.{sub}',
    de: 'Code {code}.{sub}',
    es: 'Código {code}.{sub}',
  },
  scheduleOn: { en: 'schedule', fr: 'programme', de: 'Programm', es: 'programa' },
  buttonOn: { en: 'Switch on', fr: 'Allumer', de: 'Einschalten', es: 'Encender' },
  buttonOff: { en: 'Switch off', fr: 'Éteindre', de: 'Ausschalten', es: 'Apagar' },
  buttonDown: { en: '−1 °C', fr: '−1 °C', de: '−1 °C', es: '−1 °C' },
  buttonUp: { en: '+1 °C', fr: '+1 °C', de: '+1 °C', es: '+1 °C' },
  chartTitle: {
    en: 'Pellets burnt per day (kg)',
    fr: 'Granulés brûlés par jour (kg)',
    de: 'Verbrannte Pellets pro Tag (kg)',
    es: 'Pellets quemados por día (kg)',
  },
  seriesKg: { en: 'Pellets', fr: 'Granulés', de: 'Pellets', es: 'Pellets' },
  pelletsNoHistory: {
    en: 'The daily count starts with the first readings: come back tomorrow.',
    fr: 'Le décompte par jour commence aux premières lectures : revenez demain.',
    de: 'Die Tageszählung beginnt mit den ersten Messungen: morgen wieder schauen.',
    es: 'El recuento diario empieza con las primeras lecturas: vuelva mañana.',
  },
  unitKg: { en: 'kg', fr: 'kg', de: 'kg', es: 'kg' },
  unitHours: { en: 'h', fr: 'h', de: 'h', es: 'h' },

  // Toasts.
  toastOn: {
    en: 'Switching the stove on.',
    fr: 'Allumage du poêle demandé.',
    de: 'Der Ofen wird eingeschaltet.',
    es: 'Encendiendo la estufa.',
  },
  toastOff: {
    en: 'Switching the stove off.',
    fr: 'Arrêt du poêle demandé.',
    de: 'Der Ofen wird ausgeschaltet.',
    es: 'Apagando la estufa.',
  },
  toastTarget: {
    en: 'Set point: {value} °C.',
    fr: 'Consigne : {value} °C.',
    de: 'Solltemperatur: {value} °C.',
    es: 'Consigna: {value} °C.',
  },
  toastFailed: {
    en: 'RIKA Firenet refused: {error}',
    fr: 'RIKA Firenet a refusé : {error}',
    de: 'RIKA Firenet hat abgelehnt: {error}',
    es: 'RIKA Firenet rechazó: {error}',
  },

  // Time.
  never: { en: 'never', fr: 'jamais', de: 'nie', es: 'nunca' },
  justNow: { en: 'just now', fr: 'à l’instant', de: 'gerade eben', es: 'ahora mismo' },
  minutesAgo: { en: '{n} min ago', fr: 'il y a {n} min', de: 'vor {n} Min.', es: 'hace {n} min' },
  hoursAgo: { en: '{n} h ago', fr: 'il y a {n} h', de: 'vor {n} Std.', es: 'hace {n} h' },
  daysAgo: { en: '{n} days ago', fr: 'il y a {n} jours', de: 'vor {n} Tagen', es: 'hace {n} días' },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} language - The value.
 * @returns {boolean} A language.
 */
const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('minutesAgo', 'fr', { n: 3 }); // -> 'il y a 3 min'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("20,5", "20.5").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @param {number} [digits] - The fraction digits at most.
 * @returns {string} The text.
 */
const formatNumber = (n, language, digits = 1) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: digits }).format(n);

/**
 * @description How long ago a number of minutes is: "just now", "12 min ago".
 * @param {number|null} minutes - Minutes (null: never).
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function minutesAgo(minutes, language) {
  if (minutes === null || minutes === undefined) return t('never', language);
  if (minutes < 1) return t('justNow', language);
  if (minutes < 60) return t('minutesAgo', language, { n: Math.floor(minutes) });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('hoursAgo', language, { n: hours });
  return t('daysAgo', language, { n: Math.floor(hours / 24) });
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, minutesAgo };
