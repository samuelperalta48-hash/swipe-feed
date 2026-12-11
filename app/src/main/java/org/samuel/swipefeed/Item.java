package org.samuel.swipefeed;

import org.json.JSONException;
import org.json.JSONObject;

/** One video or image from Wikimedia Commons, with its credit. */
public class Item {
    public String key, type, uri, thumb, pageUrl, author, license, title;
    public int width, height;
    public double duration;
    public String localUri, localThumb; // set when saved for offline
    public long savedAt, bytes;

    public boolean isVideo() { return "video".equals(type); }
    public boolean isPortrait() { return width > 0 && height > width; }
    public String playUri() { return localUri != null ? localUri : uri; }
    public String showThumb() { return localThumb != null ? localThumb : (localUri != null && !isVideo() ? localUri : thumb); }

    public Item copy() {
        Item i = new Item();
        i.key = key; i.type = type; i.uri = uri; i.thumb = thumb; i.pageUrl = pageUrl; i.author = author;
        i.license = license; i.title = title; i.width = width; i.height = height; i.duration = duration;
        i.localUri = localUri; i.localThumb = localThumb; i.savedAt = savedAt; i.bytes = bytes;
        return i;
    }

    public JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("key", key); o.put("type", type); o.put("uri", uri); o.put("thumb", thumb);
        o.put("pageUrl", pageUrl); o.put("author", author); o.put("license", license); o.put("title", title);
        o.put("width", width); o.put("height", height); o.put("duration", duration);
        o.put("localUri", localUri); o.put("localThumb", localThumb); o.put("savedAt", savedAt); o.put("bytes", bytes);
        return o;
    }

    public static Item fromJson(JSONObject o) {
        Item i = new Item();
        i.key = o.optString("key"); i.type = o.optString("type"); i.uri = o.optString("uri");
        i.thumb = o.optString("thumb", null); i.pageUrl = o.optString("pageUrl", null);
        i.author = o.optString("author", ""); i.license = o.optString("license", "");
        i.title = o.optString("title", ""); i.width = o.optInt("width"); i.height = o.optInt("height");
        i.duration = o.optDouble("duration", 0);
        i.localUri = o.isNull("localUri") ? null : o.optString("localUri", null);
        i.localThumb = o.isNull("localThumb") ? null : o.optString("localThumb", null);
        i.savedAt = o.optLong("savedAt"); i.bytes = o.optLong("bytes");
        return i;
    }
}
