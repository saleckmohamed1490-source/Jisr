package com.cameraguard.app;

import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Size;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.pose.Pose;
import com.google.mlkit.vision.pose.PoseDetection;
import com.google.mlkit.vision.pose.PoseDetector;
import com.google.mlkit.vision.pose.PoseLandmark;
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * الحارس الذاتي: كاميرا الهاتف + كشف الجسم على الهاتف نفسه (بلا حاسوب وبلا إنترنت)،
 * يرسم المستخدم مناطق الرف والدفع والباب، ثم يُصدر إنذارًا صوتيًا محليًا عند سرقة محتملة.
 */
public class SelfGuardActivity extends ComponentActivity implements SensorEventListener {

    private PreviewView previewView;
    private ZoneOverlayView overlay;
    private LinearLayout setupBar, alarmBar;
    private TextView statusText;
    private Button startBtn, nextBtn, skipBtn;

    private final ExecutorService analysisExecutor = Executors.newSingleThreadExecutor();
    private PoseDetector poseDetector;
    private GuardEngine engine;
    private long lastFrameNanos = 0;
    private volatile boolean guarding = false;

    private ToneGenerator siren;
    private final Handler sirenHandler = new Handler(Looper.getMainLooper());
    private boolean sirenHigh = false;
    private final Runnable sirenStep = this::stepSiren;
    private Vibrator vibrator;

