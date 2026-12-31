package com.masamodu.probe;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;

import rikka.shizuku.Shizuku;

/** Runs a command in the Shizuku server, with the adb shell user's permissions. */
final class Shell {
    static String exec(String command) throws Exception {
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
}
