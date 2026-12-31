package com.masamodu.probe;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.BaseAdapter;
import android.widget.FrameLayout;
import android.widget.GridView;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;
import android.widget.Toast;
import android.view.ViewGroup;

import java.text.Collator;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import rikka.shizuku.Shizuku;

/** A simple desktop: start menu, taskbar with recently opened apps, clock. */
public class DesktopActivity extends Activity {
    private static final class App {
        String label;
        Drawable icon;
        ComponentName component;
    }

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final List<App> apps = new ArrayList<>();
    private final List<App> opened = new ArrayList<>();
    private LinearLayout taskbarApps;
    private GridView menu;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        loadApps();

        FrameLayout root = new FrameLayout(this);
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF14213D, 0xFF274690}));

        menu = new GridView(this);
        menu.setNumColumns(GridView.AUTO_FIT);
        menu.setColumnWidth(dp(88));
        menu.setBackgroundColor(0xF01B1B2F);
        menu.setPadding(dp(8), dp(8), dp(8), dp(8));
        menu.setVisibility(View.GONE);
        menu.setAdapter(new AppAdapter());
        menu.setOnItemClickListener((parent, view, position, id) -> open(apps.get(position)));
        FrameLayout.LayoutParams menuSize = new FrameLayout.LayoutParams(dp(480), -1, Gravity.START);
        menuSize.bottomMargin = dp(52);
        root.addView(menu, menuSize);

        LinearLayout bar = new LinearLayout(this);
        bar.setBackgroundColor(0xE6101018);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        TextView start = text("▦ Başlat", 15);
        start.setPadding(dp(16), 0, dp(16), 0);
        start.setGravity(Gravity.CENTER);
        start.setOnClickListener(v -> menu.setVisibility(
                menu.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
        bar.addView(start, -2, -1);

        taskbarApps = new LinearLayout(this);
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.addView(taskbarApps, -2, -1);
        bar.addView(scroll, new LinearLayout.LayoutParams(0, -1, 1));

        TextClock clock = new TextClock(this);
        clock.setTextColor(0xFFFFFFFF);
        clock.setFormat24Hour("HH:mm  d MMM");
        clock.setFormat12Hour("h:mm a  d MMM");
        clock.setPadding(dp(12), 0, dp(16), 0);
        bar.addView(clock);
        root.addView(bar, new FrameLayout.LayoutParams(-1, dp(52), Gravity.BOTTOM));
        setContentView(root);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        WindowInsetsController insets = getWindow().getInsetsController();
        if (focus && insets != null) {
            insets.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            insets.hide(WindowInsets.Type.systemBars());
        }
    }

    @Override
    protected void onDestroy() {
        worker.shutdown();
        super.onDestroy();
    }

    private void loadApps() {
        PackageManager pm = getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for (ResolveInfo info : pm.queryIntentActivities(main, 0)) {
            if (info.activityInfo.packageName.equals(getPackageName())) continue;
            App app = new App();
            app.label = info.loadLabel(pm).toString();
            app.icon = info.loadIcon(pm);
            app.component = new ComponentName(info.activityInfo.packageName, info.activityInfo.name);
            apps.add(app);
        }
        Collator order = Collator.getInstance();
        apps.sort((a, b) -> order.compare(a.label, b.label));
    }

    private void open(App app) {
        menu.setVisibility(View.GONE);
        if (!Shizuku.pingBinder()
                || Shizuku.checkSelfPermission() != PackageManager.PERMISSION_GRANTED) {
            toast("Önce ana ekranda 1. düğme ile Shizuku'ya bağlanın.");
            return;
        }
        if (!opened.contains(app)) {
            opened.add(app);
            ImageView icon = new ImageView(this);
            icon.setImageDrawable(app.icon);
            icon.setContentDescription(app.label);
            icon.setPadding(dp(8), dp(8), dp(8), dp(8));
            icon.setOnClickListener(v -> open(app));
            taskbarApps.addView(icon, dp(52), dp(52));
        }
        int display = getDisplay().getDisplayId();
        // Activity class names may contain '$', so the component is single-quoted.
        String command = "am start --display " + display + " --windowingMode 5 -f 0x10200000 -n '"
                + app.component.flattenToString() + "'";
        worker.execute(() -> {
            try {
                String out = Shell.exec(command);
                if (out.contains("Error") || out.contains("Exception")) toast(out);
            } catch (Exception e) {
                toast(e.toString());
            }
        });
    }

    private void toast(String message) {
        runOnUiThread(() -> Toast.makeText(this,
                message.length() > 200 ? message.substring(0, 200) : message, Toast.LENGTH_LONG).show());
    }

    private TextView text(String value, int size) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(0xFFFFFFFF);
        return view;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private class AppAdapter extends BaseAdapter {
        @Override
        public int getCount() {
            return apps.size();
        }

        @Override
        public Object getItem(int position) {
            return apps.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View old, ViewGroup parent) {
            LinearLayout cell = new LinearLayout(DesktopActivity.this);
            cell.setOrientation(LinearLayout.VERTICAL);
            cell.setGravity(Gravity.CENTER_HORIZONTAL);
            cell.setPadding(dp(4), dp(8), dp(4), dp(8));
            ImageView icon = new ImageView(DesktopActivity.this);
            icon.setImageDrawable(apps.get(position).icon);
            cell.addView(icon, dp(40), dp(40));
            TextView label = text(apps.get(position).label, 11);
            label.setMaxLines(2);
            label.setGravity(Gravity.CENTER);
            cell.addView(label);
            return cell;
        }
    }
}
