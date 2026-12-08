# RIKA Firenet

## Présentation

Cette intégration amène vos poêles à granulés **RIKA** et **ANIMO** dans Gladys par **RIKA Firenet**, le service cloud de l’application RIKA Firenet : allumer ou éteindre le poêle, changer la consigne, le mode de fonctionnement et la puissance, suivre son état, ses températures et les granulés qu’il brûle.

Usages typiques : chauffer le salon avant votre retour ; éteindre le poêle quand tout le monde part ; être prévenu quand le poêle signale une erreur ou passe hors ligne ; garder l’historique de la température de la pièce et des granulés brûlés chaque jour.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un poêle RIKA ou ANIMO avec son module **Firenet**, connecté à Internet et visible dans l’application RIKA Firenet.
- L’e-mail et le mot de passe de votre compte RIKA Firenet (www.rika-firenet.com).
- Un poêle dont le module Firenet a été remplacé par un pont **Open Firenet** n’apparaît plus dans le cloud : ce pont publie en MQTT avec la découverte Home Assistant, que l’intégration MQTT de Gladys lit.

## Configuration

1. Installez l’intégration.
2. **E-mail RIKA Firenet** et **Mot de passe** : ceux de l’application RIKA Firenet. Gladys conserve le mot de passe et ne l’envoie qu’à RIKA Firenet.
3. **Intervalle de lecture** : la fréquence de lecture des poêles, 60 secondes par défaut (30 à 600). Chaque lecture fait une requête par poêle au cloud RIKA.
4. Appuyez sur **Tester la connexion** : elle se connecte, liste vos poêles et montre ce que Gladys lit pour chacun.

## Utilisation

### Appareils

Ouvrez **Découverte** et lancez une recherche : un appareil Gladys par poêle du compte, avec le nom qu’il porte dans RIKA Firenet.

| Fonction                              | Fonctionnalité Gladys                                  | Commande |
| ------------------------------------- | ------------------------------------------------------ | -------- |
| Chauffage                             | Mode du thermostat : arrêt / chauffe (allume le poêle) | oui      |
| Consigne                              | Consigne du thermostat, 14 à 28 °C                     | oui      |
| Feu allumé                            | État de fonctionnement : au repos / en chauffe         | non      |
| Mode de fonctionnement                | Manuel, automatique ou confort                         | oui      |
| Puissance de chauffe                  | 30 à 100 % (mode manuel)                               | oui      |
| Programme hebdomadaire                | Le programme de chauffe de la semaine est suivi        | oui      |
| Températures de la pièce et flamme    | °C                                                     | non      |
| État                                  | Allumage, en chauffe, nettoyage, extinction, veille…   | non      |
| Erreur                                | Le poêle signale une erreur                            | non      |
| Granulés brûlés, heures               | kg, heures                                             | non      |
| Hors-gel                              | Si le poêle l’a                                        | oui      |
| Ventilateurs MultiAir 1 et 2, vitesse | Si le poêle les a (vitesse 0 = automatique)            | oui      |

Une commande met quelques secondes à atteindre le poêle : Gladys affiche aussitôt la nouvelle valeur et relit le poêle 5 secondes plus tard.

### Widgets du tableau de bord

![Illustration générée des deux widgets : le poêle avec ses températures, son état et ses boutons, et les granulés brûlés par jour — pas une capture d’écran](https://raw.githubusercontent.com/William-De71/gladys-rika-firenet/main/docs/assets/widgets.fr.png)

- **Poêle à granulés** : température de la pièce, consigne, température de flamme et puissance ; l’état, le mode et une éventuelle erreur ; des boutons pour allumer ou éteindre et changer la consigne d’un degré. Le poêle du réglage du widget, le premier si vide.
- **Granulés brûlés** : les granulés brûlés chaque jour sur deux semaines, aujourd’hui, la moyenne sur 7 jours, les heures et le total. Le décompte commence aux premières lectures : le premier jour est partiel.

### Scènes

Déclencheurs :

- **État du poêle changé** : allumage, en chauffe, nettoyage, extinction, veille, arrêt, hors-gel… Filtre par poêle et par nouvel état. Pas pour un changement fait par Gladys dans les 2 dernières minutes, pour qu’une scène ne puisse pas boucler.
- **Erreur du poêle** : le poêle signale une erreur (avec son code) ou l’erreur disparaît.
- **Poêle hors ligne ou revenu** : le poêle ne parle plus à RIKA Firenet depuis 10 minutes, ou RIKA Firenet ne répond plus depuis 5 minutes, ou il est revenu.

Action : **Régler le chauffage** : plusieurs réglages en une commande (marche/arrêt, mode de fonctionnement, consigne, puissance) ; un champ vide garde sa valeur.

Une température est une valeur d’appareil : utilisez la condition habituelle « Valeur d’un appareil » pour la comparer.

Exemples :

- À 17 h 30 en semaine, si personne n’est à la maison → régler le chauffage : marche, confort, 21 °C.
- Quand le poêle signale une erreur → envoyer un message avec `{{triggerEvent.data.error_code}}`.
- Quand l’alarme est armée → éteindre le poêle.

### Transport

Cloud : l’intégration parle à `www.rika-firenet.com` en HTTPS, avec votre compte, comme l’application RIKA Firenet (`/web/login`, `/api/client/<id>/status`, `/api/client/<id>/controls`). RIKA ne publie pas d’API : ces routes peuvent changer sans préavis.

## Dépannage

- **« refuse cet e-mail ou ce mot de passe »** : vérifiez-les dans l’application RIKA Firenet. Après un refus, Gladys attend 30 minutes avant de réessayer, ou que vous changiez la configuration.
- **Un poêle « Hors ligne »** : il ne parle plus à RIKA Firenet depuis 10 minutes. Vérifiez son module Firenet et sa connexion Internet dans l’application RIKA Firenet.
- **Aucun poêle trouvé** : le poêle doit être lié au compte dans l’application RIKA Firenet ; appuyez sur « Tester la connexion ».
- **Une commande est refusée** : l’application RIKA Firenet montre si le poêle l’accepte (par exemple, la consigne ne sert qu’en mode confort).
- Pour signaler un problème : les versions de Gladys et de l’intégration, le modèle du poêle et la version de sa carte (menu Info du poêle), le résultat de « Tester la connexion » et les journaux de l’intégration (Intégrations → RIKA Firenet).
