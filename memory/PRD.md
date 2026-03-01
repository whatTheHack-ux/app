# ESP32-S3 Live Stream Web-Anwendung - PRD

## Ursprüngliche Anforderung
Web-Anwendung zur Live-Video-Übertragung von einem ESP32-S3 Kameramodul über UDP, basierend auf einem existierenden iOS-App Protokoll.

## Architektur

### Backend (FastAPI)
- **UDP Receiver Thread**: Empfängt Video-Frames auf Port 1234
- **Protokoll**: Magic Bytes `0xAA 0x55 0xAA 0x55` als Frame-Header
- **WebSocket Server**: Streamt Frames an Browser-Clients
- **REST API**: Status, Konfiguration, LED-Steuerung

### Frontend (React)
- **Live Video Display**: Base64-kodierte JPEG-Frames
- **HUD Overlay**: FPS, Frame-Nummer, Live-Indikator
- **Steuerung**: LED Toggle, Vollbild, Helligkeit
- **Status-Anzeige**: Verbindungsstatus, UDP-Empfang

## Was implementiert wurde (01.03.2026)
- ✅ UDP-Empfänger mit ESP32-S3 Protokoll
- ✅ WebSocket Live-Streaming zum Browser
- ✅ Responsive UI mit deutschem Interface
- ✅ LED Toggle-Befehl (Port 1235)
- ✅ Vollbild-Modus
- ✅ Helligkeitsregler
- ✅ Einstellungen-Dialog
- ✅ Echtzeit FPS-Anzeige

## Konfiguration
- ESP32 IP: 192.168.4.1 (Standard Access Point)
- UDP Empfangs-Port: 1234
- UDP Befehls-Port: 1235

## Backlog (P1/P2)
- P1: Stream-Aufnahme/Speicherung
- P1: Mehrere Kameras unterstützen
- P2: Kamera-Einstellungen (Auflösung, Qualität)
- P2: Netzwerk-Konfiguration über UI
- P2: Statistik-Verlauf/Graphen

## React Native Mobile App (01.03.2026)
- ✅ Cross-Platform App (iOS + Android)
- ✅ WebSocket-basiertes Streaming
- ✅ StreamScreen mit Live-Video, HUD, Steuerung
- ✅ SettingsScreen für Server-Konfiguration
- ✅ Expo-basiert für einfaches Building
- Pfad: `/app/esp32-stream-app/`

## Nächste Schritte
1. App lokal mit `npx expo start` testen
2. IPA/APK mit `npx eas build` erstellen
3. Optional: Stream-Recording hinzufügen
