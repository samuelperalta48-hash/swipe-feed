package org.samuel.swipefeed;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;

public final class Net {
    private Net() {}

    private static NetworkCapabilities caps(Context c) {
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return null;
        Network n = cm.getActiveNetwork();
        return n == null ? null : cm.getNetworkCapabilities(n);
    }

    public static boolean online(Context c) {
        NetworkCapabilities nc = caps(c);
        return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    public static boolean wifi(Context c) {
        NetworkCapabilities nc = caps(c);
        return nc != null && (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
            || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }
}
