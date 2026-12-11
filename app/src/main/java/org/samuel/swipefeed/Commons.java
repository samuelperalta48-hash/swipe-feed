package org.samuel.swipefeed;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Wikimedia Commons public API. No key, no account. Sends a descriptive User-Agent as Wikimedia asks. */
public final class Commons {
    public static final String UA = "SwipeFeed/2.0 (personal Android media viewer; Java HttpURLConnection)";
    private static final String API = "https://commons.wikimedia.org/w/api.php";
    private static final String META = "Artist|LicenseShortName|ObjectName|Credit";

    public static final String[] TOPICS = {
        "nature", "city", "ocean", "mountains", "animals", "birds", "sunset", "waterfall",
        "forest", "beach", "space", "flowers", "snow", "clouds", "insects", "rain",
        "night", "river", "architecture", "festival"
    };

    public static class Page {
        public final List<Item> items = new ArrayList<>();
        public int nextOffset = -1; // -1 = no more
    }

    private Commons() {}

    public static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestProperty("User-Agent", UA);
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        return c;
    }

    static String get(String url) throws IOException {
        HttpURLConnection c = open(url);
        try {
            int code = c.getResponseCode();
            if (code == 429) throw new IOException("Wikimedia is busy. Try again in a minute.");
            if (code != 200) throw new IOException("Wikimedia error " + code);
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    private static String enc(String s) {
        try { return URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; }
    }

    /** Videos: playable streams (MP4 or WebM, never Ogg), vertical ones first. */
    public static Page videos(String query, int offset, int limit, int targetHeight, int maxSeconds) throws Exception {
        String search = ("filetype:video " + (query == null ? "" : query)).trim();
        String url = API + "?action=query&format=json&formatversion=2&generator=search&gsrnamespace=6"
            + "&gsrlimit=" + limit + "&gsroffset=" + offset + "&gsrsearch=" + enc(search)
            + "&prop=videoinfo&viprop=" + enc("url|size|mime|mediatype|extmetadata|derivatives")
            + "&viurlwidth=720&viextmetadatafilter=" + enc(META);
        JSONObject data = new JSONObject(get(url));
        Page page = new Page();
        List<Item> tall = new ArrayList<>(), wide = new ArrayList<>();
        JSONArray pages = data.optJSONObject("query") == null ? null : data.optJSONObject("query").optJSONArray("pages");
        if (pages != null) {
            for (int i = 0; i < pages.length(); i++) {
                JSONObject p = pages.getJSONObject(i);
                JSONArray vi = p.optJSONArray("videoinfo");
                if (vi == null || vi.length() == 0) continue;
                JSONObject info = vi.getJSONObject(0);
                String mime = info.optString("mime", "");
                if (!mime.startsWith("video/") && !"VIDEO".equalsIgnoreCase(info.optString("mediatype"))) continue;
                double dur = info.optDouble("duration", 0);
                if (maxSeconds > 0 && dur > maxSeconds) continue;
                String src = pickStream(info, targetHeight);
                if (src == null) continue;
                Item it = base(p, info, "v");
                it.type = "video";
                it.uri = src;
                it.thumb = info.optString("thumburl", null);
                it.duration = dur;
                (it.isPortrait() ? tall : wide).add(it);
            }
        }
        page.items.addAll(tall);
        page.items.addAll(wide);
        page.nextOffset = nextOffset(data);
        return page;
    }

    /** Images: JPEG/PNG photos sized for a phone screen, portrait ones first. */
    public static Page images(String query, int offset, int limit, int width) throws Exception {
        String search = ("filetype:bitmap fileh:>1000 " + (query == null ? "" : query)).trim();
        String url = API + "?action=query&format=json&formatversion=2&generator=search&gsrnamespace=6"
            + "&gsrlimit=" + limit + "&gsroffset=" + offset + "&gsrsearch=" + enc(search)
            + "&prop=imageinfo&iiprop=" + enc("url|size|mime|extmetadata")
            + "&iiurlwidth=" + width + "&iiextmetadatafilter=" + enc(META);
        JSONObject data = new JSONObject(get(url));
        Page page = new Page();
        List<Item> tall = new ArrayList<>(), wide = new ArrayList<>();
        JSONArray pages = data.optJSONObject("query") == null ? null : data.optJSONObject("query").optJSONArray("pages");
        if (pages != null) {
            for (int i = 0; i < pages.length(); i++) {
                JSONObject p = pages.getJSONObject(i);
                JSONArray ii = p.optJSONArray("imageinfo");
                if (ii == null || ii.length() == 0) continue;
                JSONObject info = ii.getJSONObject(0);
                String mime = info.optString("mime", "");
                if (!(mime.equals("image/jpeg") || mime.equals("image/png") || mime.equals("image/webp"))) continue;
                Item it = base(p, info, "p");
                it.type = "image";
                it.uri = info.optString("thumburl", info.optString("url"));
                it.thumb = it.uri;
                (it.isPortrait() ? tall : wide).add(it);
            }
        }
        page.items.addAll(tall);
        page.items.addAll(wide);
        page.nextOffset = nextOffset(data);
        return page;
    }

    private static int nextOffset(JSONObject data) {
        JSONObject cont = data.optJSONObject("continue");
        return cont == null ? -1 : cont.optInt("gsroffset", -1);
    }

    private static Item base(JSONObject p, JSONObject info, String prefix) {
        Item it = new Item();
        it.key = prefix + p.optLong("pageid");
        it.width = info.optInt("width");
        it.height = info.optInt("height");
        it.pageUrl = info.optString("descriptionurl", null);
        JSONObject m = info.optJSONObject("extmetadata");
        String author = meta(m, "Artist");
        if (author.isEmpty()) author = meta(m, "Credit");
        if (author.isEmpty()) author = "Unknown author";
        if (author.length() > 80) author = author.substring(0, 80) + "…";
        it.author = author;
        String lic = meta(m, "LicenseShortName");
        it.license = lic.isEmpty() ? "See file page" : lic;
        String title = meta(m, "ObjectName");
        if (title.isEmpty()) {
            title = p.optString("title", "").replaceFirst("^File:", "").replaceFirst("\\.[^.]+$", "").replace('_', ' ');
        }
        if (title.length() > 90) title = title.substring(0, 90) + "…";
        it.title = title;
        return it;
    }

    private static String meta(JSONObject m, String k) {
        if (m == null) return "";
        JSONObject o = m.optJSONObject(k);
        return o == null ? "" : stripHtml(o.optString("value", ""));
    }

    static String stripHtml(String s) {
        return s.replaceAll("<[^>]*>", " ").replace("&amp;", "&").replace("&quot;", "\"")
            .replace("&#039;", "'").replace("&#39;", "'").replace("&lt;", "<").replace("&gt;", ">")
            .replace("&nbsp;", " ").replaceAll("\\s+", " ").trim();
    }

    private static final Pattern SHORT = Pattern.compile("(\\d+)p");

    /** Prefer MP4, then VP9 WebM, then other WebM; closest to targetHeight without going much over. */
    private static String pickStream(JSONObject info, int target) {
        JSONArray d = info.optJSONArray("derivatives");
        String best = null;
        int bestScore = Integer.MAX_VALUE;
        if (d != null) {
            for (int i = 0; i < d.length(); i++) {
                JSONObject x = d.optJSONObject(i);
                if (x == null) continue;
                String type = x.optString("type", "").toLowerCase();
                String src = x.optString("src", "");
                if (src.isEmpty() || type.contains("ogg") || src.endsWith(".ogv")) continue;
                if (!type.contains("mp4") && !type.contains("webm")) continue;
                int w = x.optInt("width", 0), h = x.optInt("height", 0);
                int s = (w > 0 && h > 0) ? Math.min(w, h) : guess(x.optString("transcodekey", src));
                int rank = type.contains("mp4") ? 0 : type.contains("vp9") ? 1 : 2;
                int score = rank * 10000 + Math.abs(s - target) + (s > target ? 500 : 0);
                if (score < bestScore) { bestScore = score; best = src; }
            }
        }
        if (best != null) return best;
        String mime = info.optString("mime", "");
        if (mime.contains("webm") || mime.contains("mp4")) return info.optString("url", null);
        return null;
    }

    private static int guess(String s) {
        Matcher m = SHORT.matcher(s);
        return m.find() ? Integer.parseInt(m.group(1)) : 9999;
    }
}
