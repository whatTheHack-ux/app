import { useState, useEffect, useRef, useCallback } from "react";
import "@/App.css";
import { Camera, Wifi, WifiOff, Lightbulb, Maximize2, Minimize2, Settings, Activity } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const WS_URL = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://');

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [frameData, setFrameData] = useState(null);
  const [fps, setFps] = useState(0);
  const [frameNumber, setFrameNumber] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [stats, setStats] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  
  const wsRef = useRef(null);
  const containerRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    setConnectionStatus('connecting');
    const ws = new WebSocket(`${WS_URL}/api/ws/stream`);
    
    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      setConnectionStatus('connected');
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'frame') {
          setFrameData(data.data);
          setFps(data.fps);
          setFrameNumber(data.frame_number);
          setIsStreaming(true);
        }
      } catch (e) {
        console.error('Parse error:', e);
      }
    };
    
    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
      setConnectionStatus('disconnected');
      setIsStreaming(false);
      
      // Auto-reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connectWebSocket();
      }, 3000);
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setConnectionStatus('error');
    };
    
    wsRef.current = ws;
  }, []);

  useEffect(() => {
    connectWebSocket();
    
    // Fetch initial stats
    fetchStats();
    const statsInterval = setInterval(fetchStats, 5000);
    
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      clearInterval(statsInterval);
    };
  }, [connectWebSocket]);

  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stream/stats`);
      const data = await response.json();
      setStats(data);
    } catch (e) {
      console.error('Stats fetch error:', e);
    }
  };

  const toggleLED = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'led_toggle' }));
    }
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setIsFullscreen(!isFullscreen);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return 'text-emerald-400';
      case 'connecting': return 'text-amber-400';
      case 'error': return 'text-red-400';
      default: return 'text-zinc-500';
    }
  };

  return (
    <div className="app-container" ref={containerRef}>
      {/* Background Grid */}
      <div className="bg-grid" />
      
      {/* Header */}
      <header className="header">
        <div className="header-left">
          <div className="logo">
            <Camera className="logo-icon" />
            <span className="logo-text">ESP32-S3 Stream</span>
          </div>
          <div className={`connection-status ${getStatusColor()}`}>
            {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span className="status-text">
              {connectionStatus === 'connected' ? 'Verbunden' : 
               connectionStatus === 'connecting' ? 'Verbinde...' : 'Getrennt'}
            </span>
          </div>
        </div>
        
        <div className="header-right">
          <button 
            className="icon-btn"
            onClick={() => setShowSettings(!showSettings)}
            data-testid="settings-btn"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Video Container */}
        <div className="video-section">
          <div className="video-container" style={{ filter: `brightness(${brightness})` }}>
            {frameData ? (
              <img 
                src={`data:image/jpeg;base64,${frameData}`}
                alt="ESP32-S3 Stream"
                className="video-frame"
                data-testid="video-frame"
              />
            ) : (
              <div className="no-signal" data-testid="no-signal">
                <Camera size={64} className="no-signal-icon" />
                <p>Warte auf Signal...</p>
                <span className="hint">Stelle sicher, dass ESP32-S3 Daten sendet</span>
              </div>
            )}
            
            {/* HUD Overlay */}
            <div className="hud-overlay" data-testid="hud-overlay">
              <div className="hud-item">
                <Activity size={14} />
                <span>FPS: {fps.toFixed(1)}</span>
              </div>
              <div className="hud-item">
                <span>Frame: #{frameNumber}</span>
              </div>
              {stats?.is_receiving && (
                <div className="hud-item live">
                  <span className="live-dot" />
                  LIVE
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="controls-section">
          <div className="control-card">
            <h3>Steuerung</h3>
            <div className="control-buttons">
              <button 
                className="control-btn led-btn"
                onClick={toggleLED}
                data-testid="led-toggle-btn"
              >
                <Lightbulb size={20} />
                <span>LED Toggle</span>
              </button>
              
              <button 
                className="control-btn fullscreen-btn"
                onClick={toggleFullscreen}
                data-testid="fullscreen-btn"
              >
                {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                <span>{isFullscreen ? 'Beenden' : 'Vollbild'}</span>
              </button>
            </div>
          </div>

          <div className="control-card">
            <h3>Helligkeit</h3>
            <div className="slider-container">
              <input
                type="range"
                min="0.2"
                max="1.5"
                step="0.1"
                value={brightness}
                onChange={(e) => setBrightness(parseFloat(e.target.value))}
                className="brightness-slider"
                data-testid="brightness-slider"
              />
              <span className="slider-value">{Math.round(brightness * 100)}%</span>
            </div>
          </div>

          <div className="control-card stats-card">
            <h3>Status</h3>
            <div className="stats-grid">
              <div className="stat-item">
                <span className="stat-label">UDP Empfang</span>
                <span className={`stat-value ${stats?.is_receiving ? 'active' : ''}`}>
                  {stats?.is_receiving ? 'Aktiv' : 'Inaktiv'}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Clients</span>
                <span className="stat-value">{stats?.connected_clients || 0}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Server FPS</span>
                <span className="stat-value">{stats?.fps?.toFixed(1) || '0.0'}</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} data-testid="settings-modal">
            <h2>Einstellungen</h2>
            <div className="setting-item">
              <label>ESP32 IP-Adresse</label>
              <input type="text" defaultValue="192.168.4.1" disabled />
              <span className="hint">Konfiguriert im Backend</span>
            </div>
            <div className="setting-item">
              <label>UDP Empfangs-Port</label>
              <input type="number" defaultValue="1234" disabled />
            </div>
            <div className="setting-item">
              <label>UDP Befehls-Port</label>
              <input type="number" defaultValue="1235" disabled />
            </div>
            <button className="close-btn" onClick={() => setShowSettings(false)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
