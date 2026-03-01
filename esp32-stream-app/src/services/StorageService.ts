import { Platform } from 'react-native';

// Simple AsyncStorage-like service using local state
// In production, use @react-native-async-storage/async-storage

const storage: Map<string, string> = new Map();

const StorageService = {
  async getItem(key: string): Promise<string | null> {
    return storage.get(key) || null;
  },

  async setItem(key: string, value: string): Promise<void> {
    storage.set(key, value);
  },

  async removeItem(key: string): Promise<void> {
    storage.delete(key);
  },

  // Server URL helpers
  async getServerUrl(): Promise<string> {
    const url = await this.getItem('serverUrl');
    // Default to your deployed backend
    return url || 'https://ipa-tool.emergent.host';
  },

  async setServerUrl(url: string): Promise<void> {
    await this.setItem('serverUrl', url);
  },
};

export default StorageService;
