// Offline library: downloads a batch of videos and images to the phone,
// with each item's author and license, so the feed works with no connection.
import { Directory, File, Paths } from 'expo-file-system';
import { DEFAULT_TOPICS, HEADERS, fetchImages, fetchVideos } from '../api/commons';

const root = () => new Directory(Paths.document, 'offline');
const manifestFile = () => new File(root(), 'manifest.json');

function ensureRoot() {
  const dir = root();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function loadSaved() {
  try {
    const f = manifestFile();
    if (!f.exists) return { video: [], image: [] };
    const data = JSON.parse(await f.text());
    const alive = (list) => (list || []).filter((it) => it.localUri && new File(it.localUri).exists)
      .map((it) => ({ ...it, uri: it.localUri, thumb: it.localThumb || it.localUri, offline: true }));
    return { video: alive(data.video), image: alive(data.image) };
  } catch (e) {
    return { video: [], image: [] };
  }
}

async function writeManifest(saved) {
  ensureRoot();
  const f = manifestFile();
  if (!f.exists) f.create();
  await f.write(JSON.stringify(saved));
}

function extOf(url, fallback) {
  const m = /\.([a-z0-9]{3,4})(?:$|\?)/i.exec(url || '');
  return m ? m[1].toLowerCase() : fallback;
}

async function download(url, name) {
  const dest = new File(ensureRoot(), name);
  if (dest.exists) dest.delete();
  const file = await File.downloadFileAsync(url, dest, { headers: HEADERS, idempotent: true });
  return file.uri;
}

function deleteItemFiles(it) {
  for (const u of [it.localUri, it.localThumb]) {
    try { if (u) { const f = new File(u); if (f.exists) f.delete(); } } catch (e) {}
  }
}

// Find `count` new items of one type from a shuffled mix of topics.
async function findCandidates(type, count, skipKeys) {
  const found = [];
  const topics = shuffle(DEFAULT_TOPICS);
  for (const topic of topics) {
    if (found.length >= count) break;
    const offset = Math.floor(Math.random() * 3) * 20;
    const res = type === 'video'
      ? await fetchVideos({ query: topic, offset, limit: 20, targetHeight: 480, maxDuration: 90 })
      : await fetchImages({ query: topic, offset, limit: 30, width: 1080 });
    for (const it of res.items) {
      if (found.length >= count) break;
      if (!skipKeys.has(it.key)) { skipKeys.add(it.key); found.push(it); }
    }
  }
  return found;
}

// Download a fresh batch. Replaces the old batch item by item, so the phone
// keeps at most `videos` + `images` saved files.
export async function saveBatch({ videos, images, onProgress }) {
  const current = await loadSaved();
  const skip = new Set([...current.video, ...current.image].map((i) => i.key));
  const plan = [
    ...(await findCandidates('video', videos, skip)),
    ...(await findCandidates('image', images, skip)),
  ];
  const fresh = { video: [], image: [] };
  let done = 0;
  for (const it of plan) {
    onProgress && onProgress({ done, total: plan.length });
    try {
      const base = `${it.key}`;
      const localUri = await download(it.uri, `${base}.${extOf(it.uri, it.type === 'video' ? 'webm' : 'jpg')}`);
      let localThumb = null;
      if (it.type === 'video' && it.thumb) {
        try { localThumb = await download(it.thumb, `${base}_thumb.${extOf(it.thumb, 'jpg')}`); } catch (e) {}
      }
      fresh[it.type].push({ ...it, localUri, localThumb, savedAt: Date.now() });
    } catch (e) {
      // Skip items that fail to download.
    }
    done += 1;
  }
  onProgress && onProgress({ done, total: plan.length });

  // Keep the newest items up to the limits; delete the rest from the phone.
  const merge = (newer, older, limit) => {
    const all = [...newer, ...older];
    all.slice(limit).forEach(deleteItemFiles);
    return all.slice(0, limit);
  };
  const strip = (it) => { const { uri, thumb, offline, ...rest } = it; return rest; };
  const next = {
    video: merge(fresh.video, current.video.map(strip), videos),
    image: merge(fresh.image, current.image.map(strip), images),
  };
  await writeManifest(next);
  return { added: fresh.video.length + fresh.image.length, ...(await loadSaved()) };
}

export async function clearSaved() {
  try { const dir = root(); if (dir.exists) dir.delete(); } catch (e) {}
  return { video: [], image: [] };
}

export function savedSizeMB() {
  try {
    const dir = root();
    if (!dir.exists) return 0;
    const total = dir.list().reduce((sum, f) => sum + (f.size || 0), 0);
    return Math.round(total / 1048576);
  } catch (e) {
    return 0;
  }
}
