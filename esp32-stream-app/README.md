# ESP32-S3 Stream App (React Native)

Eine Cross-Platform Mobile App für Live-Video-Streaming von ESP32-S3 Kameramodulen.

## Features

- 📱 **iOS & Android** - Eine Codebase für beide Plattformen
- 📺 **Live Video Stream** - Echtzeit JPEG-Frame Anzeige
- 🎛️ **Steuerung** - LED Toggle, Helligkeitsregelung
- 📊 **HUD Overlay** - FPS, Frame-Nummer, Live-Indikator
- 🌙 **Dark Theme** - Augenfreundliches dunkles Design
- 🔄 **Auto-Reconnect** - Automatische Wiederverbindung

## Architektur

```
App <--WebSocket--> Backend Server <--UDP--> ESP32-S3
```

Die App verbindet sich über WebSocket mit dem Backend-Server. Der Server empfängt UDP-Pakete vom ESP32-S3 und streamt die Frames zur App.

## Installation

### Voraussetzungen

- Node.js 18+
- Expo CLI: `npm install -g expo-cli`
- iOS: Mac mit Xcode
- Android: Android Studio

### Setup

```bash
# In das App-Verzeichnis wechseln
cd esp32-stream-app

# Dependencies installieren
npm install

# App starten
npx expo start
```

### App auf Gerät ausführen

1. **Expo Go App** installieren (iOS/Android)
2. QR-Code scannen aus dem Terminal
3. Oder: `npx expo run:ios` / `npx expo run:android`

## Konfiguration

### Server URL ändern

1. App öffnen → Einstellungen (⚙️)
2. Backend Server URL eingeben
3. "Verbindung testen" klicken
4. "Speichern & Verbinden"

### Standard Server

Die App verbindet sich standardmäßig mit:
```
https://ipa-tool.emergent.host
```

## ESP32-S3 Protokoll

| Parameter | Wert |
|-----------|------|
| UDP Empfangs-Port | 1234 |
| UDP Befehls-Port | 1235 |
| Magic Bytes | 0xAA 0x55 0xAA 0x55 |
| Frame Format | JPEG |

### Frame-Struktur

```
Header Paket (12 Bytes):
[Magic: 4 Bytes] [Frame Nr: 4 Bytes] [Frame Größe: 4 Bytes]

Data Pakete:
[JPEG Daten...]
```

## Build für Produktion

### iOS (IPA erstellen)

```bash
# EAS Build konfigurieren
npx eas build:configure

# iOS Build starten
npx eas build --platform ios
```

### Android (APK/AAB erstellen)

```bash
# APK für Testing
npx eas build --platform android --profile preview

# AAB für Play Store
npx eas build --platform android --profile production
```

## Projektstruktur

```
esp32-stream-app/
├── App.tsx                 # App Entry Point
├── app.json               # Expo Konfiguration
├── package.json           # Dependencies
├── src/
│   ├── screens/
│   │   ├── StreamScreen.tsx    # Hauptbildschirm
│   │   └── SettingsScreen.tsx  # Einstellungen
│   └── services/
│       ├── StreamService.ts    # WebSocket Service
│       └── StorageService.ts   # Lokaler Speicher
└── assets/                # Icons & Splash
```

## Troubleshooting

### "Warte auf Signal..."
- ESP32-S3 sendet keine Daten
- Server URL prüfen in Einstellungen
- Netzwerkverbindung prüfen

### Verbindung fehlgeschlagen
- Server online? Test: `curl https://your-server/api/stream/stats`
- Firewall/VPN deaktivieren
- Andere Server-URL versuchen

### Langsame Framerate
- WiFi-Signalstärke prüfen
- ESP32 Kamera-Auflösung reduzieren
- Näher zum Access Point
