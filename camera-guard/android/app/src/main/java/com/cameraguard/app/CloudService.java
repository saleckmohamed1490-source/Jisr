package com.cameraguard.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;

import java.util.List;

/** خدمة ربط الهاتف بالموقع: تنفّذ أوامر البحث عن الكاميرات على شبكة الواي فاي الحالية. */
public class CloudService extends Service {
    static final String CH = "cloud";
    private CloudAgent agent;
    private Thread thread;
    private WifiManager.MulticastLock lock;

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CH, "الربط بالموقع", NotificationManager.IMPORTANCE_LOW));
        Notification n = new Notification.Builder(this, CH).setContentTitle("حارس الكاميرا")
                .setContentText("الهاتف مربوط بالموقع للبحث عن الكاميرات").setSmallIcon(android.R.drawable.ic_menu_search).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(2, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(2, n);
        final SharedPreferences sp = getSharedPreferences(MainActivity.PREFS, MODE_PRIVATE);
        String url = sp.getString("cloud_url", ""), key = sp.getString("cloud_key", "");
        if (url.isEmpty() || key.isEmpty()) { stopSelf(); return START_NOT_STICKY; }
        if (agent != null) agent.stop();
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
        if (wm != null && (lock == null || !lock.isHeld())) { lock = wm.createMulticastLock("cg"); lock.acquire(); }
        agent = new CloudAgent(url, key, new CloudAgent.Store() {
            public String load() { return sp.getString("cams", "[]"); }
            public void save(String j) { sp.edit().putString("cams", j).apply(); }
        }, (u, p) -> RtspScanner.scan(null, RtspScanner.PORTS, u, p, 2500, null), s -> android.util.Log.i("cg", s));
        thread = new Thread(agent::loop, "cg-cloud");
        thread.setDaemon(true); thread.start();
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (agent != null) agent.stop();
        if (thread != null) thread.interrupt();
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
