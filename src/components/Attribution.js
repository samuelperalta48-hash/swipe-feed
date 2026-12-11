import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// Wikimedia Commons asks for the author, the license and a link to the file page.
export default function Attribution({ item, bottomInset = 0 }) {
  const open = () => item.pageUrl && Linking.openURL(item.pageUrl).catch(() => {});
  return (
    <View style={[styles.wrap, { bottom: 18 + bottomInset }]} pointerEvents="box-none">
      {item.title ? <Text style={styles.title} numberOfLines={2}>{item.title}</Text> : null}
      <Pressable onPress={open} hitSlop={8}>
        <Text style={styles.author} numberOfLines={1}>
          <Text style={styles.dim}>By </Text>{item.authorName}
        </Text>
        <Text style={styles.source} numberOfLines={1}>
          {item.license}  ·  Wikimedia Commons  ›{item.offline ? '   · saved' : ''}
        </Text>
      </Pressable>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 84 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 4, ...shadow },
  author: { color: colors.text, fontSize: 14, fontWeight: '600', ...shadow },
  dim: { color: colors.textDim, fontWeight: '500' },
  source: { color: colors.textDim, fontSize: 12, marginTop: 3, ...shadow },
});
