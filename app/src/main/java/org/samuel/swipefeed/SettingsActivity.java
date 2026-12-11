package org.samuel.swipefeed;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

import java.text.DateFormat;
import java.util.Date;

public class SettingsActivity extends Activity implements Offline.Listener {
    private Prefs prefs;
    private TextView counts, saveMsg, saveBtn;
    private ProgressBar bar;
    private LinearLayout list;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = new Prefs(this);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        int p = Ui.dp(this, 20);
        list.setPadding(p, p, p, p);
        scroll.addView(list);
        setContentView(scroll);
        scroll.setOnApplyWindowInsetsListener((v, in) -> {
            list.setPadding(p, in.getSystemWindowInsetTop() + p, p, in.getSystemWindowInsetBottom() + p);
            return in;
        });

        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView back = Ui.text(this, 22, Ui.TEXT, true);
        back.setText("‹");
        back.setPadding(0, 0, Ui.dp(this, 14), 0);
        back.setOnClickListener(v -> finish());
        TextView title = Ui.text(this, 22, Ui.TEXT, true);
        title.setText("Settings");
        head.addView(back);
        head.addView(title);
        list.addView(head);

        section("Saved for offline");
        LinearLayout card = card();
        counts = Ui.text(this, 15, Ui.TEXT, false);
        card.addView(counts);
        saveMsg = Ui.text(this, 13, Ui.DIM, false);
        saveMsg.setPadding(0, Ui.dp(this, 6), 0, 0);
        card.addView(saveMsg);
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setVisibility(View.GONE);
        card.addView(bar, new LinearLayout.LayoutParams(-1, Ui.dp(this, 16)));
        saveBtn = button("Save a batch now", Ui.ACCENT);
        saveBtn.setOnClickListener(v -> Offline.start(this));
        card.addView(saveBtn, btnLp());
        TextView clear = button("Delete saved items", Ui.SURFACE2);
        clear.setOnClickListener(v -> new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setTitle("Delete saved items?")
            .setMessage("This frees the space they use. You can save a new batch later on Wi-Fi.")
            .setPositiveButton("Delete", (d, w) -> {
                if (Offline.running) { saveMsg.setText("Wait for the save to finish, then delete."); return; }
                Offline.clear(this);
            })
            .setNegativeButton("Cancel", null).show());
        card.addView(clear, btnLp());

        section("Storage");
        choice("Space for saved items", new int[]{250, 500, 1000}, new String[]{"250 MB", "500 MB", "1 GB"},
            prefs.capMB(), v -> prefs.capMB(v));
        choice("Videos to keep", new int[]{10, 20, 40}, new String[]{"10", "20", "40"},
            prefs.keepVideos(), v -> prefs.keepVideos(v));
        choice("Images to keep", new int[]{30, 60, 120}, new String[]{"30", "60", "120"},
            prefs.keepImages(), v -> prefs.keepImages(v));

        section("When to save");
        toggle("Wi-Fi only", "Never use mobile data for saving", prefs.wifiOnly(), v -> prefs.wifiOnly(v));
        toggle("Refresh automatically", "On Wi-Fi, swap in a fresh batch about twice a day when the app is open", prefs.autoRefresh(), v -> prefs.autoRefresh(v));
        toggle("Show only saved items", "Use the saved batch even when you're online", prefs.savedOnly(), v -> prefs.savedOnly(v));

