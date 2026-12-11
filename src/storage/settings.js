import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'swipefeed.settings';

export const DEFAULT_SETTINGS = {
  muted: false,
  savedOnly: false,       // show only saved items, even when online
  wifiOnly: true,         // only download the offline batch on Wi-Fi
  autoRefresh: true,      // get a fresh offline batch when the app opens on Wi-Fi
  saveVideos: 15,
  saveImages: 50,
  lastSavedAt: 0,
};

export async function loadSettings() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(s) {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
