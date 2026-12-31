package com.masamodu.probe;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/** Runs inside the Shizuku process, with the adb shell user's permissions. */
public class ShellService extends IShell.Stub {
    @Override
    public void destroy() {
        System.exit(0);
    }

    @Override
    public String exec(String command) {
        try {
            Process p = new ProcessBuilder("sh", "-c", command).redirectErrorStream(true).start();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = p.getInputStream()) {
                byte[] buf = new byte[4096];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            int code = p.waitFor();
            return out.toString("UTF-8").trim() + (code == 0 ? "" : " [kod " + code + "]");
        } catch (Exception e) {
            return "HATA: " + e;
        }
    }
}
