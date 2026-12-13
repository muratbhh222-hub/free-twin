# Free Twin: Stand 13.12.2026

**Neu 13.12.: "Build your free studio"** auf der Web-Seite. Rechner wählen (Mac 8 bis 32+ GB, NVIDIA 8 bis 24+ GB, nur CPU), jede Karte zeigt "runs / maybe / won't run" mit Grund, "+ Studio" sammelt Modelle, das Studio zählt was läuft und was nicht kommerziell ist, gibt ein fertiges setup.sh und einen Teilen-Link (#studio=...). 129 Tests grün, 98 % Coverage, im Browser geprüft (Desktop, 375 px, 320 px, hell/dunkel, manipulierte Links). Commit 8f255a9. Noch NICHT auf GitHub: Repo anlegen + pushen macht Murat (Befehle unten).

```bash
cd ~/free-twin && gh repo create free-twin --public --source . --push
```

Danach auf GitHub: Settings → Pages → Source: GitHub Actions. Dann ist die Seite live unter https://muratbhh222-hub.github.io/free-twin/


## Was es ist

Link von einem bezahlten KI-Tool rein, Free Twin liest die **öffentliche** Produktseite, erkennt,
**was** das Tool kann (Text-zu-Video, Stimme klonen, Hintergrund entfernen ...), und zeigt pro
Funktion Open-Source-Modelle, die du selbst laufen lassen kannst: Lizenz, ob kommerziell erlaubt,
Mac/NVIDIA, ehrliche Qualitätsnotiz, fertiger Setup-Befehl.

Die Grenze steht im README und in jeder Ausgabe: Funktionen beschreiben, nie UI, Branding, Prompts,
Assets oder Code kopieren, nie hinter Logins, nie Paywalls oder Limits umgehen, nie die API des
bezahlten Dienstes aufrufen.

## Was funktioniert

- **CLI** `free-twin <url>` (TypeScript, null Laufzeit-Abhängigkeiten, Node 22.18+):
  - prüft erst `robots.txt` und hält sich dran (5xx oder Netzfehler bei robots.txt = Seite wird nicht geladen)
  - nur öffentliche http(s)-Adressen, kein localhost, keine privaten IPs, keine URLs mit Passwort
  - ein normaler GET ohne Cookies, Timeout 15 s, max 2 MB, nur HTML, 401/403 = Stopp, max 3 Redirects (jeder neu geprüft)
  - Seitentext gilt als unsicher: Steuerzeichen und ANSI-Codes werden vor der Ausgabe entfernt
  - `--file` (gespeicherte Seite), `--json`, `--commercial` (blendet nicht-kommerzielle Modelle aus)
- **Katalog** `catalog/*.json`: 11 Fähigkeiten, je 2 bis 4 Modelle, 41 Einträge. Jede Lizenz wurde von
  Recherche-Agenten auf der Modellkarte bzw. im Repo gelesen, mit Link und Datum.
  LTX ist drin, mit deinem Setup (ltx-2-mlx, q4, `--low-ram`, ~4,5 Min für 4 s auf dem M5).
- **Matcher**: feste Schlüsselwort-Regeln, kein LLM nötig. Die optionale LLM-Stufe gibt es nur als Schnittstelle, standardmäßig aus, sie liest keine Keys.
- **Web-Seite** `web/`: läuft komplett im Browser, gleicher Matcher, gleicher Katalog. Text der Produktseite
  einfügen oder Tool beschreiben, oder den Katalog durchklicken. Getestet: Suche, Ergebnis-Karten, keine
  horizontale Scroll-Leiste auf 375 px. GitHub-Pages-Workflow liegt bei.
- **Tests**: 107 grün, Coverage ~98 % Zeilen / ~89 % Branches (Schwelle 80 %), Typecheck sauber.

## Lizenz-Überraschungen aus der Recherche

- **LTX-2**: Code Apache, Gewichte nur frei unter 10 Mio. $ Jahresumsatz. Für dich egal, steht aber drin.
- **HunyuanVideo 1.5**: Lizenz gilt **nicht in der EU, UK und Südkorea**. In Deutschland also faktisch nicht nutzbar.
- **CogVideoX 5B**: eigene Lizenz, kommerziell nur mit Registrierung und bis 1 Mio. Besuche im Monat.
- **rembg**: Code MIT, aber das Standardmodell ist inzwischen BRIA (kommerziell kostenpflichtig). Mit `-m birefnet-general` sauber.
- **FLUX.1 dev / Kontext dev, XTTS-v2, F5-TTS, RMBG, Wav2Lip, LatentSync, MusicGen**: Gewichte nicht kommerziell.
- **Chatterbox**: MIT, aber seit Aug 2026 nicht mehr gepflegt, Ausgaben tragen ein Wasserzeichen.

## Was NICHT geklappt hat (ehrlich)

**Der Test auf 3 echten Seiten fehlt.** Die Sandbox dieser Session lässt Node nicht ins Internet
(Proxy sperrt die Domains), und den Umweg über den Browser hat die Sicherheitsprüfung abgelehnt, zu Recht.
Deshalb laufen die End-to-End-Tests auf selbst geschriebenen Beispielseiten (`test/fixtures/`, keine Kopien echter Seiten).

Bitte selbst im Terminal ausführen (dauert je ein paar Sekunden):

```bash
cd ~/free-twin && npm run build
```

```bash
node dist/cli.js https://runwayml.com/
```

```bash
node dist/cli.js https://elevenlabs.io/
```

```bash
node dist/cli.js https://www.remove.bg/
```

Erwartung: Runway sollte Text-/Bild-zu-Video zeigen, ElevenLabs Stimme klonen + TTS (evtl. Transkription,
Lip-Sync/Dubbing), remove.bg Hintergrund entfernen. Wenn eine Seite per robots.txt sperrt oder fast nur
JavaScript liefert, sagt die CLI das bzw. findet wenig. Dann `--file` mit selbst kopiertem Text nehmen.
Die Ausgaben gehören hier rein, bevor das Repo öffentlich geht.

Außerdem offen: das `repoUrl` von Qwen-Image (`github.com/QwenLM/Qwen-Image`) hat der Agent aus dem
Gedächtnis eingetragen, nicht gelesen. Kurz im Browser prüfen.

## Was als Nächstes

1. Die 3 Befehle oben laufen lassen, Ausgaben hier eintragen, Signale nachschärfen, wo etwas fehlt.
2. Optional: lokale LLM-Stufe über Ollama anschließen (Schnittstelle `LlmClient` ist da), bleibt Opt-in.
3. Mehr Fähigkeiten: Avatar/Face-Animation, 3D, Video-Upscaling.
4. Web-Seite: Link-Feld, das sagt "nimm die CLI", plus Teilen-Link pro Ergebnis.

## Veröffentlichen (nur wenn du willst, machst du selbst)

Repo ist lokal, 3+ Commits, nichts gepusht. Wenn du es öffentlich willst:

```bash
cd ~/free-twin && gh repo create free-twin --public --source . --push
```

Danach auf GitHub: Settings → Pages → Source: **GitHub Actions**. Der Workflow testet und stellt `web/` online.
