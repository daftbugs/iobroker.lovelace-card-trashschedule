# ioBroker Lovelace Card – TrashSchedule

Benutzerdefinierte Lovelace-Karte für **ioBroker** zur Anzeige einzelner Abfalltypen mit Material Design Icon (MDI), optionaler Dringlichkeitsanimation, Wochentagsanzeige und Quittierung per Tap (`completed`).

---

## Voraussetzungen

1. **ioBroker Lovelace Adapter** ([ioBroker/ioBroker.lovelace](https://github.com/ioBroker/ioBroker.lovelace)) ist installiert und einsatzbereit.
2. **ioBroker TrashSchedule Adapter** ([klein0r/ioBroker.trashschedule](https://github.com/klein0r/ioBroker.trashschedule)) ist installiert und vollständig konfiguriert (inklusive Abfalltypen).
3. Die Karte ist kompakt und damit sehr gut kombinierbar in weiteren Containerkarten:

![Beispielkarte Recycling](assets/screenshot-recycling-collection-today.png) ![Beispielkarte Papier](assets/screenshot-paperwaste-collection-today.png)


4. Diese Containerkarten können z.B. `custom:stack-in-card`, `custom:auto-entities` sein. Hier ein Beispiel für einen horizontalen Stack, YAML s.u.

![Beispielkarte Horizontal Stack](assets/screenshot-horizontal-stack.png)

---

## Datenpunkte für Lovelace freigeben

Damit die Karte auf die Werte zugreifen und den Quittierungsstatus setzen kann, müssen die benötigten Datenpunkte des TrashSchedule-Adapters explizit **für Lovelace freigegeben** (d.h. als Entity im Lovelace-Adapter gemappt) sein. Fehlt eine Freigabe, bleibt der entsprechende Wert leer (z. B. fehlender Wochentag).

Pro Abfalltyp (Beispiel `<Typ>` = `gelbeSaecke`, `papiertonne`, `restmuell`) werden folgende Datenpunkte benötigt:

| Zweck | ioBroker-Datenpunkt (TrashSchedule) | Lovelace Entity-ID (Beispiel) | Erforderlich |
| :--- | :--- | :--- | :--- |
| Tage bis zur Abholung | `trashschedule.0.type.<Typ>.daysLeft` | `sensor.type_<Typ>_daysLeft` | Ja |
| Nächstes Abholdatum (Timestamp) | `trashschedule.0.type.<Typ>.nextDate` | `sensor.type_<Typ>_nextDate` | Ja |
| Icon-Farbe | `trashschedule.0.type.<Typ>.color` | `sensor.type_<Typ>_color` | Nein (optional) |
| Erledigt-Status (Quittierung) | `trashschedule.0.type.<Typ>.completed` | `input_boolean.type_<Typ>_completed` | Nein (für Tap-to-Complete) |

![ioBroker: Freigabe Datenpunkte](assets/screenshot-iobroker-variables.png)

---

## Installation

1. Die JavaScript-Datei (`trashschedule-card.js`) als Custom Card im `lovelace`-Adapter hinterlegen bzw. über die Ressourcenverwaltung einbinden.
2. Die Karte im Dashboard per YAML einbinden.

---

## Konfiguration

### Optionen

| Parameter | Typ | Standard | Beschreibung |
| :--- | :--- | :--- | :--- |
| `daysleft` | string | – | **Erforderlich.** Entity-ID für die verbleibenden Tage. |
| `date` | string | – | **Erforderlich.** Entity-ID für das nächste Abholdatum (Unix-Timestamp in ms oder s / ISO-String). |
| `icon` | string | – | **Erforderlich.** MDI-Icon (z. B. `mdi:recycle`, `mdi:newspaper`, `mdi:trash-can`). |
| `name` | string | `""` | Anzeigename über dem Icon. |
| `trashcolor` | string | `""` | Entity-ID für die Icon-Farbe. |
| `icon_color` | string | `""` | Feste Farbe (überschreibt `trashcolor`). |
| `iconSize` | number | `48` | Größe des Icons in Pixeln. |
| `animate` | boolean | `false` | Aktiviert die Puls-Animation bei Fälligkeit heute/morgen (deaktiviert, wenn quittiert). |
| `completed` | string | `""` | Entity-ID für den Erledigt-Status (`boolean`). |
| `allow_toggle_completed` | boolean | `false` | Erlaubt das erneute Antippen zum Zurücksetzen, wenn `completed` bereits `true` ist. |
| `tap_action` | object | – | Standard Lovelace-`tap_action` (z. B. `input_boolean.toggle`). Wenn gesetzt, wird `hass-action` ausgelöst. |
| `locale` | string | Browser/HA | Sprache/Gebietsschema (`de` / `en`). |
| `timezone` | string | System | Zeitzone für die Wochentagsberechnung (z. B. `Europe/Berlin`). |

---

## Beispiel: Drei Abfallarten in einem Rahmen

Mit `custom:stack-in-card` und `card_mod` lassen sich mehrere Karten nebeneinander ohne sichtbare Trennlinien in einem gemeinsamen Rahmen darstellen:

```yaml
type: custom:stack-in-card
title: Müllabholung
mode: horizontal
card_mod:
  style: |
    ha-card {
      border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color));
      border-radius: var(--ha-card-border-radius, 12px);
      box-shadow: var(--ha-card-box-shadow, none);
      overflow: hidden;
    }
    hui-horizontal-stack-card,
    #root {
      gap: 0 !important;
    }
    .card-content,
    #root > * {
      margin: 0 !important;
      padding: 0 !important;
    }
    ha-card > * > * {
      border: none !important;
      box-shadow: none !important;
      border-radius: 0 !important;
    }
cards:
  - type: custom:trashschedule-card
    name: Gelbe Säcke
    icon: mdi:recycle
    animate: true
    completed: input_boolean.type_gelbeSaecke_completed
    allow_toggle_completed: true
    daysleft: sensor.type_gelbeSaecke_daysLeft
    date: sensor.type_gelbeSaecke_nextDate
    trashcolor: sensor.type_gelbeSaecke_color
    tap_action:
      action: call-service
      service: input_boolean.toggle
      target:
        entity_id: input_boolean.type_gelbeSaecke_completed

  - type: custom:trashschedule-card
    name: Papiermüll
    icon: mdi:newspaper
    animate: true
    completed: input_boolean.type_papiertonne_completed
    allow_toggle_completed: true
    daysleft: sensor.type_papiertonne_daysLeft
    date: sensor.type_papiertonne_nextDate
    trashcolor: sensor.type_papiertonne_color
    tap_action:
      action: call-service
      service: input_boolean.toggle
      target:
        entity_id: input_boolean.type_papiertonne_completed

  - type: custom:trashschedule-card
    name: Restmüll
    icon: mdi:trash-can
    animate: true
    completed: input_boolean.type_restmuell_completed
    allow_toggle_completed: true
    daysleft: sensor.type_restmuell_daysLeft
    date: sensor.type_restmuell_nextDate
    trashcolor: sensor.type_restmuell_color
    tap_action:
      action: call-service
      service: input_boolean.toggle
      target:
        entity_id: input_boolean.type_restmuell_completed