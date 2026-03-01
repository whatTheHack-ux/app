import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Image,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Brightness from 'expo-brightness';
import StreamService, { StreamFrame } from '../services/StreamService';
import StorageService from '../services/StorageService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function StreamScreen({ navigation }: any) {
  const [isConnected, setIsConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [frameData, setFrameData] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [frameNumber, setFrameNumber] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [serverUrl, setServerUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Initialize connection
  useEffect(() => {
    const init = async () => {
      const url = await StorageService.getServerUrl();
      setServerUrl(url);
      StreamService.setServerUrl(url);

      StreamService.onFrame((frame: StreamFrame) => {
        setFrameData(frame.data);
        setFps(frame.fps);
        setFrameNumber(frame.frame_number);
        setIsStreaming(true);
      });

      StreamService.onConnectionChange((connected) => {
        setIsConnected(connected);
        if (!connected) setIsStreaming(false);
      });

      StreamService.connect();
      setIsLoading(false);
    };

    init();

    return () => {
      StreamService.disconnect();
    };
  }, []);

  // Handle fullscreen
  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    } else {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    setIsFullscreen(!isFullscreen);
  }, [isFullscreen]);

  // Handle brightness
  const handleBrightnessChange = useCallback(async (value: number) => {
    setBrightness(value);
    try {
      await Brightness.setBrightnessAsync(value);
    } catch (e) {
      console.log('Brightness nicht verfügbar');
    }
  }, []);

  // LED Toggle
  const handleLEDToggle = useCallback(() => {
    StreamService.toggleLED();
  }, []);

  // Navigate to settings
  const openSettings = useCallback(() => {
    navigation.navigate('Settings');
  }, [navigation]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#22d3ee" />
        <Text style={styles.loadingText}>Verbinde...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      {!isFullscreen && (
        <View style={styles.header}>
          <View style={styles.connectionStatus}>
            <Ionicons
              name={isConnected ? 'wifi' : 'wifi-outline'}
              size={18}
              color={isConnected ? '#10b981' : '#6b7280'}
            />
            <Text style={[styles.statusText, isConnected && styles.statusConnected]}>
              {isConnected ? 'Verbunden' : 'Getrennt'}
            </Text>
          </View>
          <TouchableOpacity onPress={openSettings} style={styles.iconButton}>
            <Ionicons name="settings-outline" size={24} color="#a0a0a8" />
          </TouchableOpacity>
        </View>
      )}

      {/* Video Container */}
      <View style={[styles.videoContainer, isFullscreen && styles.videoFullscreen]}>
        {frameData ? (
          <Image
            source={{ uri: `data:image/jpeg;base64,${frameData}` }}
            style={[styles.videoFrame, { opacity: brightness }]}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.noSignal}>
            <Ionicons name="camera-outline" size={64} color="#3f3f46" />
            <Text style={styles.noSignalText}>Warte auf Signal...</Text>
            <Text style={styles.noSignalHint}>
              ESP32-S3 muss Daten an den Server senden
            </Text>
          </View>
        )}

        {/* HUD Overlay */}
        <View style={styles.hudOverlay}>
          <View style={styles.hudItem}>
            <Ionicons name="pulse" size={14} color="#10b981" />
            <Text style={styles.hudText}>FPS: {fps.toFixed(1)}</Text>
          </View>
          <View style={styles.hudItem}>
            <Text style={styles.hudText}>Frame: #{frameNumber}</Text>
          </View>
          {isStreaming && (
            <View style={[styles.hudItem, styles.hudLive]}>
              <View style={styles.liveDot} />
              <Text style={styles.hudTextLive}>LIVE</Text>
            </View>
          )}
        </View>

        {/* Fullscreen Button (always visible) */}
        <TouchableOpacity
          style={styles.fullscreenButton}
          onPress={toggleFullscreen}
        >
          <Ionicons
            name={isFullscreen ? 'contract' : 'expand'}
            size={24}
            color="#fff"
          />
        </TouchableOpacity>
      </View>

      {/* Controls */}
      {!isFullscreen && (
        <View style={styles.controlsSection}>
          {/* Control Buttons */}
          <View style={styles.controlCard}>
            <Text style={styles.cardTitle}>STEUERUNG</Text>
            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.controlButton} onPress={handleLEDToggle}>
                <Ionicons name="bulb-outline" size={22} color="#fbbf24" />
                <Text style={styles.buttonText}>LED Toggle</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.controlButton} onPress={toggleFullscreen}>
                <Ionicons name="expand-outline" size={22} color="#22d3ee" />
                <Text style={styles.buttonText}>Vollbild</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Brightness Slider */}
          <View style={styles.controlCard}>
            <Text style={styles.cardTitle}>HELLIGKEIT</Text>
            <View style={styles.sliderRow}>
              <Ionicons name="sunny-outline" size={20} color="#6b7280" />
              <View style={styles.sliderTrack}>
                <View style={[styles.sliderFill, { width: `${brightness * 100}%` }]} />
                <View style={styles.sliderButtons}>
                  {[0.2, 0.4, 0.6, 0.8, 1.0].map((val) => (
                    <TouchableOpacity
                      key={val}
                      onPress={() => handleBrightnessChange(val)}
                      style={[
                        styles.sliderButton,
                        brightness === val && styles.sliderButtonActive,
                      ]}
                    >
                      <Text style={styles.sliderButtonText}>{Math.round(val * 100)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <Text style={styles.brightnessValue}>{Math.round(brightness * 100)}%</Text>
            </View>
          </View>

          {/* Status */}
          <View style={styles.controlCard}>
            <Text style={styles.cardTitle}>STATUS</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Server</Text>
                <Text style={[styles.statValue, isConnected && styles.statActive]}>
                  {isConnected ? 'Online' : 'Offline'}
                </Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Stream</Text>
                <Text style={[styles.statValue, isStreaming && styles.statActive]}>
                  {isStreaming ? 'Aktiv' : 'Inaktiv'}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0b',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0a0a0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#a0a0a8',
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161618',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  statusText: {
    color: '#6b7280',
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
  },
  statusConnected: {
    color: '#10b981',
  },
  iconButton: {
    padding: 8,
  },
  videoContainer: {
    aspectRatio: 16 / 10,
    backgroundColor: '#111113',
    borderRadius: 12,
    marginHorizontal: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  videoFullscreen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 0,
    marginHorizontal: 0,
    zIndex: 100,
  },
  videoFrame: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  noSignal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noSignalText: {
    color: '#a0a0a8',
    fontSize: 18,
    marginTop: 16,
  },
  noSignalHint: {
    color: '#6b7280',
    fontSize: 14,
    marginTop: 8,
  },
  hudOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  hudItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 6,
  },
  hudText: {
    color: '#10b981',
    fontSize: 12,
    fontFamily: 'monospace',
    marginLeft: 6,
  },
  hudLive: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  hudTextLive: {
    color: '#ef4444',
    fontWeight: '600',
    marginLeft: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  fullscreenButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 10,
    borderRadius: 8,
  },
  controlsSection: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  controlCard: {
    backgroundColor: '#161618',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  cardTitle: {
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a1d',
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a2a2e',
    gap: 8,
  },
  buttonText: {
    color: '#f0f0f2',
    fontSize: 14,
    fontWeight: '500',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sliderTrack: {
    flex: 1,
    height: 36,
    backgroundColor: '#1a1a1d',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(34, 211, 238, 0.2)',
  },
  sliderButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    height: '100%',
  },
  sliderButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  sliderButtonActive: {
    backgroundColor: 'rgba(34, 211, 238, 0.3)',
    borderRadius: 4,
  },
  sliderButtonText: {
    color: '#a0a0a8',
    fontSize: 12,
  },
  brightnessValue: {
    color: '#a0a0a8',
    fontSize: 14,
    fontFamily: 'monospace',
    width: 45,
    textAlign: 'right',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2e',
  },
  statLabel: {
    color: '#a0a0a8',
    fontSize: 14,
  },
  statValue: {
    color: '#f0f0f2',
    fontSize: 14,
    fontFamily: 'monospace',
  },
  statActive: {
    color: '#10b981',
  },
});
