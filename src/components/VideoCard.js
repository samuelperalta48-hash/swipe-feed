import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEvent } from 'expo';
import { Ionicons } from '@expo/vector-icons';
import Attribution from './Attribution';
import { HEADERS } from '../api/commons';

const src = (uri) => (/^https?:/.test(uri || '') ? { uri, headers: HEADERS } : { uri });
import { colors } from '../theme';

// One full-screen video page. The player only exists for the current page and
// its two neighbours, so memory stays low while swiping.
export default function VideoCard({ item, width, height, isActive, isNear, muted, onToggleMute, bottomInset }) {
  return (
    <View style={{ width, height, backgroundColor: colors.bg }}>
      {item.thumb ? (
        <Image source={src(item.thumb)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : null}
      {isNear ? <Player uri={item.uri} isActive={isActive} muted={muted} /> : null}
      <Attribution item={item} bottomInset={bottomInset} />
      <Pressable style={[styles.mute, { bottom: 24 + bottomInset }]} onPress={onToggleMute} hitSlop={10}>
        <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

function Player({ uri, isActive, muted }) {
  const [paused, setPaused] = useState(false);
  const player = useVideoPlayer(src(uri), (p) => {
    p.loop = true;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.25;
  });

  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { currentTime } = useEvent(player, 'timeUpdate', { currentTime: 0 });

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (isActive && !paused) player.play();
    else player.pause();
  }, [isActive, paused, player]);

  useEffect(() => {
    if (!isActive) {
      setPaused(false);
      try { player.currentTime = 0; } catch (e) {}
    }
  }, [isActive, player]);

  const duration = player.duration || 0;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={() => setPaused((v) => !v)}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
        allowsPictureInPicture={false}
      />
      {isActive && status === 'loading' ? (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator size="large" color={colors.text} />
        </View>
      ) : null}
      {isActive && paused ? (
        <View style={styles.center} pointerEvents="none">
          <Ionicons name="play" size={72} color="rgba(255,255,255,0.85)" />
        </View>
      ) : null}
      {isActive && status === 'error' ? (
        <View style={styles.center} pointerEvents="none">
          <Ionicons name="alert-circle-outline" size={48} color={colors.textDim} />
        </View>
      ) : null}
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.bar, { width: `${progress * 100}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  mute: {
    position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center',
  },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.15)' },
  bar: { height: 3, backgroundColor: colors.accent },
});
