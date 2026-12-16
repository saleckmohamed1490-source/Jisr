package com.cameraguard.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * يتحقق من وجود نسخة أحدث من Vigil.apk على GitHub عبر رقم إصدار (versionCode) مكتوب
 * في وصف الإصدار (مثل "versionCode:42")، ويعرض للمستخدم زر تحديث بدل أن يتابع يدويًا.
 */
final class UpdateChecker {
    private static final String RELEASE_API = "https://api.github.com/repos/saleckmohamed1490-source/Jisr/releases/tags/apk-latest";
    static final String APK_URL = "https://github.com/saleckmohamed1490-source/Jisr/releases/download/apk-latest/Vigil.apk";

    static void check(Activity a) {
        new Thread(() -> {
            try {
                URL u = new URL(RELEASE_API);
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = r.readLine()) != null) sb.append(line);
                r.close();
                JSONObject j = new JSONObject(sb.toString());
                String body = j.optString("body", "");
                Matcher m = Pattern.compile("versionCode:(\\d+)").matcher(body);
                if (!m.find()) return;
                int remote = Integer.parseInt(m.group(1));
                if (remote > BuildConfig.VERSION_CODE) {
                    new Handler(Looper.getMainLooper()).post(() -> offerUpdate(a));
                }
            } catch (Exception ignored) { }
        }).start();
    }

    private static void offerUpdate(Activity a) {
        if (a.isFinishing()) return;
        new AlertDialog.Builder(a)
                .setTitle("تتوفر نسخة أحدث من Vigil")
                .setMessage("اضغط تحديث لتنزيلها، ثم ثبّتها فوق النسخة الحالية.")
                .setPositiveButton("تحديث", (d, w) -> a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL))))
                .setNegativeButton("لاحقًا", null)
                .show();
    }

    private UpdateChecker() { }
}
