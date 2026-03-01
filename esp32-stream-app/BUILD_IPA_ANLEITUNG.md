# IPA Build Anleitung (iOS App)

## Voraussetzungen

1. **Mac Computer** mit macOS
2. **Xcode** (kostenlos im App Store)
3. **Apple Developer Account** ($99/Jahr) - https://developer.apple.com
4. **Node.js 18+** - https://nodejs.org

## Schritt 1: Expo & EAS CLI installieren

```bash
npm install -g expo-cli eas-cli
```

## Schritt 2: Projekt vorbereiten

```bash
cd esp32-stream-app
npm install
```

## Schritt 3: Bei Expo einloggen

```bash
npx eas login
# (Erstelle einen kostenlosen Account auf expo.dev falls nötig)
```

## Schritt 4: Bei Apple einloggen

```bash
npx eas credentials
# Wähle iOS → Log in to Apple Developer Portal
# Gib deine Apple ID und Passwort ein
```

## Schritt 5: EAS Build konfigurieren

```bash
npx eas build:configure
```

Dies erstellt eine `eas.json` Datei.

## Schritt 6: IPA bauen

### Option A: Cloud Build (empfohlen)
```bash
npx eas build --platform ios --profile production
```
- Baut in der Expo Cloud
- Dauert ca. 15-30 Minuten
- IPA wird zum Download bereitgestellt

### Option B: Lokaler Build
```bash
npx eas build --platform ios --local
```
- Baut auf deinem Mac
- Benötigt Xcode installiert

## Schritt 7: IPA herunterladen

Nach dem Build erhältst du einen Link zur IPA-Datei.

## Alternative: Xcode Direct Build

1. Expo Projekt exportieren:
```bash
npx expo prebuild --platform ios
```

2. Xcode öffnen:
```bash
open ios/ESP32StreamApp.xcworkspace
```

3. In Xcode:
   - Signing & Capabilities → Team auswählen
   - Product → Archive
   - Distribute App → Ad Hoc / App Store

## App auf iPhone installieren

### TestFlight (empfohlen)
1. IPA zu App Store Connect hochladen
2. TestFlight App auf iPhone installieren
3. App über TestFlight installieren

### Ad Hoc (ohne App Store)
1. iPhone UDID zu Provisioning Profile hinzufügen
2. IPA mit Apple Configurator oder Xcode installieren

## Fehlerbehebung

### "No team found"
→ Apple Developer Program beitreten

### "Code signing error"
→ In Xcode: Signing & Capabilities → Automatic signing aktivieren

### "Bundle ID already in use"
→ In `app.json` einen anderen `bundleIdentifier` wählen
