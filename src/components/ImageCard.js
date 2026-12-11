import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Attribution from './Attribution';
import { HEADERS } from '../api/commons';

const src = (uri) => (/^https?:/.test(uri || '') ? { uri, headers: HEADERS } : { uri });
import { colors } from '../theme';

// One full-screen image page. Tap to switch between "fill the screen" and "show the whole photo".
export default function ImageCard({ item, width, height, bottomInset }) {
  const [fit, setFit] = useState('cover');
  return (
    <View style={{ width, height, backgroundColor: colors.bg }}>
      {fit === 'contain' ? (
        <Image source={src(item.thumb)} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={30} />
      ) : null}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setFit((f) => (f === 'cover' ? 'contain' : 'cover'))}>
        <Image
          source={src(item.uri)}
          
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          transition={200}
          cachePolicy="memory-disk"
          accessibilityLabel={item.alt || 'Photo'}
        />
      </Pressable>
      <View style={[styles.hint, { bottom: 24 + bottomInset }]} pointerEvents="none">
        <Text style={styles.hintText}>{fit === 'cover' ? 'Tap: full photo' : 'Tap: fill'}</Text>
      </View>
      <Attribution item={item} bottomInset={bottomInset} />
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    position: 'absolute', right: 16, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  hintText: { color: colors.textDim, fontSize: 12 },
});
