import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_TOPICS, fetchImages, fetchVideos } from '../api/commons';
import VideoCard from './VideoCard';
import ImageCard from './ImageCard';
import { colors } from '../theme';

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Where the next page comes from. With a search, it pages through that search.
// Without one, it rotates through a shuffled mix of topics for variety.
function makeCursor(query) {
  if (query) return { kind: 'search', topics: [query], index: 0, offsets: {}, exhausted: new Set() };
  return { kind: 'mix', topics: shuffle(DEFAULT_TOPICS), index: 0, offsets: {}, exhausted: new Set() };
}

function nextRequest(cursor) {
  const n = cursor.topics.length;
  for (let tries = 0; tries < n; tries++) {
    const topic = cursor.topics[cursor.index % n];
    if (!cursor.exhausted.has(topic)) return { query: topic, offset: cursor.offsets[topic] || 0 };
    cursor.index += 1;
  }
  return null;
}

function advance(cursor, topic, nextOffset) {
  if (nextOffset) cursor.offsets[topic] = nextOffset;
  else cursor.exhausted.add(topic);
  cursor.index += 1;
}

export default function Feed({ mode, saved, savedItems, query, visible, muted, onToggleMute, onOpenSettings, bottomInset }) {
  const [size, setSize] = useState(null);
  const [items, setItems] = useState([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const cursorRef = useRef(makeCursor(query));
  const seenRef = useRef(new Set());
  const loadingRef = useRef(false);
  const genRef = useRef(0);
  const listRef = useRef(null);
  const roundRef = useRef(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const loadMore = useCallback(async (minNew = 3) => {
    if (loadingRef.current) return;
    if (saved) {
      // Offline: loop the saved items in a fresh shuffled order each round.
      const pool = savedItems || [];
      if (!pool.length) return;
      const round = (roundRef.current += 1);
      setItems((prev) => [...prev, ...shuffle(pool).map((it) => ({ ...it, key: `${it.key}_r${round}` }))]);
      return;
    }
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const gen = genRef.current;
    const fetcher = mode === 'video' ? fetchVideos : fetchImages;
    let added = 0;
    try {
      // Keep fetching until a few new items arrive (some pages are thin after filtering).
      for (let round = 0; round < 5 && added < minNew; round++) {
        const req = nextRequest(cursorRef.current);
        if (!req) break;
        const { items: got, nextOffset } = await fetcher({ query: req.query, offset: req.offset });
        if (gen !== genRef.current) return;
        advance(cursorRef.current, req.query, nextOffset);
        const fresh = got.filter((it) => !seenRef.current.has(it.key));
        fresh.forEach((it) => seenRef.current.add(it.key));
        if (fresh.length) {
          added += fresh.length;
          setItems((prev) => [...prev, ...fresh]);
        }
      }
    } catch (e) {
      if (gen === genRef.current) setError(e);
    } finally {
      if (gen === genRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [mode, saved, savedItems]);

  // Start over when the key or the search changes.
  useEffect(() => {
    genRef.current += 1;
    loadingRef.current = false;
    cursorRef.current = makeCursor(query);
    seenRef.current = new Set();
    setItems([]);
    setCurrent(0);
    setError(null);
    roundRef.current = 0;
    listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
    loadMore(5);
  }, [query, loadMore]);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length && viewableItems[0].index != null) setCurrent(viewableItems[0].index);
  }).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  // Fetch the next page when the user gets near the end.
  useEffect(() => {
    if (items.length && current >= items.length - 4 && !error) loadMore();
  }, [current, items.length, error, loadMore]);

  const refresh = useCallback(() => {
    genRef.current += 1;
    loadingRef.current = false;
    cursorRef.current = makeCursor(query);
    seenRef.current = new Set();
    setItems([]);
    setCurrent(0);
    setError(null);
    roundRef.current = 0;
    loadMore(5);
  }, [query, loadMore]);

  const renderItem = useCallback(({ item, index }) => {
    if (!size) return null;
    if (item.type === 'video') {
      return (
        <VideoCard
          item={item}
          width={size.width}
          height={size.height}
          isActive={visible && appActive && index === current}
          isNear={visible && Math.abs(index - current) <= 1}
          muted={muted}
          onToggleMute={onToggleMute}
          bottomInset={bottomInset}
        />
      );
    }
    return <ImageCard item={item} width={size.width} height={size.height} bottomInset={bottomInset} />;
  }, [size, visible, appActive, current, muted, onToggleMute, bottomInset]);

  const word = mode === 'video' ? 'videos' : 'images';

  return (
    <View style={styles.root} onLayout={(e) => {
      const { width, height } = e.nativeEvent.layout;
      if (!size || size.width !== width || size.height !== height) setSize({ width, height });
    }}>
      {size ? (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(it) => it.key}
          renderItem={renderItem}
          extraData={current}
          pagingEnabled
          snapToInterval={size.height}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: size.height, offset: size.height * index, index })}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          initialNumToRender={2}
          maxToRenderPerBatch={3}
          windowSize={5}
          removeClippedSubviews
          onRefresh={refresh}
          refreshing={false}
        />
      ) : null}

      {saved && !(savedItems && savedItems.length) ? (
        <Message
          title={`No saved ${word} yet`}
          body="Connect to Wi-Fi, open Settings and tap Save a batch now. Then you can swipe here with no connection."
          action="Open Settings"
          onPress={onOpenSettings}
        />
      ) : error && items.length === 0 ? (
        <Message
          title={`Couldn't load ${word}`}
          body={error.message}
          action="Try again"
          onPress={refresh}
        />
      ) : loading && items.length === 0 ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.text} /></View>
      ) : !loading && !saved && items.length === 0 ? (
        <Message title={`No ${word} found`} body="Try a different search." action="Reload" onPress={refresh} />
      ) : null}

      {error && items.length > 0 ? (
        <Pressable style={[styles.toast, { bottom: 80 + (bottomInset || 0) }]} onPress={() => loadMore()}>
          <Text style={styles.toastText}>{error.message}  Tap to retry.</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Message({ title, body, action, onPress }) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {action ? (
        <Pressable style={styles.btn} onPress={onPress}>
          <Text style={styles.btnText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.textDim, fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  btn: { marginTop: 20, backgroundColor: colors.accent, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 24 },
  btnText: { color: colors.text, fontWeight: '700', fontSize: 15 },
  toast: {
    position: 'absolute', alignSelf: 'center', backgroundColor: colors.surface2,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, maxWidth: '90%',
  },
  toastText: { color: colors.text, fontSize: 13, textAlign: 'center' },
});
