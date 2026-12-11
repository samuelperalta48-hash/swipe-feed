package org.samuel.swipefeed;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;

/** Simple drawn icons, so the app needs no icon library. */
public class Icon extends View {
    public static final int SEARCH = 0, SETTINGS = 1, SAVED = 2, SOUND = 3, MUTED = 4, PLAY = 5;
    private int kind;
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();

    public Icon(Context c, int kind) {
        super(c);
        this.kind = kind;
        float d = getResources().getDisplayMetrics().density;
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2f * d);
        stroke.setStrokeCap(Paint.Cap.ROUND);
        stroke.setStrokeJoin(Paint.Join.ROUND);
        stroke.setColor(0xFFFFFFFF);
        fill.setColor(0xFFFFFFFF);
    }

    public void setKind(int k) { kind = k; invalidate(); }
    public void setColor(int c) { stroke.setColor(c); fill.setColor(c); invalidate(); }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        float s = Math.min(w, h) * 0.5f;      // icon box half-size
        float cx = w / 2f, cy = h / 2f;
        float u = s / 10f;                    // unit
        path.reset();
        switch (kind) {
            case SEARCH:
                c.drawCircle(cx - u, cy - u, 5.5f * u, stroke);
                c.drawLine(cx + 3f * u, cy + 3f * u, cx + 8f * u, cy + 8f * u, stroke);
                break;
            case SETTINGS:
                c.drawCircle(cx, cy, 3f * u, stroke);
                for (int i = 0; i < 8; i++) {
                    double a = Math.PI / 4 * i;
                    float x1 = cx + (float) Math.cos(a) * 5.5f * u, y1 = cy + (float) Math.sin(a) * 5.5f * u;
                    float x2 = cx + (float) Math.cos(a) * 8.5f * u, y2 = cy + (float) Math.sin(a) * 8.5f * u;
                    c.drawLine(x1, y1, x2, y2, stroke);
                }
                c.drawCircle(cx, cy, 6f * u, stroke);
                break;
            case SAVED: // arrow down into a tray
                c.drawLine(cx, cy - 8f * u, cx, cy + 3f * u, stroke);
                c.drawLine(cx - 4f * u, cy - 1f * u, cx, cy + 3f * u, stroke);
                c.drawLine(cx + 4f * u, cy - 1f * u, cx, cy + 3f * u, stroke);
                path.moveTo(cx - 8f * u, cy + 2f * u);
                path.lineTo(cx - 8f * u, cy + 8f * u);
                path.lineTo(cx + 8f * u, cy + 8f * u);
                path.lineTo(cx + 8f * u, cy + 2f * u);
                c.drawPath(path, stroke);
                break;
            case SOUND:
            case MUTED:
                path.moveTo(cx - 8f * u, cy - 3f * u);
                path.lineTo(cx - 4f * u, cy - 3f * u);
                path.lineTo(cx + 1f * u, cy - 8f * u);
                path.lineTo(cx + 1f * u, cy + 8f * u);
                path.lineTo(cx - 4f * u, cy + 3f * u);
                path.lineTo(cx - 8f * u, cy + 3f * u);
                path.close();
                c.drawPath(path, fill);
                if (kind == SOUND) {
                    RectF r1 = new RectF(cx - 2f * u, cy - 5f * u, cx + 8f * u, cy + 5f * u);
                    c.drawArc(r1, -50, 100, false, stroke);
                    RectF r2 = new RectF(cx - 5f * u, cy - 9f * u, cx + 11f * u, cy + 9f * u);
                    c.drawArc(r2, -50, 100, false, stroke);
                } else {
                    c.drawLine(cx + 4f * u, cy - 3.5f * u, cx + 10f * u, cy + 3.5f * u, stroke);
                    c.drawLine(cx + 10f * u, cy - 3.5f * u, cx + 4f * u, cy + 3.5f * u, stroke);
                }
                break;
            case PLAY:
                path.moveTo(cx - 6f * u, cy - 9f * u);
                path.lineTo(cx - 6f * u, cy + 9f * u);
                path.lineTo(cx + 9f * u, cy);
                path.close();
                c.drawPath(path, fill);
                break;
        }
    }
}
