import AsyncStorage from '@react-native-async-storage/async-storage';

// The Pexels API key lives only on this phone. It is never in the code or the repo.
const KEY_API = 'pexels.apiKey';
const KEY_MUTED = 'feed.muted';

export async function loadApiKey() {
  return (await AsyncStorage.getItem(KEY_API)) || '';
}

export async function saveApiKey(value) {
  const v = (value || '').trim();
  if (v) await AsyncStorage.setItem(KEY_API, v);
  else await AsyncStorage.removeItem(KEY_API);
  return v;
}

export async function loadMuted() {
  return (await AsyncStorage.getItem(KEY_MUTED)) === '1';
}

export async function saveMuted(muted) {
  await AsyncStorage.setItem(KEY_MUTED, muted ? '1' : '0');
}
