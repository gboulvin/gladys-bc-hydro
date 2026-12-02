# BC Hydro

Verfolgen Sie Ihren BC-Hydro-Stromverbrauch in Gladys: Verbrauch, Kosten, Zwei-Stufen-Tarif (Stufe 1 / Stufe 2) und optional den zeitvariablen TOU-Tarif (Time-of-Use). Die Integration arbeitet **nur über die Cloud** und gilt für **Kanada** (British Columbia).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **BC Hydro** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

- **E-Mail** und **Passwort**: Ihre Anmeldedaten für das BC-Hydro-Kundenportal. Die Daten des Smart Meters müssen in Ihrem Konto verfügbar sein. Sie erscheinen mit etwa einem Tag Verzögerung.
- **Zwei-Stufen-Tarif**: das Kontingent von Stufe 1 (kWh pro Tag: 1.350 kWh pro 60 Tage = 22,5) sowie die Preise für Stufe 1 und 2 in $/kWh. Die Standardwerte sind ungefähr, BC Hydro passt sie jährlich an: Prüfen Sie Ihre Rechnung.
- **TOU-Tarif (optional)**: Aktivieren Sie ihn, wenn Sie den TOU-Tarif haben, und legen Sie Spitzenzeiten sowie Spitzen- und Nebenzeitpreise fest. Kosten und Preise folgen dann den Uhrzeiten statt den zwei Stufen.
- **Abfrageintervall**: wie oft BC Hydro abgefragt wird (standardmäßig eine Stunde).

Mit **Verbindung testen** prüfen Sie Ihre Zugangsdaten.

> BC Hydro hat keine öffentliche API. Die Integration meldet sich wie die Home-Assistant-Integration im Kundenportal an; eine Änderung des Portals kann sie daher stören. Melden Sie Probleme im GitHub-Repository.

## Verwendung

Fügen Sie unter **Erkennung** das Gerät **BC Hydro** hinzu. Es liefert:

- den letzten Tagesverbrauch (kWh) und die Kosten ($);
- den Verbrauch des Abrechnungszeitraums (kWh);
- den aktuellen Tarif ($/kWh);
- die Stufe (`step1` / `step2`) oder bei aktivem TOU die TOU-Zeit (`peak` / `off_peak`).

## Szenen und Dashboards

**Auslöser**

- _Stufe gewechselt_: Der Abrechnungszeitraum wechselte zu Stufe 1 oder 2. Variablen: `tier`, `previous_tier`, `period_kwh`.
- _TOU-Zeit gewechselt_: Der TOU-Tarif begann oder beendete die Spitzenzeit. Variablen: `period`, `rate`.

**Aktion**

- _BC-Hydro-Daten aktualisieren_: liest BC Hydro sofort. Ausgaben: `refreshed`, `tier`, `daily_kwh`, `period_kwh`.

**Widget**

- _BC Hydro_: Tagesverbrauch und -kosten, Stufe, Stufe-1-Nutzung, Tarif, TOU-Zeit und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-bc-hydro/issues).
