# RIKA Firenet

## Überblick

Diese Integration bringt Ihre **RIKA**- und **ANIMO**-Pelletöfen über **RIKA Firenet**, den Cloud-Dienst der RIKA-Firenet-App, in Gladys: den Ofen ein- und ausschalten, Solltemperatur, Betriebsart und Leistung ändern, seinen Zustand, seine Temperaturen und die verbrannten Pellets verfolgen.

Typische Anwendungen: das Wohnzimmer vor Ihrer Heimkehr aufheizen; den Ofen ausschalten, wenn alle das Haus verlassen; benachrichtigt werden, wenn der Ofen einen Fehler meldet oder offline geht; den Verlauf der Raumtemperatur und der täglich verbrannten Pellets behalten.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Ein RIKA- oder ANIMO-Ofen mit seinem **Firenet**-Modul, mit dem Internet verbunden und in der RIKA-Firenet-App sichtbar.
- E-Mail-Adresse und Passwort Ihres RIKA-Firenet-Kontos (www.rika-firenet.com).
- Ein Ofen, dessen Firenet-Modul durch eine **Open-Firenet**-Brücke ersetzt wurde, erscheint nicht mehr in der Cloud: Diese Brücke veröffentlicht über MQTT mit der Home-Assistant-Erkennung, die die MQTT-Integration von Gladys liest.

## Konfiguration

1. Installieren Sie die Integration.
2. **RIKA-Firenet-E-Mail** und **Passwort**: die der RIKA-Firenet-App. Gladys speichert das Passwort und sendet es nur an RIKA Firenet.
3. **Leseintervall**: wie oft Gladys die Öfen liest, standardmäßig 60 Sekunden (30 bis 600). Jede Lesung ist eine Anfrage pro Ofen an die RIKA-Cloud.
4. Drücken Sie **Verbindung testen**: Sie meldet sich an, listet Ihre Öfen auf und zeigt, was Gladys für jeden liest.

## Verwendung

### Geräte

Öffnen Sie **Erkennung** und starten Sie eine Suche: ein Gladys-Gerät pro Ofen des Kontos, mit dem Namen, den er in RIKA Firenet trägt.

| Funktion                            | Gladys-Funktion                                          | Befehl |
| ----------------------------------- | -------------------------------------------------------- | ------ |
| Heizung                             | Thermostatmodus: aus / heizen (schaltet den Ofen)        | ja     |
| Solltemperatur                      | Thermostat-Sollwert, 14 bis 28 °C                        | ja     |
| Feuer brennt                        | Betriebszustand: Ruhe / heizt                            | nein   |
| Betriebsart                         | Manuell, Automatik oder Komfort                          | ja     |
| Heizleistung                        | 30 bis 100 % (manueller Betrieb)                         | ja     |
| Wochenprogramm                      | Das wöchentliche Heizprogramm wird befolgt               | ja     |
| Raum- und Flammentemperatur         | °C                                                       | nein   |
| Zustand                             | Zündung, Heizbetrieb, Reinigung, Ausbrand, Bereitschaft… | nein   |
| Fehler                              | Der Ofen meldet einen Fehler                             | nein   |
| Verbrannte Pellets, Betriebsstunden | kg, Stunden                                              | nein   |
| Frostschutz                         | Wenn der Ofen ihn hat                                    | ja     |
| MultiAir-Gebläse 1 und 2, Stufe     | Wenn der Ofen sie hat (Stufe 0 = Automatik)              | ja     |

Ein Befehl braucht einige Sekunden bis zum Ofen: Gladys zeigt den neuen Wert sofort und liest den Ofen 5 Sekunden später erneut.

### Dashboard-Widgets

![Generierte Illustration der beiden Widgets: der Ofen mit Temperaturen, Zustand und Tasten, und die verbrannten Pellets pro Tag — kein Bildschirmfoto](https://raw.githubusercontent.com/William-De71/gladys-rika-firenet/main/docs/assets/widgets.de.png)

- **Pelletofen**: Raumtemperatur, Solltemperatur, Flammentemperatur und Leistung; Zustand, Modus und ein eventueller Fehler; Tasten zum Ein- und Ausschalten und um die Solltemperatur um ein Grad zu ändern. Der Ofen aus der Widget-Einstellung, der erste, wenn leer.
- **Verbrannte Pellets**: die täglich verbrannten Pellets über zwei Wochen, heute, das 7-Tage-Mittel, die Stunden und die Gesamtmenge. Die Zählung beginnt mit den ersten Lesungen: Der erste Tag ist unvollständig.

### Szenen

Auslöser:

- **Ofenzustand geändert**: Zündung, Heizbetrieb, Reinigung, Ausbrand, Bereitschaft, Aus, Frostschutz… Filter nach Ofen und neuem Zustand. Nicht für eine Änderung durch Gladys in den letzten 2 Minuten, damit eine Szene keine Schleife bildet.
- **Ofenfehler**: Der Ofen meldet einen Fehler (mit Code) oder der Fehler ist behoben.
- **Ofen offline oder zurück**: Der Ofen hat sich seit 10 Minuten nicht bei RIKA Firenet gemeldet, oder RIKA Firenet antwortet seit 5 Minuten nicht, oder er ist zurück.

Aktion: **Heizung einstellen**: mehrere Einstellungen in einem Befehl (Ein/Aus, Betriebsart, Solltemperatur, Leistung); ein leeres Feld behält seinen Wert.

Eine Temperatur ist ein Gerätewert: Vergleichen Sie sie mit der üblichen Bedingung „Gerätewert“.

Beispiele:

- Werktags um 17:30, wenn niemand zu Hause ist → Heizung einstellen: ein, Komfort, 21 °C.
- Wenn der Ofen einen Fehler meldet → eine Nachricht mit `{{triggerEvent.data.error_code}}` senden.
- Wenn die Alarmanlage scharf geschaltet wird → den Ofen ausschalten.

### Transport

Cloud: Die Integration spricht über HTTPS mit `www.rika-firenet.com`, mit Ihrem Konto, wie die RIKA-Firenet-App (`/web/login`, `/api/client/<id>/status`, `/api/client/<id>/controls`). RIKA veröffentlicht keine API: Diese Routen können sich ohne Vorankündigung ändern.

## Fehlerbehebung

- **„lehnt diese E-Mail-Adresse oder dieses Passwort ab“**: Prüfen Sie sie in der RIKA-Firenet-App. Nach einer Ablehnung wartet Gladys 30 Minuten vor dem nächsten Versuch, oder bis Sie die Konfiguration ändern.
- **Ein Ofen „Offline“**: Er hat sich seit 10 Minuten nicht bei RIKA Firenet gemeldet. Prüfen Sie sein Firenet-Modul und seine Internetverbindung in der RIKA-Firenet-App.
- **Kein Ofen gefunden**: Der Ofen muss in der RIKA-Firenet-App mit dem Konto verknüpft sein; drücken Sie „Verbindung testen“.
- **Ein Befehl wird abgelehnt**: Die RIKA-Firenet-App zeigt, ob der Ofen ihn annimmt (die Solltemperatur gilt zum Beispiel nur im Komfortbetrieb).
- Um ein Problem zu melden: die Versionen von Gladys und der Integration, das Ofenmodell und die Version seiner Platine (Menü Info des Ofens), das Ergebnis von „Verbindung testen“ und die Protokolle der Integration (Integrationen → RIKA Firenet).
