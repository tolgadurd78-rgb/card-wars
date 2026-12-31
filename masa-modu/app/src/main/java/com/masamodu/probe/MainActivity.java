package com.masamodu.probe;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import rikka.shizuku.Shizuku;

public class MainActivity extends Activity {
    private static final String[] FLAGS = {
            "enable_freeform_support",
            "force_resizable_activities",
            "force_desktop_mode_on_external_displays",
    };

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private TextView log;
    private volatile boolean ready;

    private final Shizuku.OnRequestPermissionResultListener permission = (code, result) -> {
        if (result == PackageManager.PERMISSION_GRANTED) bind();
        else say("Shizuku izni verilmedi.");
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        button(root, "1. Shizuku'ya bağlan", this::connect);
        button(root, "2. Masaüstü ayarlarını aç", () -> run(this::enableFlags));
        button(root, "3. Sanal ikinci ekran oluştur", () -> run(() ->
                sh("settings put global overlay_display_devices 1280x720/160")));
        button(root, "4. İkinci ekranda pencere aç", () -> run(this::openWindows));
        button(root, "5. Temizle (eski haline döndür)", () -> run(this::restore));
        button(root, "Raporu kopyala", () -> {
            getSystemService(ClipboardManager.class)
                    .setPrimaryClip(ClipData.newPlainText("rapor", log.getText()));
        });
        log = new TextView(this);
        log.setTextIsSelectable(true);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(log);
        root.addView(scroll);
        setContentView(root);

        say("Cihaz: " + Build.MANUFACTURER + " " + Build.MODEL
                + "\nAndroid: " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")"
                + "\nSürüm: " + Build.DISPLAY);
        Shizuku.addRequestPermissionResultListener(permission);
    }

    @Override
    protected void onDestroy() {
        Shizuku.removeRequestPermissionResultListener(permission);
        worker.shutdown();
        super.onDestroy();
    }

    private void button(LinearLayout root, String text, Runnable action) {
        Button b = new Button(this);
        b.setText(text);
        b.setOnClickListener(v -> action.run());
        root.addView(b);
    }

    private void say(String text) {
        runOnUiThread(() -> log.append(text + "\n"));
    }

    private void connect() {
        if (!Shizuku.pingBinder()) {
            say("Shizuku çalışmıyor. Shizuku uygulamasından başlatın.");
            return;
        }
        try {
            boolean granted = Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
            say("Shizuku sunucu sürümü: " + Shizuku.getVersion() + "." + Shizuku.getServerPatchVersion()
                    + ", uid " + Shizuku.getUid() + ", izin: " + (granted ? "var" : "yok"));
            if (granted) {
                bind();
            } else if (Shizuku.shouldShowRequestPermissionRationale()) {
                say("İzin daha önce reddedilmiş. Shizuku > Yetkilendirilmiş uygulamalar'dan açın.");
            } else {
                say("İzin isteniyor. Pencere çıkmazsa Shizuku > Yetkilendirilmiş uygulamalar'dan açın.");
                Shizuku.requestPermission(1);
            }
        } catch (Exception e) {
            say("HATA: " + e);
        }
    }

    private void bind() {
        say("Komut çalıştırma deneniyor...");
        worker.execute(() -> {
            try {
                String out = exec("id");
                ready = out.contains("uid=");
                say((ready ? "Shizuku bağlandı: " : "Bağlanamadı: ") + out);
            } catch (Exception e) {
                say("HATA: " + e + (e.getCause() != null ? "\n" + e.getCause() : ""));
            }
        });
    }

    /** Runs a command in the Shizuku server, without starting a separate user service. */
    private String exec(String command) throws Exception {
        Method newProcess = Shizuku.class.getDeclaredMethod(
                "newProcess", String[].class, String[].class, String.class);
        newProcess.setAccessible(true);
        Process p = (Process) newProcess.invoke(null,
                new String[]{"sh", "-c", "{ " + command + "; } 2>&1"}, null, null);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = p.getInputStream()) {
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        }
        int code = p.waitFor();
        return out.toString("UTF-8").trim() + (code == 0 ? "" : " [kod " + code + "]");
    }

    private interface Task {
        void run() throws Exception;
    }

    private void run(Task task) {
        if (!ready) {
            say("Önce 1. düğmeye basın.");
            return;
        }
        worker.execute(() -> {
            try {
                task.run();
            } catch (Exception e) {
                say("HATA: " + e);
            }
        });
    }

    private String sh(String command) throws Exception {
        String out = exec(command);
        say("$ " + command + (out.isEmpty() ? "" : "\n" + out));
        return out;
    }

    private void enableFlags() throws Exception {
        SharedPreferences old = getSharedPreferences("old", MODE_PRIVATE);
        for (String flag : FLAGS) {
            // Remember the value from before the first change only.
            if (!old.contains(flag)) {
                old.edit().putString(flag, exec("settings get global " + flag)).apply();
            }
            sh("settings put global " + flag + " 1");
        }
        say("Ayarlar açıldı. Telefonu bir kez yeniden başlatmak gerekebilir.");
    }

    private void restore() throws Exception {
        sh("settings delete global overlay_display_devices");
        SharedPreferences old = getSharedPreferences("old", MODE_PRIVATE);
        for (String flag : FLAGS) {
            String value = old.getString(flag, null);
            if (value == null) continue;
            if (value.equals("0") || value.equals("1")) sh("settings put global " + flag + " " + value);
            else sh("settings delete global " + flag);
        }
        old.edit().clear().apply();
    }

    private void openWindows() throws Exception {
        int id = -1;
        for (Display d : getSystemService(DisplayManager.class).getDisplays()) {
            say("Ekran " + d.getDisplayId() + ": " + d.getName());
            if (d.getDisplayId() != Display.DEFAULT_DISPLAY) id = d.getDisplayId();
        }
        if (id < 0) {
            say("İkinci ekran yok. Önce 3. düğmeye basın.");
            return;
        }
        String start = "am start --display " + id + " --windowingMode 5 -f 0x18000000 ";
        sh(start + "-a android.settings.SETTINGS");
        sh(start + "-a android.intent.action.VIEW -d https://example.com");
        Thread.sleep(2000);
        sh("dumpsys activity activities | grep -E 'Display #|mWindowingMode=|mBounds=|ResumedActivity' | head -60");
    }
}
