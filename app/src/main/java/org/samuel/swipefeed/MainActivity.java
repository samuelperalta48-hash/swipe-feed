package org.samuel.swipefeed;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.graphics.Matrix;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.TextureView;
import android.view.View;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.VideoSize;
import androidx.media3.database.StandaloneDatabaseProvider;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.cache.CacheDataSource;
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor;
import androidx.media3.datasource.cache.SimpleCache;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;
import androidx.recyclerview.widget.RecyclerView;
import androidx.viewpager2.widget.ViewPager2;

import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity implements FeedAdapter.Callbacks, Offline.Listener {
    private static final long AUTO_SAVE_EVERY = 12L * 60 * 60 * 1000;
    private static SimpleCache videoCache; // streaming cache, capped at 100 MB

    /** One feed (Videos or Images) and where its next page comes from. */
    private static class Feed {
        final String type;
        FeedAdapter adapter;
        String query = "";
        boolean saved;
        int position;
        boolean loading, started;
        int gen, round;
        List<String> topics = new ArrayList<>();
        int topicIdx;
        final Map<String, Integer> offsets = new HashMap<>();
        final Set<String> exhausted = new HashSet<>();
        final Set<String> seen = new HashSet<>();
        Feed(String type) { this.type = type; }
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService net = Executors.newFixedThreadPool(2);
    private Prefs prefs;
    private ViewPager2 pager;
    private Feed videos, images, current;
    private TextView tabVideos, tabImages, status, chip;
    private Icon savedBtn, searchBtn;
    private LinearLayout topBar;
    private ExoPlayer player;
    private ProgressiveMediaSource.Factory httpSource, fileSource;
    private FeedAdapter.Holder bound;
    private boolean userPaused, resumed;
    private ConnectivityManager.NetworkCallback netCb;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = new Prefs(this);
        FeedAdapter.muted = prefs.muted();
        edgeToEdge();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Ui.BG);
        pager = new ViewPager2(this);
        pager.setOrientation(ViewPager2.ORIENTATION_VERTICAL);
        pager.setOffscreenPageLimit(1);
        root.addView(pager, new FrameLayout.LayoutParams(-1, -1));

        status = Ui.text(this, 16, Ui.DIM, false);
        status.setGravity(Gravity.CENTER);
        int p = Ui.dp(this, 32);
        status.setPadding(p, p, p, p);
        status.setVisibility(View.GONE);
        status.setOnClickListener(v -> onStatusTap());
        root.addView(status, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER));

        root.addView(buildTopBar(), new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        setContentView(root);

        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top = insets.getSystemWindowInsetTop();
            int bottom = insets.getSystemWindowInsetBottom();
            topBar.setPadding(Ui.dp(this, 12), top + Ui.dp(this, 8), Ui.dp(this, 12), 0);
            if (FeedAdapter.bottomInset != bottom) {
                FeedAdapter.bottomInset = bottom;
                if (current != null) current.adapter.notifyDataSetChanged();
            }
            return insets;
        });

        setupPlayer();
        videos = new Feed("video");
        images = new Feed("image");
        videos.adapter = new FeedAdapter(true, this);
        images.adapter = new FeedAdapter(false, this);

        pager.registerOnPageChangeCallback(new ViewPager2.OnPageChangeCallback() {
            @Override public void onPageSelected(int position) {
                if (current == null) return;
                current.position = position;
                userPaused = false;
                if (position >= current.adapter.items.size() - 4) loadMore(current);
                if (current == videos) playAt(position, 0);
            }
        });

        switchTo(videos);
        Offline.addListener(this);
        listenForNetwork();
        main.postDelayed(progressTick, 250);
    }

    // ---------- UI ----------

    private void edgeToEdge() {
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private View buildTopBar() {
        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.VERTICAL);
        topBar.setGravity(Gravity.CENTER_HORIZONTAL);

        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        int ib = Ui.dp(this, 40);

        searchBtn = iconButton(Icon.SEARCH);
        searchBtn.setOnClickListener(v -> openSearch());
        LinearLayout left = new LinearLayout(this);
        left.addView(searchBtn, new LinearLayout.LayoutParams(ib, ib));
        row.addView(left, new LinearLayout.LayoutParams(0, -2, 1));

        LinearLayout seg = new LinearLayout(this);
        seg.setBackground(Ui.round(Ui.CHIP, Ui.dp(this, 24)));
        int sp = Ui.dp(this, 4);
        seg.setPadding(sp, sp, sp, sp);
        tabVideos = tab("Videos");
        tabImages = tab("Images");
        tabVideos.setOnClickListener(v -> switchTo(videos));
        tabImages.setOnClickListener(v -> switchTo(images));
        seg.addView(tabVideos);
        seg.addView(tabImages);
        row.addView(seg);

        LinearLayout right = new LinearLayout(this);
        right.setGravity(Gravity.END);
        savedBtn = iconButton(Icon.SAVED);
        savedBtn.setOnClickListener(v -> {
            prefs.savedOnly(!prefs.savedOnly());
            Toast.makeText(this, prefs.savedOnly() ? "Showing saved items" : "Showing online feed", Toast.LENGTH_SHORT).show();
            applySourceMode();
        });
        Icon settings = iconButton(Icon.SETTINGS);
        settings.setOnClickListener(v -> startActivity(new Intent(this, SettingsActivity.class)));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ib, ib);
        lp.leftMargin = Ui.dp(this, 6);
        right.addView(savedBtn, new LinearLayout.LayoutParams(ib, ib));
        right.addView(settings, lp);
        row.addView(right, new LinearLayout.LayoutParams(0, -2, 1));
        topBar.addView(row, new LinearLayout.LayoutParams(-1, -2));

        chip = Ui.text(this, 13, Ui.TEXT, false);
        chip.setBackground(Ui.round(Ui.CHIP, Ui.dp(this, 14)));
        chip.setPadding(Ui.dp(this, 12), Ui.dp(this, 6), Ui.dp(this, 12), Ui.dp(this, 6));
        chip.setVisibility(View.GONE);
        chip.setOnClickListener(v -> {
            if (current != null && !current.saved && !current.query.isEmpty()) setQuery(current, "");
        });
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(-2, -2);
        cp.topMargin = Ui.dp(this, 10);
        topBar.addView(chip, cp);
        return topBar;
    }

    private Icon iconButton(int kind) {
        Icon i = new Icon(this, kind);
        i.setBackground(Ui.round(Ui.CHIP, Ui.dp(this, 20)));
        return i;
    }

    private TextView tab(String label) {
        TextView t = Ui.text(this, 15, Ui.DIM, true);
        t.setText(label);
        t.setPadding(Ui.dp(this, 18), Ui.dp(this, 9), Ui.dp(this, 18), Ui.dp(this, 9));
        return t;
    }

    private void styleTabs() {
        boolean v = current == videos;
        tabVideos.setBackground(v ? Ui.round(Ui.ACCENT, Ui.dp(this, 20)) : null);
        tabImages.setBackground(!v ? Ui.round(Ui.ACCENT, Ui.dp(this, 20)) : null);
        tabVideos.setTextColor(v ? Ui.TEXT : Ui.DIM);
        tabImages.setTextColor(!v ? Ui.TEXT : Ui.DIM);
        savedBtn.setBackground(Ui.round(current.saved ? Ui.ACCENT2 : Ui.CHIP, Ui.dp(this, 20)));
        searchBtn.setAlpha(current.saved ? 0.35f : 1f);
        if (current.saved) {
            chip.setText(prefs.savedOnly() ? "Saved on this phone" : "No connection: showing saved");
            chip.setVisibility(View.VISIBLE);
        } else if (!current.query.isEmpty()) {
            chip.setText("“" + current.query + "”   ✕");
            chip.setVisibility(View.VISIBLE);
        } else chip.setVisibility(View.GONE);
    }

    private void showStatus(String msg) {
        status.setText(msg);
        status.setVisibility(msg == null ? View.GONE : View.VISIBLE);
    }

    private void updateStatus() {
        Feed f = current;
        if (!f.adapter.items.isEmpty()) { showStatus(null); return; }
        if (f.loading) showStatus("Loading…");
        else if (f.saved) showStatus("No saved " + (f == videos ? "videos" : "images") + " yet.\n\nOn Wi-Fi, open Settings (gear, top right) and tap Save a batch now. Then you can swipe here with no connection.");
        else showStatus("Nothing loaded. Tap to try again.");
    }

    private void onStatusTap() {
        if (current.saved) startActivity(new Intent(this, SettingsActivity.class));
        else resetFeed(current);
    }

    // ---------- feeds ----------

    private void switchTo(Feed f) {
        if (current == f) return;
        if (current != null) current.position = pager.getCurrentItem();
        current = f;
        if (f == images && player != null) { player.pause(); unbind(); }
        boolean wantSaved = wantSaved();
        if (!f.started || f.saved != wantSaved) { f.saved = wantSaved; resetFeedState(f); }
        pager.setAdapter(f.adapter);
        pager.setCurrentItem(Math.min(f.position, Math.max(0, f.adapter.items.size() - 1)), false);
        if (!f.started) { f.started = true; loadMore(f); }
        styleTabs();
        updateStatus();
        if (f == videos) playAt(pager.getCurrentItem(), 0);
    }

    private boolean wantSaved() { return prefs.savedOnly() || !Net.online(this); }

    private void applySourceMode() {
        boolean want = wantSaved();
        for (Feed f : new Feed[]{videos, images}) {
            if (f.started && f.saved != want) { f.saved = want; resetFeed(f); }
        }
        styleTabs();
    }

    private void resetFeedState(Feed f) {
        f.gen++;
        f.loading = false;
        f.round = 0;
        f.position = 0;
        f.topics = new ArrayList<>();
        if (f.query.isEmpty()) { Collections.addAll(f.topics, Commons.TOPICS); Collections.shuffle(f.topics); }
        else f.topics.add(f.query);
        f.topicIdx = 0;
        f.offsets.clear();
        f.exhausted.clear();
        f.seen.clear();
        int n = f.adapter.items.size();
        f.adapter.items.clear();
        if (n > 0) f.adapter.notifyDataSetChanged();
    }

    private void resetFeed(Feed f) {
        if (f == current) unbind();
        resetFeedState(f);
        f.started = true;
        if (f == current) pager.setCurrentItem(0, false);
        loadMore(f);
        if (f == current) { updateStatus(); styleTabs(); }
    }

    private void setQuery(Feed f, String q) {
        f.query = q.trim();
        resetFeed(f);
    }

    private void loadMore(Feed f) {
        if (f.saved) {
            List<Item> pool = Offline.load(this, f.type);
            if (!pool.isEmpty()) {
                Collections.shuffle(pool);
                int start = f.adapter.items.size();
                f.adapter.items.addAll(pool);
                f.adapter.notifyItemRangeInserted(start, pool.size());
                f.round++;
                if (start == 0 && f == current) main.post(() -> { if (f == videos && current == videos) playAt(pager.getCurrentItem(), 0); });
            }
            if (f == current) updateStatus();
            return;
        }
        if (f.loading) return;
        f.loading = true;
        final int gen = f.gen;
        if (f == current) updateStatus();
        net.execute(() -> {
            List<Item> got = new ArrayList<>();
            String error = null;
            for (int round = 0; round < 5 && got.size() < 3; round++) {
                String topic = nextTopic(f);
                if (topic == null) break;
                int offset = f.offsets.containsKey(topic) ? f.offsets.get(topic) : 0;
                try {
                    Commons.Page page = f == videos
                        ? Commons.videos(topic, offset, 20, 720, 240)
                        : Commons.images(topic, offset, 30, 1080);
                    if (page.nextOffset > 0) f.offsets.put(topic, page.nextOffset); else f.exhausted.add(topic);
                    f.topicIdx++;
                    for (Item it : page.items) if (f.seen.add(it.key)) got.add(it);
                } catch (Exception e) {
                    error = e.getMessage();
                    break;
                }
            }
            final String err = error;
            main.post(() -> {
                if (gen != f.gen) return;
                f.loading = false;
                if (!got.isEmpty()) {
                    int start = f.adapter.items.size();
                    f.adapter.items.addAll(got);
                    f.adapter.notifyItemRangeInserted(start, got.size());
                    if (start == 0 && f == videos && current == videos) playAt(pager.getCurrentItem(), 0);
                } else if (err != null && f == current) {
                    Toast.makeText(this, Net.online(this) ? "Couldn't load: " + err : "No connection", Toast.LENGTH_SHORT).show();
                }
                if (f == current) updateStatus();
            });
        });
    }

    private String nextTopic(Feed f) {
        int n = f.topics.size();
        for (int i = 0; i < n; i++) {
            String t = f.topics.get(f.topicIdx % n);
            if (!f.exhausted.contains(t)) return t;
            f.topicIdx++;
        }
        return null;
    }

    private void openSearch() {
        if (current.saved) {
            Toast.makeText(this, "Search needs a connection and the online feed", Toast.LENGTH_SHORT).show();
            return;
        }
        EditText input = new EditText(this);
        input.setHint("e.g. waves, birds, fireworks");
        input.setText(current.query);
        input.setSingleLine(true);
        input.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        FrameLayout box = new FrameLayout(this);
        int pad = Ui.dp(this, 20);
        box.setPadding(pad, Ui.dp(this, 8), pad, 0);
        box.addView(input);
        Feed f = current;
        AlertDialog d = new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setTitle("Search Wikimedia Commons")
            .setView(box)
            .setPositiveButton("Search", (dlg, w) -> setQuery(f, input.getText().toString()))
            .setNeutralButton("Mix (default)", (dlg, w) -> setQuery(f, ""))
            .setNegativeButton("Cancel", null)
            .create();
        input.setOnEditorActionListener((v, a, e) -> { setQuery(f, input.getText().toString()); d.dismiss(); return true; });
        d.show();
    }

    // ---------- video ----------

    private void setupPlayer() {
        if (videoCache == null) {
            videoCache = new SimpleCache(new File(getCacheDir(), "video"),
                new LeastRecentlyUsedCacheEvictor(100L << 20), new StandaloneDatabaseProvider(getApplicationContext()));
        }
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
            .setUserAgent(Commons.UA)
            .setAllowCrossProtocolRedirects(true);
        CacheDataSource.Factory cached = new CacheDataSource.Factory()
            .setCache(videoCache)
            .setUpstreamDataSourceFactory(http)
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR);
        httpSource = new ProgressiveMediaSource.Factory(cached);
        fileSource = new ProgressiveMediaSource.Factory(new DefaultDataSource.Factory(this));

        player = new ExoPlayer.Builder(this).build();
        player.setRepeatMode(Player.REPEAT_MODE_ONE);
        player.setVolume(FeedAdapter.muted ? 0f : 1f);
        player.addListener(new Player.Listener() {
            @Override public void onRenderedFirstFrame() {
                if (bound != null) bound.image.setVisibility(View.INVISIBLE);
            }
            @Override public void onVideoSizeChanged(VideoSize vs) {
                if (bound != null) crop(bound.texture, vs.width, (int) (vs.height / Math.max(0.01f, vs.pixelWidthHeightRatio)));
            }
            @Override public void onPlaybackStateChanged(int state) {
                if (bound != null) bound.spinner.setVisibility(state == Player.STATE_BUFFERING ? View.VISIBLE : View.GONE);
            }
            @Override public void onPlayerError(PlaybackException error) {
                if (bound != null) bound.spinner.setVisibility(View.GONE);
                Toast.makeText(MainActivity.this, "This video won't play. Swipe to the next.", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void crop(TextureView tv, int vw, int vh) {
        if (tv == null || vw <= 0 || vh <= 0) return;
        float w = tv.getWidth(), h = tv.getHeight();
        if (w <= 0 || h <= 0) { tv.post(() -> crop(tv, vw, vh)); return; }
        float scale = Math.max(w / vw, h / vh);
        Matrix m = new Matrix();
        m.setScale(vw * scale / w, vh * scale / h, w / 2f, h / 2f);
        tv.setTransform(m);
    }

    private void playAt(int pos, int tries) {
        if (current != videos || pos < 0 || pos >= videos.adapter.items.size()) return;
        RecyclerView rv = (RecyclerView) pager.getChildAt(0);
        RecyclerView.ViewHolder vh = rv.findViewHolderForAdapterPosition(pos);
        if (!(vh instanceof FeedAdapter.Holder)) {
            if (tries < 10) main.postDelayed(() -> playAt(pos, tries + 1), 50);
            return;
        }
        FeedAdapter.Holder h = (FeedAdapter.Holder) vh;
        if (bound == h && h.item != null && player.getCurrentMediaItem() != null
            && h.item.playUri().equals(String.valueOf(player.getCurrentMediaItem().localConfiguration == null ? "" : player.getCurrentMediaItem().localConfiguration.uri))) {
            player.setPlayWhenReady(resumed && !userPaused);
            return;
        }
        unbind();
        bound = h;
        h.image.setVisibility(View.VISIBLE);
        h.play.setVisibility(View.GONE);
        Item it = h.item;
        player.setVideoTextureView(h.texture);
        Uri uri = Uri.parse(it.playUri());
        MediaSource src = ("file".equals(uri.getScheme()) ? fileSource : httpSource).createMediaSource(MediaItem.fromUri(uri));
        player.setMediaSource(src);
        player.prepare();
        player.setPlayWhenReady(resumed && !userPaused);
    }

    private void unbind() {
        if (bound != null) {
            bound.image.setVisibility(View.VISIBLE);
            bound.spinner.setVisibility(View.GONE);
            bound.progress.setScaleX(0f);
            if (player != null) player.clearVideoTextureView(bound.texture);
            bound = null;
        }
        if (player != null) player.stop();
    }

    private final Runnable progressTick = new Runnable() {
        @Override public void run() {
            if (bound != null && player != null) {
                long d = player.getDuration();
                if (d > 0) bound.progress.setScaleX(Math.min(1f, player.getCurrentPosition() / (float) d));
            }
            main.postDelayed(this, 250);
        }
    };

    // ---------- callbacks ----------

    @Override public void onTap(FeedAdapter.Holder h, int position) {
        if (h.texture != null) {
            if (bound != h) { playAt(position, 0); return; }
            userPaused = !userPaused;
            player.setPlayWhenReady(!userPaused);
            h.play.setVisibility(userPaused ? View.VISIBLE : View.GONE);
        } else {
            h.image.setScaleType(h.image.getScaleType() == ImageView.ScaleType.CENTER_CROP
                ? ImageView.ScaleType.FIT_CENTER : ImageView.ScaleType.CENTER_CROP);
        }
    }

    @Override public void onCredit(Item item) {
        if (item.pageUrl == null) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(item.pageUrl))); } catch (Exception ignored) {}
    }

    @Override public void onMute() {
        FeedAdapter.muted = !FeedAdapter.muted;
        prefs.muted(FeedAdapter.muted);
        player.setVolume(FeedAdapter.muted ? 0f : 1f);
        RecyclerView rv = (RecyclerView) pager.getChildAt(0);
        for (int i = 0; i < rv.getChildCount(); i++) {
            RecyclerView.ViewHolder vh = rv.getChildViewHolder(rv.getChildAt(i));
            if (vh instanceof FeedAdapter.Holder && ((FeedAdapter.Holder) vh).mute != null)
                ((FeedAdapter.Holder) vh).mute.setKind(FeedAdapter.muted ? Icon.MUTED : Icon.SOUND);
        }
    }

    @Override public void onRecycled(FeedAdapter.Holder h) { if (h == bound) unbind(); }

    @Override public void onSaveUpdate() {
        if (!Offline.running) {
            for (Feed f : new Feed[]{videos, images}) if (f.saved && f.adapter.items.isEmpty()) loadMore(f);
        }
    }

    private void listenForNetwork() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return;
        netCb = new ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(Network n) { main.postDelayed(MainActivity.this::applySourceMode, 500); }
            @Override public void onLost(Network n) { main.postDelayed(MainActivity.this::applySourceMode, 500); }
        };
        try { cm.registerDefaultNetworkCallback(netCb); } catch (Exception ignored) {}
    }

    private void maybeAutoSave() {
        if (!prefs.autoRefresh() || Offline.running || !Net.wifi(this)) return;
        boolean empty = Offline.load(this, "video").isEmpty() && Offline.load(this, "image").isEmpty();
        if (empty || System.currentTimeMillis() - prefs.lastSavedAt() > AUTO_SAVE_EVERY) Offline.start(this);
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        applySourceMode();
        if (current == videos) playAt(pager.getCurrentItem(), 0);
        maybeAutoSave();
    }

    @Override protected void onPause() {
        super.onPause();
        resumed = false;
        if (player != null) player.setPlayWhenReady(false);
    }

    @Override protected void onDestroy() {
        super.onDestroy();
        Offline.removeListener(this);
        main.removeCallbacksAndMessages(null);
        if (netCb != null) {
            try { ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).unregisterNetworkCallback(netCb); } catch (Exception ignored) {}
        }
        if (player != null) { player.release(); player = null; }
    }
}
