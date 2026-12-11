import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

// Search button, the two mode buttons (Videos / Images), and Settings.
export default function TopBar({ topInset, mode, onMode, query, onSearch, onClearSearch, onSettings, saved, savedOnly, noNetwork, onToggleSaved }) {
  return (
    <View style={[styles.wrap, { paddingTop: topInset + 8 }]} pointerEvents="box-none">
      <View style={styles.row}>
        <View style={styles.side}>
          <IconButton name="search" onPress={onSearch} label="Search" disabled={saved} />
        </View>
        <View style={styles.segment}>
          <Tab label="Videos" icon="play-circle" active={mode === 'video'} onPress={() => onMode('video')} />
          <Tab label="Images" icon="image" active={mode === 'image'} onPress={() => onMode('image')} />
        </View>
        <View style={[styles.side, styles.sideRight]}>
          <IconButton
            name={saved ? 'cloud-offline' : 'cloud-done-outline'}
            onPress={onToggleSaved}
            label={savedOnly ? 'Show online feed' : 'Show saved only'}
            active={saved}
          />
          <IconButton name="settings-sharp" onPress={onSettings} label="Settings" />
        </View>
      </View>
      {saved ? (
        <View style={styles.chip}>
          <Text style={styles.chipText}>{noNetwork && !savedOnly ? 'No connection: showing saved' : 'Saved on this phone'}</Text>
        </View>
      ) : null}
      {!saved && query ? (
        <Pressable style={styles.chip} onPress={onClearSearch} hitSlop={6}>
          <Text style={styles.chipText} numberOfLines={1}>“{query}”</Text>
          <Ionicons name="close" size={14} color={colors.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

function Tab({ label, icon, active, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Ionicons name={icon} size={16} color={active ? colors.text : colors.textDim} />
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ name, onPress, label, active, disabled }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={[styles.icon, active && styles.iconActive, disabled && { opacity: 0.35 }]}
      hitSlop={6}
      accessibilityLabel={label}
    >
      <Ionicons name={name} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  segment: {
    flexDirection: 'row', backgroundColor: 'rgba(20,20,26,0.75)', borderRadius: 24, padding: 4,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)',
  },
  side: { flexDirection: 'row', gap: 6, width: 86 },
  sideRight: { justifyContent: 'flex-end' },
  iconActive: { backgroundColor: colors.accent2 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  tabActive: { backgroundColor: colors.accent },
  tabText: { color: colors.textDim, fontSize: 15, fontWeight: '600' },
  tabTextActive: { color: colors.text, fontWeight: '700' },
  icon: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(20,20,26,0.75)',
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, maxWidth: '70%',
    backgroundColor: 'rgba(20,20,26,0.8)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14,
  },
  chipText: { color: colors.text, fontSize: 13, flexShrink: 1 },
});
