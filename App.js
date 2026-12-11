import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Feed from './src/components/Feed';
import TopBar from './src/components/TopBar';
import SearchSheet from './src/components/SearchSheet';
import SettingsScreen from './src/components/SettingsScreen';
import { loadApiKey, loadMuted, saveApiKey, saveMuted } from './src/storage/settings';
import { colors } from './src/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [muted, setMuted] = useState(false);
  const [mode, setMode] = useState('video');
  const [mounted, setMounted] = useState({ video: true, image: false });
  const [query, setQuery] = useState({ video: '', image: '' });
  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    (async () => {
      const [k, m] = await Promise.all([loadApiKey(), loadMuted()]);
      setApiKey(k);
      setMuted(m);
      setReady(true);
      if (!k) setShowSettings(true);
    })();
  }, []);

  const changeMode = (m) => {
    setMode(m);
    setMounted((prev) => ({ ...prev, [m]: true }));
  };

  const toggleMute = useCallback(() => {
    setMuted((v) => { saveMuted(!v); return !v; });
  }, []);

  const handleSaveKey = async (k) => setApiKey(await saveApiKey(k));
  const openSettings = useCallback(() => setShowSettings(true), []);

  if (!ready) return <View style={styles.root}><StatusBar style="light" /></View>;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {['video', 'image'].map((m) => mounted[m] ? (
        <View key={m} style={[StyleSheet.absoluteFill, mode !== m && styles.hidden]} pointerEvents={mode === m ? 'auto' : 'none'}>
          <Feed
            mode={m}
            apiKey={apiKey}
            query={query[m]}
            visible={mode === m && !showSettings}
            muted={muted}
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
      />

      <SearchSheet
        visible={showSearch}
        initial={query[mode]}
        onClose={() => setShowSearch(false)}
        onSubmit={(q) => setQuery((prev) => ({ ...prev, [mode]: q }))}
      />

      <SettingsScreen
        visible={showSettings}
        apiKey={apiKey}
        onSave={handleSaveKey}
        onClose={() => setShowSettings(false)}
        topInset={insets.top}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hidden: { opacity: 0 },
});
