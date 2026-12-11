import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import Feed from './src/components/Feed';
import TopBar from './src/components/TopBar';
import SearchSheet from './src/components/SearchSheet';
import SettingsScreen from './src/components/SettingsScreen';
import { loadSettings, saveSettings } from './src/storage/settings';
import { clearSaved, loadSaved, saveBatch, savedSizeMB } from './src/storage/offline';
import { colors } from './src/theme';

const EMPTY = [];
const AUTO_REFRESH_MS = 12 * 60 * 60 * 1000;

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const network = useNetworkState();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(null);
  const [savedItems, setSavedItems] = useState({ video: [], image: [] });
  const [sizeMB, setSizeMB] = useState(0);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [saveMsg, setSaveMsg] = useState('');
  const [mode, setMode] = useState('video');
  const [mounted, setMounted] = useState({ video: true, image: false });
  const [query, setQuery] = useState({ video: '', image: '' });
  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const autoTried = useRef(false);

  useEffect(() => {
    (async () => {
      const [s, saved] = await Promise.all([loadSettings(), loadSaved()]);
      setSettings(s);
      setSavedItems(saved);
      setSizeMB(savedSizeMB());
      setReady(true);
    })();
  }, []);

  const update = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const runSave = useCallback(async (s) => {
    if (saving) return;
    setSaving(true);
    setSaveMsg('');
    setProgress({ done: 0, total: 0 });
    try {
      const res = await saveBatch({ videos: s.saveVideos, images: s.saveImages, onProgress: setProgress });
      setSavedItems({ video: res.video, image: res.image });
      setSizeMB(savedSizeMB());
      update({ lastSavedAt: Date.now() });
      setSaveMsg(`Saved ${res.added} new items.`);
    } catch (e) {
      setSaveMsg(`Saving stopped: ${e.message || 'connection problem'}. What was saved is kept.`);
      setSavedItems(await loadSaved());
    } finally {
      setSaving(false);
    }
  }, [saving, update]);

  // Fresh offline batch when the app opens on Wi-Fi (at most every 12 hours).
  useEffect(() => {
    if (!ready || !settings || autoTried.current) return;
    if (network.type === undefined) return;
    autoTried.current = true;
    const empty = !savedItems.video.length && !savedItems.image.length;
    const due = empty || Date.now() - (settings.lastSavedAt || 0) > AUTO_REFRESH_MS;
    if (settings.autoRefresh && due && network.isConnected && network.type === 'WIFI') runSave(settings);
  }, [ready, settings, network, savedItems, runSave]);

  const noNetwork = network.isConnected === false || network.isInternetReachable === false;
  const useSaved = Boolean(settings && (settings.savedOnly || noNetwork));

  const changeMode = (m) => {
    setMode(m);
    setMounted((prev) => ({ ...prev, [m]: true }));
  };
  const toggleMute = useCallback(() => update({ muted: !settings.muted }), [settings, update]);
  const openSettings = useCallback(() => setShowSettings(true), []);

  if (!ready || !settings) return <View style={styles.root}><StatusBar style="light" /></View>;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {['video', 'image'].map((m) => mounted[m] ? (
        <View key={m} style={[StyleSheet.absoluteFill, mode !== m && styles.hidden]} pointerEvents={mode === m ? 'auto' : 'none'}>
          <Feed
            mode={m}
            saved={useSaved}
            savedItems={useSaved ? savedItems[m] : EMPTY}
            query={useSaved ? '' : query[m]}
            visible={mode === m && !showSettings}
            muted={settings.muted}
            onToggleMute={toggleMute}
            onOpenSettings={openSettings}
            bottomInset={insets.bottom}
          />
        </View>
      ) : null)}

      <TopBar
        topInset={insets.top}
        mode={mode}
        onMode={changeMode}
        query={query[mode]}
        onSearch={() => setShowSearch(true)}
        onClearSearch={() => setQuery((q) => ({ ...q, [mode]: '' }))}
        onSettings={openSettings}
        saved={useSaved}
        savedOnly={settings.savedOnly}
        noNetwork={noNetwork}
        onToggleSaved={() => update({ savedOnly: !settings.savedOnly })}
      />

      <SearchSheet
        visible={showSearch}
        initial={query[mode]}
        onClose={() => setShowSearch(false)}
        onSubmit={(q) => setQuery((prev) => ({ ...prev, [mode]: q }))}
      />

      <SettingsScreen
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        topInset={insets.top}
        settings={settings}
        onChange={update}
        savedCounts={{ video: savedItems.video.length, image: savedItems.image.length }}
        sizeMB={sizeMB}
        saving={saving}
        progress={progress}
        saveMsg={saveMsg}
        onSaveNow={() => runSave(settings)}
        onClear={async () => { setSavedItems(await clearSaved()); setSizeMB(0); setSaveMsg('Saved items deleted.'); }}
        network={network}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hidden: { opacity: 0 },
});
