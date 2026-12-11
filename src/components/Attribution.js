import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// Pexels asks apps to credit the creator and link back to Pexels.
export default function Attribution({ item, bottomInset = 0 }) {
  const label = item.type === 'video' ? 'Video by ' : 'Photo by ';
  const open = (url) => url && Linking.openURL(url).catch(() => {});
  return (
    <View style={[styles.wrap, { bottom: 18 + bottomInset }]} pointerEvents="box-none">
      <Pressable onPress={() => open(item.authorUrl)} hitSlop={8}>
        <Text style={styles.author} numberOfLines={1}>
          <Text style={styles.dim}>{label}</Text>
          {item.authorName}
        </Text>
      </Pressable>
      <Pressable onPress={() => open(item.pageUrl)} hitSlop={8}>
        <Text style={styles.source}>on Pexels  ›</Text>
      </Pressable>
      {item.alt ? (
        <Text style={styles.alt} numberOfLines={2}>{item.alt}</Text>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 84 },
  author: { color: colors.text, fontSize: 16, fontWeight: '700', ...shadow },
  dim: { color: colors.textDim, fontWeight: '500' },
  source: { color: colors.text, fontSize: 13, marginTop: 4, opacity: 0.9, ...shadow },
  alt: { color: colors.textDim, fontSize: 13, marginTop: 6, ...shadow },
});
