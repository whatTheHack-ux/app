// WebSocket Stream Service für ESP32-S3

export interface StreamFrame {
  type: string;
  data: string;
  frame_number: number;
  fps: number;
}

export interface StreamStats {
  fps: number;
  frame_number: number;
  is_receiving: boolean;
  connected_clients: number;
}

type FrameCallback = (frame: StreamFrame) => void;
type ConnectionCallback = (connected: boolean) => void;

class StreamService {
  private ws: WebSocket | null = null;
  private serverUrl: string = '';
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 10;
  private reconnectDelay: number = 3000;
  private frameCallback: FrameCallback | null = null;
  private connectionCallback: ConnectionCallback | null = null;
  private isConnecting: boolean = false;

  setServerUrl(url: string) {
    this.serverUrl = url;
  }

  onFrame(callback: FrameCallback) {
    this.frameCallback = callback;
  }

  onConnectionChange(callback: ConnectionCallback) {
    this.connectionCallback = callback;
  }

  connect() {
    if (this.isConnecting || !this.serverUrl) return;
    
    this.isConnecting = true;
    const wsUrl = this.serverUrl
      .replace('https://', 'wss://')
      .replace('http://', 'ws://');

    try {
      this.ws = new WebSocket(`${wsUrl}/api/ws/stream`);

      this.ws.onopen = () => {
        console.log('WebSocket verbunden');
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.connectionCallback?.(true);
      };

      this.ws.onmessage = (event) => {
        try {
          const data: StreamFrame = JSON.parse(event.data);
          if (data.type === 'frame') {
            this.frameCallback?.(data);
          }
        } catch (e) {
          console.error('Parse error:', e);
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket getrennt');
        this.isConnecting = false;
        this.connectionCallback?.(false);
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket Fehler:', error);
        this.isConnecting = false;
      };
    } catch (error) {
      console.error('Verbindungsfehler:', error);
      this.isConnecting = false;
      this.attemptReconnect();
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Reconnect Versuch ${this.reconnectAttempts}...`);
      setTimeout(() => this.connect(), this.reconnectDelay);
    }
  }

  disconnect() {
    this.reconnectAttempts = this.maxReconnectAttempts; // Stop reconnecting
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  sendCommand(type: string, value?: number) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, value }));
    }
  }

  toggleLED() {
    this.sendCommand('led_toggle');
  }

  async getStats(): Promise<StreamStats | null> {
    if (!this.serverUrl) return null;
    try {
      const response = await fetch(`${this.serverUrl}/api/stream/stats`);
      return await response.json();
    } catch (error) {
      console.error('Stats Fehler:', error);
      return null;
    }
  }

  async toggleLEDHttp(): Promise<boolean> {
    if (!this.serverUrl) return false;
    try {
      const response = await fetch(`${this.serverUrl}/api/esp32/led`, {
        method: 'POST',
      });
      const data = await response.json();
      return data.success;
    } catch (error) {
      console.error('LED Toggle Fehler:', error);
      return false;
    }
  }
}

export default new StreamService();
