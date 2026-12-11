package org.samuel.swipefeed;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Offline library. Downloads a batch of videos (480p, up to 60 s) and images to the phone,
 * keeps each item's author and license, and never goes over the storage cap.
 */
public final class Offline {
    public interface Listener { void onSaveUpdate(); }

    private static final long MAX_FILE = 40L << 20; // skip any single file over 40 MB
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static final List<Listener> listeners = new ArrayList<>();

    public static volatile boolean running;
    public static volatile int done, total;
    public static volatile String message = "";

    private Offline() {}

    static File dir(Context c) { File d = new File(c.getFilesDir(), "offline"); d.mkdirs(); return d; }
    private static File manifest(Context c) { return new File(dir(c), "manifest.json"); }

    public static synchronized List<Item> load(Context c, String type) {
        List<Item> out = new ArrayList<>();
        for (Item i : readAll(c)) {
            if (type.equals(i.type) && i.localUri != null && new File(Uri.parse(i.localUri).getPath()).exists()) out.add(i);
        }
        return out;
    }

    private static List<Item> readAll(Context c) {
        List<Item> out = new ArrayList<>();
        File f = manifest(c);
        if (!f.exists()) return out;
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) f.length()];
            int off = 0, n;
            while (off < b.length && (n = in.read(b, off, b.length - off)) > 0) off += n;
            JSONArray a = new JSONArray(new String(b, "UTF-8"));
            for (int i = 0; i < a.length(); i++) out.add(Item.fromJson(a.getJSONObject(i)));
        } catch (Exception ignored) {}
        return out;
    }

    private static void writeAll(Context c, List<Item> items) throws Exception {
        JSONArray a = new JSONArray();
        for (Item i : items) a.put(i.toJson());
        File tmp = new File(dir(c), "manifest.tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(a.toString().getBytes("UTF-8")); }
        if (!tmp.renameTo(manifest(c))) throw new Exception("could not save list");
    }

    public static long sizeBytes(Context c) {
        long t = 0;
        File[] fs = dir(c).listFiles();
        if (fs != null) for (File f : fs) t += f.length();
        return t;
    }

    public static synchronized void clear(Context c) {
        File[] fs = dir(c).listFiles();
        if (fs != null) for (File f : fs) f.delete();
        message = "Saved items deleted.";
        notifyListeners();
    }

    public static void addListener(Listener l) { if (!listeners.contains(l)) listeners.add(l); }
    public static void removeListener(Listener l) { listeners.remove(l); }
    private static void notifyListeners() { main.post(() -> { for (Listener l : new ArrayList<>(listeners)) l.onSaveUpdate(); }); }

    /** Starts a background save if one isn't running. Returns false if it can't start. */
    public static synchronized boolean start(Context ctx) {
        if (running) return false;
        Context c = ctx.getApplicationContext();
        Prefs prefs = new Prefs(c);
        if (!Net.online(c)) { message = "No connection right now."; notifyListeners(); return false; }
        if (prefs.wifiOnly() && !Net.wifi(c)) { message = "Connect to Wi-Fi to save (Wi-Fi only is on)."; notifyListeners(); return false; }
        running = true; done = 0; total = 0; message = "Finding videos and images…";
        notifyListeners();
        worker.execute(() -> {
            try {
                int added = saveBatch(c, prefs);
                prefs.lastSavedAt(System.currentTimeMillis());
                message = added == 0 ? "Nothing new saved. Try again later." : "Saved " + added + " new items.";
            } catch (Exception e) {
                message = "Saving stopped (" + e.getMessage() + "). What was saved is kept.";
            } finally {
                running = false;
                notifyListeners();
            }
        });
        return true;
    }

    private static int saveBatch(Context c, Prefs prefs) throws Exception {
        long cap = (long) prefs.capMB() << 20;
        int wantV = prefs.keepVideos(), wantI = prefs.keepImages();
        List<Item> old = readAll(c);
        Set<String> skip = new HashSet<>();
        for (Item i : old) skip.add(i.key);

        List<Item> plan = new ArrayList<>();
        plan.addAll(find("video", wantV, skip));
        plan.addAll(find("image", wantI, skip));
        total = plan.size();
        notifyListeners();

        // Videos may use up to three quarters of the cap; images get the rest.
        long videoBudget = cap * 3 / 4;
        long budget = videoBudget;
        boolean imagesStarted = false;
        List<Item> fresh = new ArrayList<>();
        File d = dir(c);
        for (Item it : plan) {
            if (!it.isVideo() && !imagesStarted) {
                imagesStarted = true;
                budget = cap - (videoBudget - budget);
            }
            if (budget <= 0) { done++; continue; }
            try {
                File f = new File(d, it.key + (it.isVideo() ? ext(it.uri, "webm") : ".jpg"));
                long size = download(it.uri, f, Math.min(MAX_FILE, budget));
                if (size <= 0) continue;
                long extra = 0;
                if (it.isVideo() && it.thumb != null) {
                    File t = new File(d, it.key + "_t.jpg");
                    long ts = download(it.thumb, t, 2L << 20);
                    if (ts > 0) { it.localThumb = Uri.fromFile(t).toString(); extra = ts; }
                }
                it.localUri = Uri.fromFile(f).toString();
                it.bytes = size + extra;
                it.savedAt = System.currentTimeMillis();
                budget -= it.bytes;
                fresh.add(it);
            } catch (Exception ignored) {
                // skip this item
            } finally {
                done++;
                notifyListeners();
            }
        }

        // Newest first; keep within the counts and the storage cap, delete the rest.
        synchronized (Offline.class) {
            List<Item> all = new ArrayList<>(fresh);
            all.addAll(old);
            List<Item> keep = new ArrayList<>();
            long used = 0;
            int v = 0, im = 0;
            for (Item it : all) {
                boolean fits = used + it.bytes <= cap && (it.isVideo() ? v < wantV : im < wantI);
                if (fits) { keep.add(it); used += it.bytes; if (it.isVideo()) v++; else im++; }
                else deleteFiles(it);
            }
            writeAll(c, keep);
        }
        return fresh.size();
    }

    private static List<Item> find(String type, int count, Set<String> skip) {
        List<Item> found = new ArrayList<>();
        List<String> topics = new ArrayList<>();
        Collections.addAll(topics, Commons.TOPICS);
        Collections.shuffle(topics);
        Random r = new Random();
        for (String t : topics) {
            if (found.size() >= count) break;
            try {
                Commons.Page p = "video".equals(type)
                    ? Commons.videos(t, r.nextInt(3) * 20, 20, 480, 60)
                    : Commons.images(t, r.nextInt(3) * 30, 30, 1080);
                for (Item it : p.items) {
                    if (found.size() >= count) break;
                    if (skip.add(it.key)) found.add(it);
                }
            } catch (Exception ignored) {}
        }
        return found;
    }

    private static String ext(String url, String def) {
        int q = url.indexOf('?');
        String u = q >= 0 ? url.substring(0, q) : url;
        int dot = u.lastIndexOf('.');
        String e = dot >= 0 ? u.substring(dot + 1).toLowerCase() : "";
        return "." + (e.matches("[a-z0-9]{2,4}") ? e : def);
    }

    /** Downloads to f; returns bytes, or -1 if the file would be over maxBytes. */
    private static long download(String url, File f, long maxBytes) throws Exception {
        HttpURLConnection conn = Commons.open(url);
        File tmp = new File(f.getPath() + ".part");
        try {
            if (conn.getResponseCode() != 200) return -1;
            long len = conn.getContentLengthLong();
            if (len > maxBytes) return -1;
            long n = 0;
            try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[65536];
                int k;
                while ((k = in.read(buf)) > 0) {
                    n += k;
                    if (n > maxBytes) { out.close(); tmp.delete(); return -1; }
                    out.write(buf, 0, k);
                }
            }
            if (!tmp.renameTo(f)) return -1;
            return n;
        } finally {
            conn.disconnect();
            if (tmp.exists()) tmp.delete();
        }
    }

    private static void deleteFiles(Item it) {
        for (String u : new String[]{it.localUri, it.localThumb}) {
            if (u != null) new File(Uri.parse(u).getPath()).delete();
        }
    }
}
