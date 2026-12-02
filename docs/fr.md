# BC Hydro

Suivez votre consommation d'électricité BC Hydro dans Gladys : consommation, coût, tarif à deux paliers (palier 1 / palier 2) et, en option, tarif horaire TOU (Time-of-Use). L'intégration fonctionne **uniquement via le cloud** et pour le **Canada** (Colombie-Britannique).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **BC Hydro** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

- **E-mail** et **Mot de passe** : vos identifiants du portail client BC Hydro. Les données du compteur intelligent doivent être disponibles sur votre compte. Elles sont publiées avec environ un jour de retard.
- **Tarif à deux paliers** : le palier 1 (kWh par jour : 1 350 kWh par 60 jours = 22,5) et les prix des paliers 1 et 2 en $/kWh. Les valeurs par défaut sont approximatives, BC Hydro les révise chaque année : vérifiez votre facture.
- **Tarif TOU (facultatif)** : activez-le si vous avez le tarif TOU, puis réglez les heures de pointe et les prix de pointe et de creuses. Coûts et tarifs suivent alors les heures au lieu des deux paliers.
- **Intervalle de lecture** : fréquence de lecture de BC Hydro (une heure par défaut).

Le bouton **Tester la connexion** vérifie vos identifiants.

> BC Hydro n'a pas d'API publique. L'intégration se connecte au portail client comme le fait l'intégration Home Assistant : un changement du portail peut la casser. Signalez tout problème sur le dépôt GitHub.

## Utilisation

Dans **Découverte**, ajoutez l'appareil **BC Hydro**. Il fournit :

- la dernière consommation journalière (kWh) et son coût ($) ;
- la consommation de la période de facturation (kWh) ;
- le tarif en vigueur ($/kWh) ;
- le palier (`step1` / `step2`), ou la période TOU (`peak` / `off_peak`) si le TOU est activé.

## Scènes et tableaux de bord

**Déclencheurs**

- _Palier changé_ : la période de facturation est passée au palier 1 ou 2. Variables : `tier`, `previous_tier`, `period_kwh`.
- _Période TOU changée_ : le tarif TOU est entré ou sorti des heures de pointe. Variables : `period`, `rate`.

**Action**

- _Actualiser les données BC Hydro_ : lit BC Hydro tout de suite. Sorties : `refreshed`, `tier`, `daily_kwh`, `period_kwh`.

**Widget**

- _BC Hydro_ : conso et coût du jour, palier, usage du palier 1, tarif, période TOU et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-bc-hydro/issues).
