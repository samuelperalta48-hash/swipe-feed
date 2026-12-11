package org.samuel.swipefeed;

import android.content.Context;
import android.view.Gravity;
import android.view.TextureView;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.ArrayList;
import java.util.List;

/** Full-screen pages for the vertical pager. */
public class FeedAdapter extends RecyclerView.Adapter<FeedAdapter.Holder> {
    public interface Callbacks {
        void onTap(Holder h, int position);
        void onCredit(Item item);
        void onMute();
        void onRecycled(Holder h);
    }

    final boolean video;
    final List<Item> items = new ArrayList<>();
    private final Callbacks cb;
    static int bottomInset;
    static boolean muted;

    FeedAdapter(boolean video, Callbacks cb) { this.video = video; this.cb = cb; }

    @Override public int getItemCount() { return items.size(); }

    @NonNull @Override public Holder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        return new Holder(parent.getContext(), video);
    }

    @Override public void onBindViewHolder(@NonNull Holder h, int position) {
        Item it = items.get(position);
        h.item = it;
        Context c = h.itemView.getContext();
        int w = c.getResources().getDisplayMetrics().widthPixels;
        int hh = c.getResources().getDisplayMetrics().heightPixels;
        h.image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        h.image.setVisibility(View.VISIBLE);
        ImageLoader.get(c).load(h.image, it.showThumb(), video ? w / 2 : w, video ? hh / 2 : hh);
        h.play.setVisibility(View.GONE);
        h.spinner.setVisibility(View.GONE);
        h.progress.setScaleX(0f);
        h.title.setText(it.title);
        h.title.setVisibility(it.title == null || it.title.isEmpty() ? View.GONE : View.VISIBLE);
        h.author.setText("By " + it.author);
        h.license.setText(it.license + "  ·  Wikimedia Commons ›" + (it.localUri != null ? "  ·  saved" : ""));
        h.credit.setOnClickListener(v -> cb.onCredit(it));
        h.itemView.setOnClickListener(v -> cb.onTap(h, h.getBindingAdapterPosition()));
        if (h.mute != null) {
            h.mute.setKind(muted ? Icon.MUTED : Icon.SOUND);
            h.mute.setOnClickListener(v -> cb.onMute());
        }
        int pad = Ui.dp(c, 20) + bottomInset;
        ((FrameLayout.LayoutParams) h.credit.getLayoutParams()).bottomMargin = pad;
        if (h.mute != null) ((FrameLayout.LayoutParams) h.mute.getLayoutParams()).bottomMargin = pad;
        ((FrameLayout.LayoutParams) h.progress.getLayoutParams()).bottomMargin = bottomInset;
    }

    @Override public void onViewRecycled(@NonNull Holder h) { cb.onRecycled(h); }

    public static class Holder extends RecyclerView.ViewHolder {
        Item item;
        final TextureView texture;
        final ImageView image;
        final Icon play;
        final Icon mute;
        final ProgressBar spinner;
        final View progress;
        final LinearLayout credit;
        final TextView title, author, license;

        Holder(Context c, boolean video) {
            super(new FrameLayout(c));
            FrameLayout root = (FrameLayout) itemView;
            root.setLayoutParams(new RecyclerView.LayoutParams(-1, -1));
            root.setBackgroundColor(Ui.BG);
            int M = -1;

            if (video) {
                texture = new TextureView(c);
                root.addView(texture, new FrameLayout.LayoutParams(M, M));
            } else texture = null;

            image = new ImageView(c);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            root.addView(image, new FrameLayout.LayoutParams(M, M));

            spinner = new ProgressBar(c);
            spinner.setIndeterminate(true);
            spinner.setVisibility(View.GONE);
            root.addView(spinner, new FrameLayout.LayoutParams(Ui.dp(c, 48), Ui.dp(c, 48), Gravity.CENTER));

            play = new Icon(c, Icon.PLAY);
            play.setColor(0xDDFFFFFF);
            play.setVisibility(View.GONE);
            root.addView(play, new FrameLayout.LayoutParams(Ui.dp(c, 84), Ui.dp(c, 84), Gravity.CENTER));

            credit = new LinearLayout(c);
            credit.setOrientation(LinearLayout.VERTICAL);
            title = Ui.text(c, 16, Ui.TEXT, true);
            title.setMaxLines(2);
            author = Ui.text(c, 14, Ui.TEXT, false);
            author.setSingleLine(true);
            license = Ui.text(c, 12, Ui.DIM, false);
            license.setSingleLine(true);
            for (TextView t : new TextView[]{title, author, license}) { Ui.shadow(t); credit.addView(t); }
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(M, -2, Gravity.BOTTOM | Gravity.START);
            lp.leftMargin = Ui.dp(c, 16);
            lp.rightMargin = Ui.dp(c, 80);
            root.addView(credit, lp);

            if (video) {
                mute = new Icon(c, Icon.SOUND);
                mute.setBackground(Ui.round(0x73000000, Ui.dp(c, 22)));
                FrameLayout.LayoutParams mp = new FrameLayout.LayoutParams(Ui.dp(c, 44), Ui.dp(c, 44), Gravity.BOTTOM | Gravity.END);
                mp.rightMargin = Ui.dp(c, 16);
                root.addView(mute, mp);
            } else mute = null;

            progress = new View(c);
            progress.setBackgroundColor(Ui.ACCENT);
            progress.setPivotX(0f);
            progress.setScaleX(0f);
            root.addView(progress, new FrameLayout.LayoutParams(M, Ui.dp(c, 3), Gravity.BOTTOM));
        }
    }

}
