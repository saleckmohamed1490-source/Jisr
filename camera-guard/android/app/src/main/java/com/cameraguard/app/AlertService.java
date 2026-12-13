package com.cameraguard.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.IBinder;
import android.webkit.CookieManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** خدمة تعمل في الخلفية: تسأل الخادم كل 5 ثوانٍ وتُظهر إشعارًا عند كل إنذار جديد. */
public class AlertService extends Service {
    static final String CH_WATCH = "watch", CH_ALERT = "alerts";
    private volatile boolean running;
    private Thread worker;
    private String lastId = null;       // آخر إنذار معروف (المعرّفات تبدأ بالتاريخ فتُقارَن نصيًا)
    private String lastStatus = "";

    @Override public void onCreate() {
        super.onCreate();
        createChannels();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        Notification n = watchNotification("جارٍ المراقبة…");
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(1, n);
        }
        if (worker == null || !worker.isAlive()) {
            running = true;
            worker = new Thread(this::loop, "cg-poll");
            worker.start();
        }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        running = false;
        if (worker != null) worker.interrupt();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    private void loop() {
        while (running) {
            String base = getSharedPreferences(MainActivity.PREFS, MODE_PRIVATE).getString(MainActivity.KEY_URL, "");
            if (!base.isEmpty()) poll(base);
            try { Thread.sleep(5000); } catch (InterruptedException e) { break; }
        }
    }

    private void poll(String base) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + "/api/alerts").openConnection();
            c.setConnectTimeout(4000);
            c.setReadTimeout(6000);
            String cookie = CookieManager.getInstance().getCookie(base);
            if (cookie != null) c.setRequestProperty("Cookie", cookie);
            int code = c.getResponseCode();
            if (code == 401) { setStatus("سجّل الدخول داخل التطبيق لتصلك الإشعارات"); return; }
            if (code != 200) { setStatus("الخادم لا يستجيب"); return; }
            JSONObject j = new JSONObject(read(c.getInputStream()));
            JSONArray items = j.getJSONArray("items");
            String newest = items.length() > 0 ? items.getJSONObject(0).getString("id") : "";
            if (lastId == null) {
                lastId = newest;                                   // أول قراءة: خط الأساس بلا إشعار
            } else if (newest.compareTo(lastId) > 0) {
                notifyAlert(items.getJSONObject(0).optString("camera", "كاميرا"));
                lastId = newest;
            }
            setStatus("المراقبة تعمل ✅");
        } catch (Exception e) {
            setStatus("تعذّر الاتصال بالخادم");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }

    private void setStatus(String s) {
        if (s.equals(lastStatus)) return;
        lastStatus = s;
        getSystemService(NotificationManager.class).notify(1, watchNotification(s));
    }

    private PendingIntent openApp(boolean alerts) {
        Intent i = new Intent(this, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (alerts) i.putExtra("alerts", true);
        return PendingIntent.getActivity(this, alerts ? 1 : 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification watchNotification(String text) {
        return new Notification.Builder(this, CH_WATCH)
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setContentTitle("حارس الكاميرا")
                .setContentText(text)
                .setOngoing(true)
                .setContentIntent(openApp(false))
                .build();
    }

    private void notifyAlert(String camera) {
        Notification n = new Notification.Builder(this, CH_ALERT)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle("🚨 إنذار")
                .setContentText(camera + ": شخص عبر الباب بمشتريات غير مدفوعة")
                .setCategory(Notification.CATEGORY_ALARM)
                .setAutoCancel(true)
                .setContentIntent(openApp(true))
                .build();
        getSystemService(NotificationManager.class).notify((int) (System.currentTimeMillis() & 0x7fffffff), n);
    }

    private void createChannels() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CH_WATCH, "المراقبة", NotificationManager.IMPORTANCE_LOW));
        NotificationChannel a = new NotificationChannel(CH_ALERT, "الإنذارات", NotificationManager.IMPORTANCE_HIGH);
        AudioAttributes aa = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        a.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), aa);
        a.enableVibration(true);
        a.setVibrationPattern(new long[]{0, 500, 200, 500, 200, 800});
        nm.createNotificationChannel(a);
    }
}
