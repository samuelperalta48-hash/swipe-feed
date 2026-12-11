package org.samuel.swipefeed;

import android.content.Context;
import android.graphics.drawable.GradientDrawable;
import android.widget.TextView;

final class Ui {
    static final int BG = 0xFF000000, SURFACE = 0xFF15151B, SURFACE2 = 0xFF24242D, TEXT = 0xFFFFFFFF,
        DIM = 0xFFA6A6B3, ACCENT = 0xFFFF3B6B, ACCENT2 = 0xFF8A3BFF, CHIP = 0xC014141A;

    static int dp(Context c, float v) { return Math.round(v * c.getResources().getDisplayMetrics().density); }

    static GradientDrawable round(int color, float radiusPx) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(radiusPx);
        return g;
    }

    static TextView text(Context c, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        return t;
    }

    static void shadow(TextView t) { t.setShadowLayer(6f, 0f, 1f, 0xD0000000); }
}
