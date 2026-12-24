# Project Excellence

Persönliche Lern-App vom 25.12.2026 bis 12.02.2027.

## Öffnen und installieren

**https://carls12.github.io/project-excellence/**

- **Laptop:** Link in Chrome oder Edge öffnen und rechts in der Adresszeile auf **Installieren** klicken. Danach startet die App über ihr Symbol, auch ohne Internet.
- **Android:** Link in Chrome öffnen, Menü, „App installieren“.
- **iPhone:** Link in Safari öffnen, Teilen, „Zum Home-Bildschirm“. Danach nur noch über dieses Symbol öffnen.

Öffentlich sind nur die App und der Lernplan. Einträge, Berichte und Dateien bleiben auf dem Gerät.

## Jeden Tag

1. **Heute** öffnen, Block starten. Der Timer läuft weiter, auch wenn du die App schließt.
2. Block abhaken und Seiten sowie Zeit bestätigen. Unter 40 Seiten bleibt er „teilweise“.
3. Bei Klausuren Punkte, Themen und Fehler eintragen. Fehler kommen nach 24 und 72 Stunden wieder.
4. Arbeit oder Termine unter **Verfügbarkeit** eintragen. Verschoben wird nur, was du bestätigst.

## Jeden Sonntag

**Berichte** öffnen, Texte ergänzen, Vorschau prüfen, **Endgültig speichern**, dann **Teilen** und WhatsApp wählen. Kann ein Gerät keine Dateien teilen, lädt die App das PDF herunter. Spätere Korrekturen werden als neue Version abgelegt. Die App verschickt nie etwas selbst. Emojis lässt das PDF weg.

## Daten und Backup

Alles liegt nur im Browser auf dem jeweiligen Gerät. Wer Browserdaten löscht, löscht auch die Einträge.

- **Einstellungen → Backup sichern**, am besten jeden Sonntag. „Mit Dateien“ enthält auch Berichte und Klausuren.
- **Laptop und Handy abgleichen:** Backup auf Gerät A sichern, auf Gerät B mit **Zusammenführen** einlesen. Je Eintrag gewinnt die neuere Fassung.
- Backups sind nicht verschlüsselt und enthalten persönliche Texte.

## Für Änderungen

Kein Build nötig. Lokal testen mit `node server.mjs`. Der Plan steht in `js/plan.js`. Nach Änderungen in `sw.js` die Nummer bei `CACHE` erhöhen. Prüfen mit `node --test tests/logic.test.js`.

Enthaltene Bausteine: jsPDF (MIT), PDF.js (Apache 2.0), Source Sans 3 und Source Serif 4 (SIL OFL 1.1).
