package org.samuel.swipefeed;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.LruCache;
import android.widget.ImageView;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.Arrays;
import java.util.Comparator;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Small image loader: memory cache, disk cache (capped at 60 MB), downsampled decode. */
public final class ImageLoader {
    private static final long DISK_CAP = 60L << 20;
    private static ImageLoader instance;
    private final LruCache<String, Bitmap> mem;
    private final File dir;
    private final ExecutorService pool = Executors.newFixedThreadPool(3);
    private final Handler main = new Handler(Looper.getMainLooper());

    public static synchronized ImageLoader get(Context c) {
        if (instance == null) instance = new ImageLoader(c.getApplicationContext());
        return instance;
    }

    private ImageLoader(Context c) {
        int kb = (int) (Runtime.getRuntime().maxMemory() / 1024 / 8);
        mem = new LruCache<String, Bitmap>(kb) {
            @Override protected int sizeOf(String k, Bitmap b) { return b.getByteCount() / 1024; }
        };
        dir = new File(c.getCacheDir(), "img");
        dir.mkdirs();
        pool.execute(this::trim);
    }

    public void load(ImageView iv, String url, int reqW, int reqH) {
        iv.setTag(url);
        if (url == null) { iv.setImageDrawable(null); return; }
        Bitmap hit = mem.get(url);
        if (hit != null) { iv.setImageBitmap(hit); return; }
        iv.setImageDrawable(null);
        pool.execute(() -> {
            Bitmap b = fetch(url, reqW, reqH);
            if (b != null) mem.put(url, b);
            main.post(() -> { if (url.equals(iv.getTag()) && b != null) iv.setImageBitmap(b); });
        });
    }

    private Bitmap fetch(String url, int reqW, int reqH) {
        try {
            File f;
            if (url.startsWith("file:")) f = new File(android.net.Uri.parse(url).getPath());
            else if (url.startsWith("/")) f = new File(url);
            else {
                f = new File(dir, Integer.toHexString(url.hashCode()) + "_" + url.length());
                if (!f.exists()) {
                    File tmp = new File(dir, f.getName() + ".tmp");
                    HttpURLConnection c = Commons.open(url);
                    try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                        byte[] buf = new byte[32768];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    } finally { c.disconnect(); }
                    if (!tmp.renameTo(f)) return null;
                } else {
                    f.setLastModified(System.currentTimeMillis());
                }
            }
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(f.getPath(), o);
            int s = 1;
            while (o.outWidth / (s * 2) >= reqW && o.outHeight / (s * 2) >= reqH) s *= 2;
            o = new BitmapFactory.Options();
            o.inSampleSize = s;
            return BitmapFactory.decodeFile(f.getPath(), o);
        } catch (Throwable t) {
            return null;
        }
    }

    private void trim() {
        File[] files = dir.listFiles();
        if (files == null) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified));
        long total = 0;
        for (File f : files) total += f.length();
        for (File f : files) {
            if (total <= DISK_CAP) break;
            total -= f.length();
            f.delete();
        }
    }
}
