package org.samuel.swipefeed;

import android.content.Context;
import android.content.SharedPreferences;

public final class Prefs {
    private final SharedPreferences p;
    public Prefs(Context c) { p = c.getSharedPreferences("swipefeed", Context.MODE_PRIVATE); }

    public boolean muted() { return p.getBoolean("muted", false); }
    public void muted(boolean v) { p.edit().putBoolean("muted", v).apply(); }
    public boolean savedOnly() { return p.getBoolean("savedOnly", false); }
    public void savedOnly(boolean v) { p.edit().putBoolean("savedOnly", v).apply(); }
    public boolean wifiOnly() { return p.getBoolean("wifiOnly", true); }
    public void wifiOnly(boolean v) { p.edit().putBoolean("wifiOnly", v).apply(); }
    public boolean autoRefresh() { return p.getBoolean("autoRefresh", true); }
    public void autoRefresh(boolean v) { p.edit().putBoolean("autoRefresh", v).apply(); }
    public int capMB() { return p.getInt("capMB", 500); }
    public void capMB(int v) { p.edit().putInt("capMB", v).apply(); }
    public int keepVideos() { return p.getInt("keepVideos", 20); }
    public void keepVideos(int v) { p.edit().putInt("keepVideos", v).apply(); }
    public int keepImages() { return p.getInt("keepImages", 60); }
    public void keepImages(int v) { p.edit().putInt("keepImages", v).apply(); }
    public long lastSavedAt() { return p.getLong("lastSavedAt", 0); }
    public void lastSavedAt(long v) { p.edit().putLong("lastSavedAt", v).apply(); }
}
