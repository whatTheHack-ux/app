import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import StorageService from '../services/StorageService';
import StreamService from '../services/StreamService';

export default function SettingsScreen({ navigation }: any) {
  const [serverUrl, setServerUrl] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const url = await StorageService.getServerUrl();
    setServerUrl(url);
  };

  const saveSettings = async () => {
    if (!serverUrl.trim()) {
      Alert.alert('Fehler', 'Bitte gib eine Server-URL ein');
      return;
    }

    // Add https:// if not present
    let url = serverUrl.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    await StorageService.setServerUrl(url);
    StreamService.setServerUrl(url);
    StreamService.disconnect();
    StreamService.connect();

    Alert.alert('Gespeichert', 'Server-URL wurde aktualisiert');
    navigation.goBack();
  };

  const testConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus('idle');

    try {
      let url = serverUrl.trim();
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }

      const response = await fetch(`${url}/api/stream/stats`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.ok) {
        setConnectionStatus('success');
        Alert.alert('Erfolg', 'Verbindung zum Server erfolgreich!');
      } else {
        setConnectionStatus('error');
        Alert.alert('Fehler', `Server antwortet mit Status: ${response.status}`);
      }
    } catch (error) {
      setConnectionStatus('error');
      Alert.alert('Fehler', 'Konnte keine Verbindung zum Server herstellen');
    } finally {
      setIsTestingConnection(false);
    }
  };

  const resetToDefault = () => {
    Alert.alert(
      'Zurücksetzen',
      'Möchtest du die Server-URL auf den Standardwert zurücksetzen?',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Zurücksetzen',
          onPress: async () => {
            const defaultUrl = 'https://ipa-tool.emergent.host';
            setServerUrl(defaultUrl);
            await StorageService.setServerUrl(defaultUrl);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView}>
        {/* Server Configuration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SERVER-KONFIGURATION</Text>
          
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Backend Server URL</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={serverUrl}
                onChangeText={setServerUrl}
                placeholder="https://dein-server.com"
                placeholderTextColor="#6b7280"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              {connectionStatus === 'success' && (
                <Ionicons name="checkmark-circle" size={24} color="#10b981" style={styles.statusIcon} />
              )}
              {connectionStatus === 'error' && (
                <Ionicons name="close-circle" size={24} color="#ef4444" style={styles.statusIcon} />
              )}
            </View>
            <Text style={styles.hint}>
              Die URL deines ESP32-S3 Stream Servers
            </Text>
          </View>

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.button, styles.testButton]}
              onPress={testConnection}
              disabled={isTestingConnection}
            >
              <Ionicons name="pulse-outline" size={20} color="#22d3ee" />
              <Text style={styles.testButtonText}>
                {isTestingConnection ? 'Teste...' : 'Verbindung testen'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.resetButton]}
              onPress={resetToDefault}
            >
              <Ionicons name="refresh-outline" size={20} color="#a0a0a8" />
              <Text style={styles.resetButtonText}>Zurücksetzen</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ESP32 Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ESP32-S3 PROTOKOLL</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>UDP Empfangs-Port</Text>
              <Text style={styles.infoValue}>1234</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>UDP Befehls-Port</Text>
              <Text style={styles.infoValue}>1235</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Magic Bytes (Header)</Text>
              <Text style={styles.infoValue}>0xAA 0x55 0xAA 0x55</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Frame Format</Text>
              <Text style={styles.infoValue}>JPEG</Text>
            </View>
          </View>

          <Text style={styles.protocolHint}>
            Das ESP32-S3 muss UDP-Pakete an den Server senden.{'\n'}
            Der Server streamt dann per WebSocket zur App.
          </Text>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ÜBER</Text>
          
          <View style={styles.aboutCard}>
            <Ionicons name="videocam-outline" size={32} color="#22d3ee" />
            <Text style={styles.aboutTitle}>ESP32-S3 Stream App</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
            <Text style={styles.aboutDescription}>
              Live-Video-Streaming von ESP32-S3 Kameramodulen über UDP/WebSocket.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Save Button */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.saveButton} onPress={saveSettings}>
          <Text style={styles.saveButtonText}>Speichern & Verbinden</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0b',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 12,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    color: '#a0a0a8',
    fontSize: 14,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#161618',
    borderWidth: 1,
    borderColor: '#2a2a2e',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#f0f0f2',
    fontSize: 15,
    fontFamily: 'monospace',
  },
  statusIcon: {
    marginLeft: 12,
  },
  hint: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 8,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  testButton: {
    backgroundColor: 'rgba(34, 211, 238, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.3)',
  },
  testButtonText: {
    color: '#22d3ee',
    fontSize: 14,
    fontWeight: '500',
  },
  resetButton: {
    backgroundColor: '#161618',
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  resetButtonText: {
    color: '#a0a0a8',
    fontSize: 14,
    fontWeight: '500',
  },
  infoCard: {
    backgroundColor: '#161618',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2e',
  },
  infoLabel: {
    color: '#a0a0a8',
    fontSize: 14,
  },
  infoValue: {
    color: '#f0f0f2',
    fontSize: 14,
    fontFamily: 'monospace',
  },
  protocolHint: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 12,
    lineHeight: 18,
  },
  aboutCard: {
    backgroundColor: '#161618',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2a2a2e',
    alignItems: 'center',
  },
  aboutTitle: {
    color: '#f0f0f2',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
  },
  aboutVersion: {
    color: '#6b7280',
    fontSize: 14,
    marginTop: 4,
  },
  aboutDescription: {
    color: '#a0a0a8',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 20,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#2a2a2e',
  },
  saveButton: {
    backgroundColor: '#22d3ee',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#0a0a0b',
    fontSize: 16,
    fontWeight: '600',
  },
});
