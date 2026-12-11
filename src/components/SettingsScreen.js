import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { testApiKey } from '../api/pexels';
import { colors } from '../theme';

const PEXELS_API_PAGE = 'https://www.pexels.com/api/';
const PEXELS_HOME = 'https://www.pexels.com';

export default function SettingsScreen({ visible, apiKey, onSave, onClose, topInset }) {
  const [text, setText] = useState(apiKey || '');
  const [show, setShow] = useState(false);
  const [state, setState] = useState({ kind: 'idle', msg: '' });

  useEffect(() => {
    if (visible) { setText(apiKey || ''); setState({ kind: 'idle', msg: '' }); }
  }, [visible, apiKey]);

  const save = async () => {
    const key = text.trim();
    if (!key) { setState({ kind: 'err', msg: 'Paste your key first.' }); return; }
    setState({ kind: 'busy', msg: 'Checking the key with Pexels…' });
    try {
      await testApiKey(key);
      await onSave(key);
      setState({ kind: 'ok', msg: 'Key works. Saved on this phone.' });
      setTimeout(onClose, 600);
    } catch (e) {
      setState({ kind: 'err', msg: e.message || 'That key did not work.' });
    }
  };

  const clear = async () => {
    await onSave('');
    setText('');
    setState({ kind: 'idle', msg: 'Key removed from this phone.' });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={apiKey ? onClose : undefined}>
      <View style={[styles.root, { paddingTop: topInset + 8 }]}>
        <View style={styles.header}>
          <Text style={styles.h1}>Settings</Text>
          {apiKey ? (
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close settings">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Pexels API key</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Paste your key here"
              placeholderTextColor={colors.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!show}
            />
            <Pressable onPress={() => setShow((v) => !v)} hitSlop={8}>
              <Ionicons name={show ? 'eye-off' : 'eye'} size={20} color={colors.textDim} />
            </Pressable>
          </View>

          {state.msg ? (
            <View style={styles.status}>
              {state.kind === 'busy' ? <ActivityIndicator color={colors.text} /> : null}
              <Text style={[styles.statusText, state.kind === 'err' && { color: colors.danger }, state.kind === 'ok' && { color: colors.ok }]}>
                {state.msg}
              </Text>
            </View>
          ) : null}

          <Pressable style={styles.btn} onPress={save} disabled={state.kind === 'busy'}>
            <Text style={styles.btnText}>Save key</Text>
          </Pressable>
          {apiKey ? (
            <Pressable style={styles.btnGhost} onPress={clear}>
              <Text style={styles.btnGhostText}>Remove key</Text>
            </Pressable>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>How to get a free key</Text>
            <Text style={styles.cardText}>1. Open the Pexels API page and sign up for a free Pexels account.</Text>
            <Text style={styles.cardText}>2. Request your API key (it shows right away).</Text>
            <Text style={styles.cardText}>3. Copy it, come back here, paste it above and tap Save key.</Text>
            <Pressable style={styles.link} onPress={() => Linking.openURL(PEXELS_API_PAGE)}>
              <Ionicons name="open-outline" size={16} color={colors.accent} />
              <Text style={styles.linkText}>Open pexels.com/api</Text>
            </Pressable>
            <Text style={styles.note}>The key is stored only on this phone. Free keys allow about 200 requests an hour.</Text>
          </View>

          <Pressable style={styles.credit} onPress={() => Linking.openURL(PEXELS_HOME)}>
            <Text style={styles.creditText}>Photos and videos provided by Pexels</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  h1: { color: colors.text, fontSize: 26, fontWeight: '800' },
  body: { padding: 20, paddingBottom: 48 },
  label: { color: colors.textDim, fontSize: 13, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2,
    borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 14 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  statusText: { color: colors.textDim, fontSize: 14, flexShrink: 1 },
  btn: { marginTop: 18, backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  btnGhost: { marginTop: 10, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  btnGhostText: { color: colors.textDim, fontSize: 15 },
  card: { marginTop: 28, backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 6 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardText: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  linkText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  note: { color: colors.textDim, fontSize: 12, marginTop: 8 },
  credit: { marginTop: 28, alignItems: 'center' },
  creditText: { color: colors.textDim, fontSize: 13, textDecorationLine: 'underline' },
});
