import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

const VIDEO_COUNTS = [10, 15, 30];
const IMAGE_COUNTS = [25, 50, 100];

export default function SettingsScreen({
  visible, onClose, topInset, settings, onChange, savedCounts, sizeMB, saving, progress, saveMsg, onSaveNow, onClear, network,
}) {
  const onWifi = network && network.type === 'WIFI';
  const canSave = !saving && network && network.isConnected && (!settings.wifiOnly || onWifi);
  const when = settings.lastSavedAt ? new Date(settings.lastSavedAt).toLocaleString() : 'never';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: topInset + 8 }]}>
        <View style={styles.header}>
          <Text style={styles.h1}>Settings</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close settings">
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.section}>Offline</Text>
          <View style={styles.card}>
            <Text style={styles.big}>{savedCounts.video} videos · {savedCounts.image} images saved</Text>
            <Text style={styles.dim}>About {sizeMB} MB on this phone. Last saved: {when}</Text>

            <Pressable style={[styles.btn, !canSave && styles.btnOff]} onPress={canSave ? onSaveNow : undefined}>
              {saving ? <ActivityIndicator color={colors.text} /> : <Ionicons name="download" size={18} color={colors.text} />}
              <Text style={styles.btnText}>
                {saving ? `Saving ${progress.done} of ${progress.total || '…'}` : 'Save a batch now'}
              </Text>
            </Pressable>
            {saveMsg ? <Text style={styles.dim}>{saveMsg}</Text> : null}
            {!saving && !canSave ? (
              <Text style={styles.warn}>
                {!network || !network.isConnected ? 'No connection right now.' : 'Connect to Wi-Fi to save (Wi-Fi only is on).'}
              </Text>
            ) : null}

            <Text style={styles.label}>Videos to keep</Text>
            <Choices values={VIDEO_COUNTS} value={settings.saveVideos} onPick={(v) => onChange({ saveVideos: v })} />
            <Text style={styles.label}>Images to keep</Text>
            <Choices values={IMAGE_COUNTS} value={settings.saveImages} onPick={(v) => onChange({ saveImages: v })} />

            <Row label="Download on Wi-Fi only" value={settings.wifiOnly} onChange={(v) => onChange({ wifiOnly: v })} />
            <Row
              label="Get a fresh batch when I open the app on Wi-Fi (twice a day at most)"
              value={settings.autoRefresh}
              onChange={(v) => onChange({ autoRefresh: v })}
            />
            <Row label="Show saved only, even when online" value={settings.savedOnly} onChange={(v) => onChange({ savedOnly: v })} />

            <Pressable style={styles.btnGhost} onPress={onClear} disabled={saving}>
              <Text style={styles.btnGhostText}>Delete saved items</Text>
            </Pressable>
          </View>

          <Text style={styles.section}>About</Text>
          <View style={styles.card}>
            <Text style={styles.dim}>
              Videos and images come from Wikimedia Commons, a free media library. No account or key is needed.
              Each item shows its author and license; tap the credit to open its page.
            </Text>
            <Pressable style={styles.link} onPress={() => Linking.openURL('https://commons.wikimedia.org')}>
              <Ionicons name="open-outline" size={16} color={colors.accent} />
              <Text style={styles.linkText}>commons.wikimedia.org</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Choices({ values, value, onPick }) {
  return (
    <View style={styles.choices}>
      {values.map((v) => (
        <Pressable key={v} style={[styles.choice, v === value && styles.choiceOn]} onPress={() => onPick(v)}>
          <Text style={styles.choiceText}>{v}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Row({ label, value, onChange }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowText}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.border }} thumbColor={colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  h1: { color: colors.text, fontSize: 26, fontWeight: '800' },
  body: { padding: 20, paddingBottom: 48 },
  section: { color: colors.textDim, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 8 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8, marginBottom: 20 },
  big: { color: colors.text, fontSize: 17, fontWeight: '700' },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  warn: { color: colors.danger, fontSize: 13 },
  label: { color: colors.textDim, fontSize: 13, marginTop: 8 },
  btn: { flexDirection: 'row', gap: 8, marginTop: 8, backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  btnOff: { opacity: 0.45 },
  btnText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  btnGhost: { marginTop: 8, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  btnGhostText: { color: colors.textDim, fontSize: 15 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.surface2 },
  choiceOn: { backgroundColor: colors.accent2 },
  choiceText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  rowText: { color: colors.text, fontSize: 15, flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  linkText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
