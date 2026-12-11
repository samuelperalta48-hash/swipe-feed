// Wikimedia Commons API service. Public API, no key and no sign-up.
// API docs: https://www.mediawiki.org/wiki/API:Main_page
// Wikimedia asks every client to send a descriptive User-Agent.

const API = 'https://commons.wikimedia.org/w/api.php';

export const USER_AGENT = 'SwipeFeed/1.0 (personal Android media viewer; Expo/React Native)';
export const HEADERS = { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT };

// Topics mixed into the default feed when no search is set.
export const DEFAULT_TOPICS = [
  'nature', 'city', 'ocean', 'mountains', 'animals', 'birds', 'sunset', 'waterfall',
  'forest', 'beach', 'space', 'flowers', 'snow', 'clouds', 'insects', 'rain',
  'night', 'river', 'architecture', 'festival',
];

export class CommonsError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const META = 'Artist|LicenseShortName|ObjectName|ImageDescription|Credit';

async function query(params) {
  const qs = Object.entries({ action: 'query', format: 'json', formatversion: 2, ...params })
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  let res;
  try {
    res = await fetch(`${API}?${qs}`, { headers: HEADERS });
  } catch (e) {
    throw new CommonsError('No connection. Check your internet, or open Saved.', 0);
  }
  if (res.status === 429) throw new CommonsError('Wikimedia is busy. Try again in a minute.', 429);
  if (!res.ok) throw new CommonsError(`Wikimedia error (${res.status}). Try again.`, res.status);
  const data = await res.json();
  if (data.error) throw new CommonsError(data.error.info || 'Wikimedia error.', 500);
  return data;
}

export function stripHtml(html) {
  return (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function metaOf(info) {
  const m = info.extmetadata || {};
  const val = (k) => stripHtml(m[k] && m[k].value);
  return {
    author: (val('Artist') || val('Credit') || 'Unknown author').slice(0, 80),
    license: val('LicenseShortName') || 'See file page',
    title: val('ObjectName'),
    description: val('ImageDescription').slice(0, 160),
  };
}

const isPortrait = (w, h) => Boolean(w && h && h > w);
const cleanTitle = (t) => (t || '').replace(/^File:/, '').replace(/\.[^.]+$/, '');

// Choose a playable stream: MP4 first, then WebM. Ogg/Theora does not play on Android.
function pickVideoSource(info, targetHeight) {
  const list = (info.derivatives || []).filter((d) => d.src && d.type && !/ogg/i.test(d.type));
  const rank = (d) => (/mp4/i.test(d.type) ? 0 : /vp9/i.test(d.type) ? 1 : 2);
  const short = (d) => Math.min(d.width || 9999, d.height || 9999);
  const scored = list
    .map((d) => ({ d, s: rank(d) * 10000 + Math.abs(short(d) - targetHeight) + (short(d) > targetHeight ? 500 : 0) }))
    .sort((a, b) => a.s - b.s);
  if (scored.length) return scored[0].d.src;
  if (/webm|mp4/i.test(info.mime || '')) return info.url;
  return null;
}

function toVideo(page, targetHeight) {
  const info = page.videoinfo && page.videoinfo[0];
  if (!info) return null;
  if (!/^video\//.test(info.mime || '') && String(info.mediatype || '').toUpperCase() !== 'VIDEO') return null;
  const uri = pickVideoSource(info, targetHeight);
  if (!uri) return null;
  const meta = metaOf(info);
  return {
    key: `v${page.pageid}`,
    id: page.pageid,
    type: 'video',
    width: info.width,
    height: info.height,
    duration: info.duration || 0,
    uri,
    thumb: info.thumburl || '',
    pageUrl: info.descriptionurl,
    authorName: meta.author,
    license: meta.license,
    title: meta.title || cleanTitle(page.title),
    alt: meta.description,
  };
}

function toImage(page) {
  const info = page.imageinfo && page.imageinfo[0];
  if (!info || !/^image\/(jpeg|png|webp)/.test(info.mime || '')) return null;
  const meta = metaOf(info);
  return {
    key: `p${page.pageid}`,
    id: page.pageid,
    type: 'image',
    width: info.width,
    height: info.height,
    uri: info.thumburl || info.url,
    thumb: info.thumburl || info.url,
    pageUrl: info.descriptionurl,
    authorName: meta.author,
    license: meta.license,
    title: meta.title || cleanTitle(page.title),
    alt: meta.description,
  };
}

// Vertical first, then the rest, so the feed leans vertical but never runs dry.
function preferPortrait(items) {
  return [...items.filter((i) => isPortrait(i.width, i.height)), ...items.filter((i) => !isPortrait(i.width, i.height))];
}

// Videos: Commons videos up to maxDuration seconds, vertical ones first.
export async function fetchVideos({ query: q, offset = 0, limit = 20, targetHeight = 720, maxDuration = 240 }) {
  const data = await query({
    generator: 'search', gsrnamespace: 6, gsrlimit: limit, gsroffset: offset,
    gsrsearch: `filetype:video ${q || ''}`.trim(),
    prop: 'videoinfo', viprop: 'url|size|mime|mediatype|extmetadata|derivatives',
    viurlwidth: 720, viextmetadatafilter: META,
  });
  const pages = (data.query && data.query.pages) || [];
  const items = pages
    .map((p) => toVideo(p, targetHeight))
    .filter((v) => v && (!v.duration || v.duration <= maxDuration));
  const next = data.continue && data.continue.gsroffset;
  return { items: preferPortrait(items), nextOffset: next || null };
}

// Images: Commons photos (JPEG/PNG), sized for a phone screen, portrait first.
export async function fetchImages({ query: q, offset = 0, limit = 30, width = 1080 }) {
  const data = await query({
    generator: 'search', gsrnamespace: 6, gsrlimit: limit, gsroffset: offset,
    gsrsearch: `filetype:bitmap fileh:>1000 ${q || ''}`.trim(),
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: width, iiextmetadatafilter: META,
  });
  const pages = (data.query && data.query.pages) || [];
  const items = pages.map(toImage).filter(Boolean);
  const next = data.continue && data.continue.gsroffset;
  return { items: preferPortrait(items), nextOffset: next || null };
}
