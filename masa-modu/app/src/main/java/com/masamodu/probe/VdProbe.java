package com.masamodu.probe;

import android.content.AttributionSource;
import android.content.Context;
import android.content.ContextWrapper;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.os.Looper;

import java.io.ByteArrayOutputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;

/**
 * Started with app_process as the shell user. Creates a trusted virtual display,
 * tries to open freeform windows on it, saves a picture of it and exits.
 */
public class VdProbe {
    private static final int WIDTH = 1280, HEIGHT = 720, DPI = 160;
    // PUBLIC, PRESENTATION, OWN_CONTENT_ONLY
    private static final int BASIC = 1 | 1 << 1 | 1 << 3;
    // SUPPORTS_TOUCH, DESTROY_CONTENT_ON_REMOVAL, SHOULD_SHOW_SYSTEM_DECORATIONS
    private static final int DESKTOP = 1 << 6 | 1 << 8 | 1 << 9;
    // TRUSTED, OWN_DISPLAY_GROUP, ALWAYS_UNLOCKED
    private static final int TRUSTED = 1 << 10 | 1 << 11 | 1 << 12;
    private static final String PICTURE = "/sdcard/Download/masa-ekran.png";

    public static void main(String[] ignored) {
        try {
            probe();
        } catch (Throwable e) {
            System.out.println("HATA: " + e);
            if (e.getCause() != null) System.out.println("Neden: " + e.getCause());
        }
        System.exit(0);
    }

    private static void probe() throws Exception {
        Looper.prepareMainLooper();
        DisplayManager manager = displayManager();
        ImageReader reader = ImageReader.newInstance(WIDTH, HEIGHT, PixelFormat.RGBA_8888, 3);
        VirtualDisplay display = manager.createVirtualDisplay("masa", WIDTH, HEIGHT, DPI,
                reader.getSurface(), BASIC | DESKTOP | TRUSTED);
        int id = display.getDisplay().getDisplayId();
        System.out.println("Güvenilir sanal ekran oluştu: " + id);

        String start = "am start --display " + id + " --windowingMode 5 -f 0x18000000 ";
        run(start + "-a android.settings.SETTINGS");
        Thread.sleep(1500);
        run(start + "-a android.intent.action.VIEW -d https://example.com -p com.android.chrome");
        Thread.sleep(4000);
        run("am stack list | grep -E \"displayId=" + id + "|taskId=\" | grep -B3 -A3 \"displayId="
                + id + "\" | cut -c1-200");
        save(reader);
        display.release();
    }

    private static DisplayManager displayManager() throws Exception {
        Class<?> threadClass = Class.forName("android.app.ActivityThread");
        Constructor<?> constructor = threadClass.getDeclaredConstructor();
        constructor.setAccessible(true);
        Object thread = constructor.newInstance();
        Field current = threadClass.getDeclaredField("sCurrentActivityThread");
        current.setAccessible(true);
        current.set(null, thread);
        Context system = (Context) threadClass.getMethod("getSystemContext").invoke(thread);
        // The system checks that the package name belongs to the calling user (shell).
        Context shell = new ContextWrapper(system) {
            @Override
            public String getPackageName() {
                return "com.android.shell";
            }

            @Override
            public String getOpPackageName() {
                return "com.android.shell";
            }

            @Override
            public AttributionSource getAttributionSource() {
                return new AttributionSource.Builder(2000).setPackageName("com.android.shell").build();
            }

            @Override
            public Context getApplicationContext() {
                return this;
            }
        };
        Constructor<DisplayManager> dm = DisplayManager.class.getDeclaredConstructor(Context.class);
        dm.setAccessible(true);
        return dm.newInstance(shell);
    }

    private static void run(String command) throws Exception {
        System.out.println("$ " + command);
        Process p = new ProcessBuilder("sh", "-c", command).redirectErrorStream(true).start();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = p.getInputStream()) {
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        }
        p.waitFor();
        String text = out.toString("UTF-8").trim();
        // The first lines of a stack trace are enough.
        String[] lines = text.split("\n");
        for (int i = 0; i < Math.min(lines.length, 30); i++) System.out.println(lines[i]);
    }

    private static void save(ImageReader reader) throws Exception {
        Image image = reader.acquireLatestImage();
        if (image == null) {
            System.out.println("Ekran görüntüsü alınamadı (kare yok).");
            return;
        }
        Image.Plane plane = image.getPlanes()[0];
        Bitmap bitmap = Bitmap.createBitmap(plane.getRowStride() / plane.getPixelStride(), HEIGHT,
                Bitmap.Config.ARGB_8888);
        bitmap.copyPixelsFromBuffer(plane.getBuffer());
        try (FileOutputStream file = new FileOutputStream(PICTURE)) {
            Bitmap.createBitmap(bitmap, 0, 0, WIDTH, HEIGHT).compress(Bitmap.CompressFormat.PNG, 100, file);
        }
        image.close();
        System.out.println("Ekran görüntüsü: İndirilenler klasöründe masa-ekran.png");
    }
}
