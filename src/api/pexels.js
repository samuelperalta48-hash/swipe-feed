// Pexels API service. Docs: https://www.pexels.com/api/documentation/
// Every request sends the user's own key in the Authorization header.

const BASE = 'https://api.pexels.com';

// Topics mixed into the default feed when no search is set.
export const DEFAULT_TOPICS = [
  'nature', 'city', 'ocean', 'mountains', 'food', 'travel', 'animals',
  'sunset', 'rain', 'forest', 'street', 'beach', 'night', 'flowers',
  'coffee', 'architecture', 'snow', 'sky', 'waterfall', 'desert',
];

export class PexelsError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, apiKey, params) {
  if (!apiKey) throw new PexelsError('Add your Pexels API key in Settings.', 401);
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  let res;
  try {
    res = await fetch(`${BASE}${path}?${qs}`, { headers: { Authorization: apiKey } });
  } catch (e) {
    throw new PexelsError('No connection. Check your internet and try again.', 0);
  }
  if (res.status === 401 || res.status === 403) {
    throw new PexelsError('Pexels did not accept the API key. Check it in Settings.', res.status);
  }
  if (res.status === 429) {
    throw new PexelsError('Pexels hourly limit reached. Try again a bit later.', 429);
  }
  if (!res.ok) throw new PexelsError(`Pexels error (${res.status}). Try again.`, res.status);
  return res.json();
}

// Pick the best MP4 for a phone: portrait, closest to 1080 wide without going far over.
function pickVideoFile(files) {
  const mp4 = (files || []).filter(
    (f) => f.link && (f.file_type === 'video/mp4' || /\.mp4/i.test(f.link))
  );
  if (!mp4.length) return null;
  const scored = mp4
    .filter((f) => f.width && f.height)
    .map((f) => {
      const w = Math.min(f.width, f.height);
      const score = w > 1080 ? 2000 + (w - 1080) : 1080 - w;
      return { f, score };
    })
    .sort((a, b) => a.score - b.score);
  return (scored[0] && scored[0].f) || mp4[0];
}

export function normalizeVideo(v) {
  const file = pickVideoFile(v.video_files);
  if (!file) return null;
  return {
    key: `v${v.id}`,
    id: v.id,
    type: 'video',
    width: v.width,
    height: v.height,
    uri: file.link,
    thumb: v.image,
    duration: v.duration,
    pageUrl: v.url,
    authorName: (v.user && v.user.name) || 'Pexels creator',
    authorUrl: (v.user && v.user.url) || v.url,
  };
}

export function normalizePhoto(p) {
  return {
    key: `p${p.id}`,
    id: p.id,
    type: 'image',
    width: p.width,
    height: p.height,
    uri: (p.src && (p.src.large2x || p.src.portrait || p.src.large || p.src.original)) || '',
    thumb: p.src && (p.src.medium || p.src.small),
    color: p.avg_color || '#111',
    alt: p.alt || '',
    pageUrl: p.url,
    authorName: p.photographer || 'Pexels photographer',
    authorUrl: p.photographer_url || p.url,
  };
}

function hasMorePages(data, page, perPage, rawCount) {
  if (data.next_page) return true;
  if (typeof data.total_results === 'number') return page * perPage < data.total_results;
  return rawCount >= perPage;
}

const isPortrait = (w, h) => !w || !h || h > w;

// Vertical videos only. Uses Pexels' portrait filter, then double-checks each video.
export async function fetchVideos({ apiKey, query, page = 1, perPage = 15 }) {
  const data = await request('/videos/search', apiKey, {
    query, orientation: 'portrait', page, per_page: perPage,
  });
  const items = (data.videos || [])
    .filter((v) => isPortrait(v.width, v.height))
    .map(normalizeVideo)
    .filter(Boolean);
  return { items, hasMore: hasMorePages(data, page, perPage, (data.videos || []).length) };
}

// Images only, portrait where possible.
export async function fetchPhotos({ apiKey, query, page = 1, perPage = 20 }) {
  const data = await request('/v1/search', apiKey, {
    query, orientation: 'portrait', page, per_page: perPage,
  });
  const items = (data.photos || []).map(normalizePhoto).filter((p) => p.uri);
  return { items, hasMore: hasMorePages(data, page, perPage, (data.photos || []).length) };
}

// Quick check used by the Settings screen.
export async function testApiKey(apiKey) {
  await request('/v1/curated', apiKey, { per_page: 1 });
  return true;
}