    // تعويض ميل الهاتف: يقيس دوران الهاتف منذ ضبط المناطق بحساسات الجيروسكوب،
    // ويزيح الأشكال/نقاط الكشف تلقائيًا بنفس المقدار حتى تبقى فوق مكانها الحقيقي.
    // هذا يعالج فقط اهتزاز/ميل الهاتف وهو في مكانه؛ أما نقله لمكان آخر فيتطلب إعادة ضبط المناطق.
    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private final float[] rotMatrix = new float[9];
    private final float[] orientation = new float[3];
    private boolean baselineSet = false;
    private float baseAzimuth, basePitch;
    private static final float HFOV_RAD = (float) Math.toRadians(65);
    private static final float VFOV_RAD = (float) Math.toRadians(50);
    private volatile float shiftX = 0f, shiftY = 0f;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        previewView = new PreviewView(this);
        root.addView(previewView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        overlay = new ZoneOverlayView(this, null);
        root.addView(overlay, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setupBar = buildSetupBar();
        root.addView(setupBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));

        alarmBar = buildAlarmBar();
        alarmBar.setVisibility(View.GONE);
        root.addView(alarmBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        sensorManager = (SensorManager) getSystemService(SENSOR_SERVICE);
        rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        overlay.setListener(this::onZoneModeChanged);
        onZoneModeChanged(overlay.getMode());

        if (ContextCompat.checkSelfPermission(this, android.Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{android.Manifest.permission.CAMERA}, 10);
        } else {
            startCamera();
        }
    }

    private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density); }

    private LinearLayout buildSetupBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setPadding(dp(16), dp(10), dp(16), dp(20));
        statusText = new TextView(this);
        statusText.setTextColor(Color.WHITE);
        statusText.setTextSize(15);
        statusText.setGravity(Gravity.CENTER);
        statusText.setText("اسحب أطراف الشبكة لتحديد منطقة الرف");
        bar.addView(statusText);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        Button undo = new Button(this);
        undo.setText("تراجع");
        undo.setOnClickListener(v -> overlay.undo());
        row.addView(undo);
        Button reset = new Button(this);
        reset.setText("إعادة ضبط");
        reset.setOnClickListener(v -> overlay.reset());
        row.addView(reset);
        skipBtn = new Button(this);
        skipBtn.setText("تخطي");
        skipBtn.setOnClickListener(v -> overlay.skipCheckout());
        row.addView(skipBtn);
        nextBtn = new Button(this);
        nextBtn.setText("التالي");
        nextBtn.setOnClickListener(v -> overlay.confirmStep());
        row.addView(nextBtn);
        startBtn = new Button(this);
        startBtn.setText("ابدأ الحراسة");
        startBtn.setEnabled(false);
        startBtn.setOnClickListener(v -> startGuarding());
        row.addView(startBtn);
        bar.addView(row);
        return bar;
    }

    private LinearLayout buildAlarmBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setGravity(Gravity.CENTER);
        bar.setBackgroundColor(Color.parseColor("#CCB00020"));
        TextView t = new TextView(this);
        t.setText("⚠️ تنبيه: سرقة محتملة");
        t.setTextColor(Color.WHITE);
        t.setTextSize(26);
        t.setGravity(Gravity.CENTER);
        bar.addView(t);
        Button stop = new Button(this);
        stop.setText("إيقاف الإنذار ومتابعة الحراسة");
        stop.setOnClickListener(v -> clearAlarm());
        bar.addView(stop);
        return bar;
    }

    private void onZoneModeChanged(ZoneOverlayView.Mode m) {
        runOnUiThread(() -> {
            startBtn.setEnabled(overlay.isComplete());
            skipBtn.setVisibility(m == ZoneOverlayView.Mode.CHECKOUT ? View.VISIBLE : View.GONE);
            nextBtn.setVisibility(m == ZoneOverlayView.Mode.OUTSIDE || m == ZoneOverlayView.Mode.DONE ? View.GONE : View.VISIBLE);
            switch (m) {
                case SHELF: statusText.setText("اسحب أطراف الشبكة لتحديد منطقة الرف"); break;
                case CHECKOUT: statusText.setText("اسحب أطراف الشبكة لتحديد منطقة الدفع، أو اضغط «تخطي»"); break;
                case DOOR: statusText.setText("اسحب طرفي الخط لتحديده على الباب"); break;
                case OUTSIDE: statusText.setText("اضغط نقطة واحدة خارج الباب"); break;
                case DONE: statusText.setText("تم تحديد المناطق ✓ — الأشكال تتبع ميل الهاتف تلقائيًا"); break;
            }
        });
    }

    private void startGuarding() {
        List<GuardEngine.Pt> shelf = rectToPoly(overlay.shelfRect());
        List<GuardEngine.Pt> checkout = overlay.checkoutRect() == null ? null : rectToPoly(overlay.checkoutRect());
        android.graphics.RectF door = overlay.doorRect();
        float[] outp = overlay.outsidePoint();
        // الباب يُرسم كمربع واقف؛ خط العبور هو خطه الرأسي الأوسط (من أعلى المربع إلى أسفله).
        GuardEngine.Config cfg = new GuardEngine.Config(
                shelf, checkout,
                new GuardEngine.Pt(door.centerX(), door.top), new GuardEngine.Pt(door.centerX(), door.bottom),
                new GuardEngine.Pt(outp[0], outp[1]));
        engine = new GuardEngine(cfg);
        lastFrameNanos = 0;
        guarding = true;
        baselineSet = false;
        shiftX = 0f; shiftY = 0f;
        if (rotationSensor != null) sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_UI);
        setupBar.setVisibility(View.GONE);
        statusText.setText("الحراسة تعمل");
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        SensorManager.getRotationMatrixFromVector(rotMatrix, event.values);
        SensorManager.getOrientation(rotMatrix, orientation);
        float azimuth = orientation[0], pitch = orientation[1];
        if (!baselineSet) { baseAzimuth = azimuth; basePitch = pitch; baselineSet = true; return; }
        float dAz = azimuth - baseAzimuth;
        if (dAz > Math.PI) dAz -= (float) (2 * Math.PI);
        if (dAz < -Math.PI) dAz += (float) (2 * Math.PI);
        float dPitch = pitch - basePitch;
        float sx = clamp(-dAz / HFOV_RAD, -0.4f, 0.4f);
        float sy = clamp(-dPitch / VFOV_RAD, -0.4f, 0.4f);
        shiftX = sx; shiftY = sy;
        overlay.setAnchorOffset(sx, sy);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    private static float clamp(float v, float lo, float hi) { return Math.max(lo, Math.min(hi, v)); }

    private List<GuardEngine.Pt> rectToPoly(android.graphics.RectF r) {
        List<GuardEngine.Pt> p = new ArrayList<>();
        p.add(new GuardEngine.Pt(r.left, r.top));
        p.add(new GuardEngine.Pt(r.right, r.top));
        p.add(new GuardEngine.Pt(r.right, r.bottom));
        p.add(new GuardEngine.Pt(r.left, r.bottom));
        return p;
    }

    @SuppressLint("UnsafeOptInUsageError")
    private void startCamera() {
        PoseDetectorOptions options = new PoseDetectorOptions.Builder()
                .setDetectorMode(PoseDetectorOptions.STREAM_MODE)
                .build();
        poseDetector = PoseDetection.getClient(options);

        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(this);
        future.addListener(() -> {
            try {
                ProcessCameraProvider provider = future.get();
                Preview preview = new Preview.Builder().build();
                preview.setSurfaceProvider(previewView.getSurfaceProvider());

                ImageAnalysis analysis = new ImageAnalysis.Builder()
                        .setTargetResolution(new Size(480, 640))
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .build();
                analysis.setAnalyzer(analysisExecutor, this::analyzeFrame);

                CameraSelector selector = CameraSelector.DEFAULT_BACK_CAMERA;
                provider.unbindAll();
                provider.bindToLifecycle(this, selector, preview, analysis);
            } catch (ExecutionException | InterruptedException ignored) { }
        }, ContextCompat.getMainExecutor(this));
    }

    @SuppressWarnings("UnsafeOptInUsageError")
    private void analyzeFrame(@NonNull ImageProxy image) {
        if (image.getImage() == null) { image.close(); return; }
        InputImage input = InputImage.fromMediaImage(image.getImage(), image.getImageInfo().getRotationDegrees());
        // ملاحظة مهمة: مواضع نقاط الجسم التي يُرجعها ML Kit مُعطاة بالنسبة لإطار
        // الصورة الأصلي (قبل تدويره)، فنُطبّعها على أبعاد الصورة الأصلية لا المعروضة.
        int w = input.getWidth(), h = input.getHeight();
        poseDetector.process(input)
                .addOnSuccessListener(pose -> onPose(pose, w, h))
                .addOnCompleteListener(t -> image.close());
    }

    // تحت هذه النسبة، نعتبر أن ML Kit غير واثق من موضع النقطة (مثلًا الكاميرا قريبة جدًا
    // من الجسم أو الصورة ضبابية) فنتجاهلها بدل استخدام موضع عشوائي يسبب تنبيهات كاذبة.
    private static final float MIN_LIKELIHOOD = 0.6f;

    private boolean sure(PoseLandmark lm) {
        return lm != null && lm.getInFrameLikelihood() >= MIN_LIKELIHOOD;
    }

    private void onPose(Pose pose, int w, int h) {
        if (!guarding || engine == null) return;
        PoseLandmark la = pose.getPoseLandmark(PoseLandmark.LEFT_ANKLE);
        PoseLandmark ra = pose.getPoseLandmark(PoseLandmark.RIGHT_ANKLE);
        PoseLandmark lw = pose.getPoseLandmark(PoseLandmark.LEFT_WRIST);
        PoseLandmark rw = pose.getPoseLandmark(PoseLandmark.RIGHT_WRIST);
        boolean laOk = sure(la), raOk = sure(ra);
        if (!laOk && !raOk) return;

        float fx, fy;
        if (laOk && raOk) { fx = (la.getPosition().x + ra.getPosition().x) / 2f; fy = (la.getPosition().y + ra.getPosition().y) / 2f; }
        else if (laOk) { fx = la.getPosition().x; fy = la.getPosition().y; }
        else { fx = ra.getPosition().x; fy = ra.getPosition().y; }

        float sx = shiftX, sy = shiftY;
        List<GuardEngine.Pt> wrists = new ArrayList<>();
        if (sure(lw)) wrists.add(new GuardEngine.Pt(lw.getPosition().x / w - sx, lw.getPosition().y / h - sy));
        if (sure(rw)) wrists.add(new GuardEngine.Pt(rw.getPosition().x / w - sx, rw.getPosition().y / h - sy));

        long now = System.nanoTime();
        double dt = lastFrameNanos == 0 ? 0.1 : Math.min(0.5, (now - lastFrameNanos) / 1_000_000_000.0);
        lastFrameNanos = now;

        boolean alarm = engine.update(new GuardEngine.Pt(fx / w - sx, fy / h - sy), wrists, dt);
        if (alarm) runOnUiThread(this::raiseAlarm);
    }

    private void raiseAlarm() {
        alarmBar.setVisibility(View.VISIBLE);
        if (vibrator != null) {
            if (Build.VERSION.SDK_INT >= 26) {
                vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 500, 200, 500, 200, 500}, 0));
            } else {
                vibrator.vibrate(new long[]{0, 500, 200, 500}, 0);
            }
        }
        try {
            siren = new ToneGenerator(AudioManager.STREAM_ALARM, ToneGenerator.MAX_VOLUME);
        } catch (Exception ignored) { siren = null; }
        sirenHigh = false;
        sirenHandler.removeCallbacks(sirenStep);
        sirenHandler.post(sirenStep);
    }

    /** إنذار صفارة متناوبة بين نغمتين (حاد/منخفض) بدل صوت المكالمة، حتى لا يُشتبه بأنه اتصال وارد. */
    private void stepSiren() {
        if (siren == null) return;
        siren.startTone(sirenHigh ? ToneGenerator.TONE_CDMA_HIGH_L : ToneGenerator.TONE_CDMA_LOW_L, 350);
        sirenHigh = !sirenHigh;
        sirenHandler.postDelayed(sirenStep, 350);
    }

    private void clearAlarm() {
        alarmBar.setVisibility(View.GONE);
        if (vibrator != null) vibrator.cancel();
        sirenHandler.removeCallbacks(sirenStep);
        if (siren != null) { siren.release(); siren = null; }
        if (engine != null) engine.reset();
    }

    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] perms, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == 10 && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startCamera();
        else finish();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        clearAlarm();
        if (sensorManager != null) sensorManager.unregisterListener(this);
        analysisExecutor.shutdown();
        if (poseDetector != null) poseDetector.close();
    }
}
