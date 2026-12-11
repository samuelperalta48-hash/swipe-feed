import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_TOPICS } from '../api/commons';
import { colors } from '../theme';

export default function SearchSheet({ visible, initial, onClose, onSubmit }) {
  const [text, setText] = useState(initial || '');
  useEffect(() => { if (visible) setText(initial || ''); }, [visible, initial]);

  const submit = (q) => { onSubmit((q || '').trim()); onClose(); };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Search Wikimedia Commons</Text>
          <View style={styles.inputRow}>
            <Ionicons name="search" size={18} color={colors.textDim} />
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="e.g. waves, birds, fireworks"
              placeholderTextColor={colors.textDim}
              autoFocus
              returnKeyType="search"
              onSubmitEditing={() => submit(text)}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            <Pressable style={[styles.chip, styles.chipMix]} onPress={() => submit('')}>
              <Ionicons name="shuffle" size={14} color={colors.text} />
              <Text style={styles.chipText}>Mix (default)</Text>
            </Pressable>
            {DEFAULT_TOPICS.map((t) => (
              <Pressable key={t} style={styles.chip} onPress={() => submit(t)}>
                <Text style={styles.chipText}>{t}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable style={styles.btn} onPress={() => submit(text)}>
            <Text style={styles.btnText}>Search</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 14 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface2,
    borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  chips: { gap: 8, paddingVertical: 14 },
  chip: { backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipMix: { backgroundColor: colors.accent2 },
  chipText: { color: colors.text, fontSize: 13, textTransform: 'capitalize' },
  btn: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
