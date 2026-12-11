import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_TOPICS, fetchPhotos, fetchVideos } from '../api/pexels';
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
  if (query) return { kind: 'search', query, page: 1, done: false };
  return { kind: 'mix', topics: shuffle(DEFAULT_TOPICS), index: 0, page: 1, exhausted: new Set() };
}

function nextRequest(cursor) {
  if (cursor.kind === 'search') return cursor.done ? null : { query: cursor.query, page: cursor.page };
  const n = cursor.topics.length;
  for (let tries = 0; tries < n; tries++) {
    const topic = cursor.topics[cursor.index % n];
    if (!cursor.exhausted.has(topic)) return { query: topic, page: cursor.page };
    advance(cursor);
  }
  return null;
}

function advance(cursor, hasMore = true, topic) {
  if (cursor.kind === 'search') {
    cursor.page += 1;
    if (!hasMore) cursor.done = true;
    return;
  }
  if (!hasMore && topic) cursor.exhausted.add(topic);
  cursor.index += 1;
  if (cursor.index % cursor.topics.length === 0) cursor.page += 1;
}

export default function Feed({ mode, apiKey, query, visible, muted, onToggleMute, onOpenSettings, bottomInset }) {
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

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const loadMore = useCallback(async (minNew = 3) => {
    if (loadingRef.current || !apiKey) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const gen = genRef.current;
    const fetcher = mode === 'video' ? fetchVideos : fetchPhotos;
    let added = 0;
    try {
      // Keep fetching until a few new items arrive (some pages can be thin after filtering).
      for (let round = 0; round < 4 && added < minNew; round++) {
        const req = nextRequest(cursorRef.current);
        if (!req) break;
        const { items: got, hasMore } = await fetcher({ apiKey, query: req.query, page: req.page });
        if (gen !== genRef.current) return;
        advance(cursorRef.current, hasMore, req.query);
        const fresh = got.filter((it) => !seenRef.current.has(it.key));
        fresh.forEach((it) => seenRef.current.add(it.key));
        const batch = cursorRef.current.kind === 'mix' ? shuffle(fresh) : fresh;
        if (batch.length) {
          added += batch.length;
          setItems((prev) => [...prev, ...batch]);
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
  }, [apiKey, mode]);

  // Start over when the key or the search changes.
  useEffect(() => {
    genRef.current += 1;
    loadingRef.current = false;
    cursorRef.current = makeCursor(query);
    seenRef.current = new Set();
    setItems([]);
    setCurrent(0);
    setError(null);
    listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
    if (apiKey) loadMore(5);
  }, [apiKey, query, loadMore]);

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

      {!apiKey ? (
        <Message
          title="Add your Pexels API key"
          body="It's free. Open Settings, paste your key once, and the feed starts."
          action="Open Settings"
          onPress={onOpenSettings}
        />
      ) : error && items.length === 0 ? (
        <Message
          title={`Couldn't load ${word}`}
          body={error.message}
          action={error.status === 401 || error.status === 403 ? 'Open Settings' : 'Try again'}
          onPress={error.status === 401 || error.status === 403 ? onOpenSettings : refresh}
        />
      ) : loading && items.length === 0 ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.text} /></View>
      ) : !loading && items.length === 0 ? (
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