        section("About");
        LinearLayout about = card();
        TextView a = Ui.text(this, 14, Ui.DIM, false);
        a.setText("Videos and images come from Wikimedia Commons, free media shared by its authors. "
            + "Each item shows its author and license; tap the credit to open its page.\n\nSaved videos are 480p to keep them small.");
        about.addView(a);
        TextView link = Ui.text(this, 14, Ui.ACCENT, true);
        link.setText("commons.wikimedia.org ›");
        link.setPadding(0, Ui.dp(this, 10), 0, 0);
        link.setOnClickListener(v -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://commons.wikimedia.org/"))); } catch (Exception ignored) {}
        });
        about.addView(link);
        TextView ver = Ui.text(this, 12, Ui.DIM, false);
        try { ver.setText("Version " + getPackageManager().getPackageInfo(getPackageName(), 0).versionName); } catch (Exception ignored) {}
        ver.setPadding(0, Ui.dp(this, 10), 0, 0);
        about.addView(ver);
    }

    @Override protected void onResume() { super.onResume(); Offline.addListener(this); refresh(); }
    @Override protected void onPause() { super.onPause(); Offline.removeListener(this); }
    @Override public void onSaveUpdate() { refresh(); }

    private void refresh() {
        int v = Offline.load(this, "video").size(), i = Offline.load(this, "image").size();
        long mb = Math.round(Offline.sizeBytes(this) / 1048576.0);
        counts.setText(v + " videos, " + i + " images · " + mb + " MB of " + prefs.capMB() + " MB");
        String msg = Offline.message;
        if (!Offline.running && (msg == null || msg.isEmpty())) {
            long t = prefs.lastSavedAt();
            msg = t == 0 ? "Nothing saved yet." : "Last saved " + DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(new Date(t));
        }
        saveMsg.setText(msg);
        bar.setVisibility(Offline.running ? View.VISIBLE : View.GONE);
        bar.setMax(Math.max(1, Offline.total));
        bar.setProgress(Offline.done);
        saveBtn.setEnabled(!Offline.running);
        saveBtn.setAlpha(Offline.running ? 0.5f : 1f);
        saveBtn.setText(Offline.running ? "Saving…" : "Save a batch now");
        if (Offline.running) list.postDelayed(this::refreshIfRunning, 700);
    }

    private void refreshIfRunning() { if (Offline.running && !isFinishing()) refresh(); }

    // ---------- small builders ----------

    private interface IntSet { void set(int v); }
    private interface BoolSet { void set(boolean v); }

    private void section(String s) {
        TextView t = Ui.text(this, 13, Ui.DIM, true);
        t.setText(s.toUpperCase());
        t.setPadding(Ui.dp(this, 4), Ui.dp(this, 24), 0, Ui.dp(this, 8));
        list.addView(t);
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(Ui.round(Ui.SURFACE, Ui.dp(this, 16)));
        int p = Ui.dp(this, 16);
        c.setPadding(p, p, p, p);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = Ui.dp(this, 10);
        list.addView(c, lp);
        return c;
    }

    private TextView button(String label, int color) {
        TextView t = Ui.text(this, 15, Ui.TEXT, true);
        t.setText(label);
        t.setGravity(Gravity.CENTER);
        t.setBackground(Ui.round(color, Ui.dp(this, 12)));
        t.setPadding(0, Ui.dp(this, 12), 0, Ui.dp(this, 12));
        return t;
    }

    private LinearLayout.LayoutParams btnLp() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = Ui.dp(this, 12);
        return lp;
    }

    private void choice(String label, int[] values, String[] names, int current, IntSet setter) {
        LinearLayout c = card();
        TextView t = Ui.text(this, 15, Ui.TEXT, false);
        t.setText(label);
        c.addView(t);
        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, Ui.dp(this, 10), 0, 0);
        TextView[] opts = new TextView[values.length];
        for (int i = 0; i < values.length; i++) {
            final int idx = i;
            TextView o = Ui.text(this, 14, Ui.TEXT, true);
            o.setText(names[i]);
            o.setGravity(Gravity.CENTER);
            o.setPadding(0, Ui.dp(this, 9), 0, Ui.dp(this, 9));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1);
            if (i > 0) lp.leftMargin = Ui.dp(this, 8);
            row.addView(o, lp);
            opts[i] = o;
            o.setOnClickListener(v -> {
                setter.set(values[idx]);
                paint(opts, idx);
                refresh();
            });
        }
        int sel = 0;
        for (int i = 0; i < values.length; i++) if (values[i] == current) sel = i;
        paint(opts, sel);
        c.addView(row);
    }

    private void paint(TextView[] opts, int sel) {
        for (int i = 0; i < opts.length; i++) {
            opts[i].setBackground(Ui.round(i == sel ? Ui.ACCENT : Ui.SURFACE2, Ui.dp(this, 10)));
            opts[i].setTextColor(i == sel ? Ui.TEXT : Ui.DIM);
        }
    }

    private void toggle(String label, String sub, boolean on, BoolSet setter) {
        LinearLayout c = card();
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        TextView t = Ui.text(this, 15, Ui.TEXT, false);
        t.setText(label);
        TextView s = Ui.text(this, 13, Ui.DIM, false);
        s.setText(sub);
        texts.addView(t);
        texts.addView(s);
        row.addView(texts, new LinearLayout.LayoutParams(0, -2, 1));
        Switch sw = new Switch(this);
        sw.setChecked(on);
        sw.setOnCheckedChangeListener((v, checked) -> setter.set(checked));
        row.addView(sw);
        c.addView(row);
    }
}
