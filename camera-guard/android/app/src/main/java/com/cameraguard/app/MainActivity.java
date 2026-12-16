package com.cameraguard.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** غلاف تطبيق أندرويد لواجهة Vigil + خدمة إشعارات الإنذار. */
public class MainActivity extends Activity {
    static final String PREFS = "cg", KEY_URL = "url";
    private SharedPreferences prefs;
    private FrameLayout root;
    private WebView web;
    private LinearLayout errorBox;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0b1220"));
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        setContentView(root);
        String url = prefs.getString(KEY_URL, "");
        if (url.isEmpty()) showSetup(false); else showWeb(url);
        UpdateChecker.check(this);
    }

    static String normalize(String s) {
        s = s.trim();
        if (s.isEmpty()) return "";
        if (!s.matches("(?i)^https?://.*")) s = "http://" + s;
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return Uri.parse(s).getHost() == null ? "" : s;
    }

    private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density); }

    private TextView label(String text, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    /** شاشة إدخال عنوان الخادم. */
    private void showSetup(boolean canCancel) {
        root.removeAllViews();
        web = null;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(28), dp(28), dp(28));
        box.addView(label("🛡️", 56, Color.WHITE));
        box.addView(label("Vigil", 26, Color.WHITE));
        TextView hint = label("اكتب عنوان خادم المراقبة (حاسوب المجمّع)", 15, Color.parseColor("#94a3b8"));
        hint.setPadding(0, dp(10), 0, dp(14));
        box.addView(hint);
        final EditText et = new EditText(this);
        et.setHint("192.168.1.10:8080");
        et.setTextColor(Color.WHITE);
        et.setHintTextColor(Color.GRAY);
        et.setSingleLine(true);
        et.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        et.setText(prefs.getString(KEY_URL, ""));
        box.addView(et, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        Button go = new Button(this);
        go.setText("اتصال");
        go.setOnClickListener(v -> {
            String u = normalize(et.getText().toString());
            if (u.isEmpty()) { et.setError("عنوان غير صحيح"); return; }
            prefs.edit().putString(KEY_URL, u).apply();
            showWeb(u);
        });
        box.addView(go);
        Button link = new Button(this);
        link.setText("🔗 ربط الهاتف بالموقع (للبحث عن الكاميرات)");
        link.setOnClickListener(v -> showCloudSetup());
        box.addView(link);
        Button guard = new Button(this);
        guard.setText("🚨 الحارس الذاتي (بدون حاسوب)");
        guard.setOnClickListener(v -> startActivity(new Intent(this, SelfGuardActivity.class)));
        box.addView(guard);
        Button arGuard = new Button(this);
        arGuard.setText("📍 الحارس الذاتي AR (المناطق تثبت بمكانها الحقيقي)");
        arGuard.setOnClickListener(v -> startActivity(new Intent(this, ArGuardActivity.class)));
        box.addView(arGuard);
        if (canCancel && !prefs.getString(KEY_URL, "").isEmpty()) {
            Button cancel = new Button(this);
            cancel.setText("رجوع");
            cancel.setOnClickListener(v -> showWeb(prefs.getString(KEY_URL, "")));
            box.addView(cancel);
        }
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
    }

    /** ربط الهاتف بالموقع: يلصق المستخدم رابط السحابة ومفتاح الموقع، فينفّذ الهاتف أوامر البحث عن الكاميرات. */
    private void showCloudSetup() {
        root.removeAllViews();
        web = null;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(28), dp(28), dp(28));
        box.addView(label("🔗", 48, Color.WHITE));
        box.addView(label("ربط الهاتف بالموقع", 24, Color.WHITE));
        TextView hint = label("الصق مفتاح الموقع (cgk_…) من الموقع. يجب أن يكون الهاتف على واي فاي المجمّع ليجد الكاميرات.", 14, Color.parseColor("#94a3b8"));
        hint.setPadding(0, dp(10), 0, dp(14));
        box.addView(hint);
        final EditText u = new EditText(this), k = new EditText(this);
        for (EditText e : new EditText[]{u, k}) {
            e.setTextColor(Color.WHITE); e.setHintTextColor(Color.GRAY); e.setSingleLine(true);
            e.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }
        u.setHint("رابط السحابة");
        u.setText(prefs.getString("cloud_url", "https://vhebmnoiqwqilpnqutmm.supabase.co/functions/v1/cg-api"));
        k.setHint("cgk_…");
        k.setText(prefs.getString("cloud_key", ""));
        box.addView(u, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        box.addView(k, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        Button go = new Button(this);
        go.setText("ربط وتشغيل");
        go.setOnClickListener(v -> {
            String uu = u.getText().toString().trim(), kk = k.getText().toString().trim();
            if (!uu.startsWith("https://")) { u.setError("يجب أن يبدأ بـ https://"); return; }
            if (!kk.matches("cgk_[\\w-]{20,}")) { k.setError("المفتاح غير صحيح"); return; }
            prefs.edit().putString("cloud_url", uu).putString("cloud_key", kk).apply();
            requestNotificationPermission();
            startForegroundService(new Intent(this, CloudService.class));
            new AlertDialog.Builder(this).setMessage("تم الربط. افتح الموقع ← «📷 الكاميرات والبحث». أبقِ التطبيق مثبّتًا والهاتف على واي فاي المجمّع.")
                    .setPositiveButton("حسنًا", null).show();
        });
        box.addView(go);
        Button back = new Button(this);
        back.setText("رجوع");
        back.setOnClickListener(v -> showSetup(true));
        box.addView(back);
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
    }

    /** عرض واجهة التطبيق داخل WebView. */
    private void showWeb(String url) {
        root.removeAllViews();
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptCookie(true);
        web.setBackgroundColor(Color.parseColor("#0b1220"));
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String u) {
                errorBox.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) errorBox.setVisibility(View.VISIBLE);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorBox = new LinearLayout(this);
        errorBox.setOrientation(LinearLayout.VERTICAL);
        errorBox.setGravity(Gravity.CENTER);
        errorBox.setBackgroundColor(Color.parseColor("#0b1220"));
        errorBox.setVisibility(View.GONE);
        errorBox.addView(label("تعذّر الاتصال بالخادم\nتأكد أن الهاتف على نفس شبكة المجمّع", 18, Color.WHITE));
        Button retry = new Button(this);
        retry.setText("إعادة المحاولة");
        retry.setOnClickListener(v -> { errorBox.setVisibility(View.GONE); web.reload(); });
        errorBox.addView(retry);
        Button change = new Button(this);
        change.setText("تغيير العنوان");
        change.setOnClickListener(v -> showSetup(true));
        errorBox.addView(change);
        root.addView(errorBox, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        TextView gear = label("⚙", 20, Color.WHITE);
        gear.setBackgroundColor(Color.parseColor("#88000000"));
        gear.setPadding(dp(12), dp(6), dp(12), dp(6));
        gear.setOnClickListener(v -> showMenu());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START);
        lp.setMargins(dp(8), 0, 0, dp(8));
        root.addView(gear, lp);

        web.loadUrl(url);
        requestNotificationPermission();
        startAlerts();
    }

    private void showMenu() {
        final String[] items = {"ربط الهاتف بالموقع", "🚨 الحارس الذاتي (بدون حاسوب)", "📍 الحارس الذاتي AR (تثبيت حقيقي)", "تغيير عنوان الخادم", "السماح بالعمل في الخلفية (البطارية)", "إيقاف الإشعارات", "تشغيل الإشعارات"};
        new AlertDialog.Builder(this).setItems(items, (d, which) -> {
            if (which == 0) showCloudSetup();
            else if (which == 1) startActivity(new Intent(this, SelfGuardActivity.class));
            else if (which == 2) startActivity(new Intent(this, ArGuardActivity.class));
            else if (which == 3) showSetup(true);
            else if (which == 4) startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            else if (which == 5) stopService(new Intent(this, AlertService.class));
            else startAlerts();
        }).show();
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    private void startAlerts() {
        startForegroundService(new Intent(this, AlertService.class));
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("alerts", false) && web != null) {
            web.evaluateJavascript("try{tab('alerts')}catch(e){}", null);
        }
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    @Override protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
