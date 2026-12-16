package com.cameraguard.app;

import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.media.Image;
import android.media.ToneGenerator;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.google.ar.core.Anchor;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Camera;
import com.google.ar.core.Config;
import com.google.ar.core.Frame;
import com.google.ar.core.HitResult;
import com.google.ar.core.Pose;
import com.google.ar.core.Session;
import com.google.ar.core.TrackingState;
import com.google.ar.core.exceptions.CameraNotAvailableException;
import com.google.ar.core.exceptions.NotYetAvailableException;
import com.google.ar.core.exceptions.UnavailableApkTooOldException;
import com.google.ar.core.exceptions.UnavailableArcoreNotInstalledException;
import com.google.ar.core.exceptions.UnavailableDeviceNotCompatibleException;
import com.google.ar.core.exceptions.UnavailableSdkTooOldException;
import com.google.ar.core.exceptions.UnavailableUserDeclinedInstallationException;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.pose.PoseDetection;
import com.google.mlkit.vision.pose.PoseDetector;
import com.google.mlkit.vision.pose.PoseLandmark;
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/**
 * نسخة "AR" من الحارس الذاتي: نفس فكرة SelfGuardActivity، لكن مناطق الرف/الدفع/الباب تُثبَّت
 * كنقاط حقيقية في الفضاء ثلاثي الأبعاد عبر ARCore (بدل الشاشة فقط)، فتبقى فوق مكانها الحقيقي
 * حتى لو تحرك الهاتف أو مشى المستخدم به — تمامًا كتطبيق "Measure" على الآيفون.
 * إن لم يدعم الهاتف ARCore تظهر رسالة وتُغلق الشاشة بدل التعطل (استخدم «الحارس الذاتي» العادي).
 */
public class ArGuardActivity extends ComponentActivity implements GLSurfaceView.Renderer {

    private enum Mode { SHELF, CHECKOUT, DOOR, OUTSIDE, DONE }

    private GLSurfaceView glView;
    private AnchorOverlayView overlay;
    private LinearLayout setupBar, alarmBar;
    private TextView statusText;
    private Button undoBtn, resetBtn, skipBtn, startBtn;

    private Session session;
    private boolean installRequested = false;
    private DisplayRotationHelper rotationHelper;
    private BackgroundRenderer bgRenderer;

    private Mode mode = Mode.SHELF;
    private Anchor shelfAnchor, checkoutAnchor, doorAnchor;
    private boolean checkoutSkipped = false;
    private float[] outsideNormPoint; // نقطة ثابتة على الشاشة فقط (تُستخدم مرة واحدة عند بدء الحراسة)

    private static final float SHELF_HALF_W = 0.35f, SHELF_HALF_H = 0.22f;
    private static final float DOOR_HALF_W = 0.20f, DOOR_HALF_H = 0.55f;

    // تُحدَّث كل إطار GL من إسقاط المرساة الحقيقية؛ يقرؤها خيط الكشف (ML Kit) لتغذية GuardEngine.
    private volatile List<GuardEngine.Pt> liveShelf, liveCheckout;
    private volatile GuardEngine.Pt liveExitA, liveExitB;

    private final AtomicReference<float[]> pendingTap = new AtomicReference<>();

    private PoseDetector poseDetector;
    private GuardEngine engine;
    private volatile boolean guarding = false;
    private volatile boolean poseBusy = false;
    private long lastPoseNanos = 0, lastFrameNanos = 0;
    private int sensorOrientation = 90;

    private ToneGenerator siren;
    private final Handler sirenHandler = new Handler(Looper.getMainLooper());
    private boolean sirenHigh = false;
    private final Runnable sirenStep = this::stepSiren;
    private Vibrator vibrator;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        glView = new GLSurfaceView(this);
        glView.setPreserveEGLContextOnPause(true);
        glView.setEGLContextClientVersion(2);
        glView.setEGLConfigChooser(8, 8, 8, 8, 16, 0);
        glView.setRenderer(this);
        glView.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
        root.addView(glView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        overlay = new AnchorOverlayView(this, null);
        overlay.setTapListener((x, y) -> pendingTap.set(new float[]{x, y}));
        root.addView(overlay, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setupBar = buildSetupBar();
        root.addView(setupBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));

        alarmBar = buildAlarmBar();
        alarmBar.setVisibility(View.GONE);
        root.addView(alarmBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        rotationHelper = new DisplayRotationHelper(this);
        bgRenderer = new BackgroundRenderer();
        updateUi();

        if (ContextCompat.checkSelfPermission(this, android.Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{android.Manifest.permission.CAMERA}, 11);
        }

        PoseDetectorOptions options = new PoseDetectorOptions.Builder()
                .setDetectorMode(PoseDetectorOptions.STREAM_MODE)
                .build();
        poseDetector = PoseDetection.getClient(options);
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
        bar.addView(statusText);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        undoBtn = new Button(this);
        undoBtn.setText("تراجع");
        undoBtn.setOnClickListener(v -> undo());
        row.addView(undoBtn);
        resetBtn = new Button(this);
        resetBtn.setText("إعادة ضبط");
        resetBtn.setOnClickListener(v -> resetZones());
        row.addView(resetBtn);
        skipBtn = new Button(this);
        skipBtn.setText("تخطي");
        skipBtn.setOnClickListener(v -> skipCheckout());
        row.addView(skipBtn);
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

    private void updateUi() {
        skipBtn.setVisibility(mode == Mode.CHECKOUT ? View.VISIBLE : View.GONE);
        undoBtn.setVisibility(mode == Mode.SHELF ? View.GONE : View.VISIBLE);
        startBtn.setEnabled(shelfAnchor != null && doorAnchor != null && outsideNormPoint != null);
        switch (mode) {
            case SHELF: statusText.setText("انقر على مكان الرف الحقيقي بالكاميرا"); break;
            case CHECKOUT: statusText.setText("انقر على مكان الدفع الحقيقي، أو اضغط «تخطي»"); break;
            case DOOR: statusText.setText("انقر على الباب الحقيقي"); break;
            case OUTSIDE: statusText.setText("اضغط نقطة واحدة خارج الباب"); break;
            case DONE: statusText.setText("تم ✓ — المناطق مثبتة على مكانها الحقيقي"); break;
        }
        overlay.setMode(toOverlayMode(mode));
        overlay.setMessage(statusText.getText().toString());
    }

    private AnchorOverlayView.Mode toOverlayMode(Mode m) {
        switch (m) {
            case SHELF: return AnchorOverlayView.Mode.SHELF;
            case CHECKOUT: return AnchorOverlayView.Mode.CHECKOUT;
            case DOOR: return AnchorOverlayView.Mode.DOOR;
            case OUTSIDE: return AnchorOverlayView.Mode.OUTSIDE;
            default: return AnchorOverlayView.Mode.DONE;
        }
    }

    private void skipCheckout() {
        if (mode != Mode.CHECKOUT) return;
        if (checkoutAnchor != null) { checkoutAnchor.detach(); checkoutAnchor = null; }
        checkoutSkipped = true;
        mode = Mode.DOOR;
        runOnUiThread(this::updateUi);
    }

    private void undo() {
        switch (mode) {
            case CHECKOUT:
                if (shelfAnchor != null) { shelfAnchor.detach(); shelfAnchor = null; }
                mode = Mode.SHELF;
                break;
            case DOOR:
                if (checkoutAnchor != null) { checkoutAnchor.detach(); checkoutAnchor = null; }
                mode = checkoutSkipped ? Mode.SHELF : Mode.CHECKOUT;
                checkoutSkipped = false;
                break;
            case OUTSIDE:
                if (doorAnchor != null) { doorAnchor.detach(); doorAnchor = null; }
                mode = Mode.DOOR;
                break;
            case DONE:
                outsideNormPoint = null;
                mode = Mode.OUTSIDE;
                break;
            default:
                break;
        }
        runOnUiThread(this::updateUi);
    }

    private void resetZones() {
        if (shelfAnchor != null) shelfAnchor.detach();
        if (checkoutAnchor != null) checkoutAnchor.detach();
        if (doorAnchor != null) doorAnchor.detach();
        shelfAnchor = checkoutAnchor = doorAnchor = null;
        outsideNormPoint = null;
        checkoutSkipped = false;
        mode = Mode.SHELF;
        runOnUiThread(this::updateUi);
    }

    private void startGuarding() {
        if (liveExitA == null || liveExitB == null || liveShelf == null || outsideNormPoint == null) {
            Toast.makeText(this, "أكمل تحديد الرف والباب أولًا", Toast.LENGTH_SHORT).show();
            return;
        }
        GuardEngine.Config cfg = new GuardEngine.Config(
                new ArrayList<>(liveShelf),
                liveCheckout != null ? new ArrayList<>(liveCheckout) : null,
                liveExitA, liveExitB,
                new GuardEngine.Pt(outsideNormPoint[0], outsideNormPoint[1]));
        engine = new GuardEngine(cfg);
        lastFrameNanos = 0;
        guarding = true;
        setupBar.setVisibility(View.GONE);
    }

    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] perms, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == 11 && (results.length == 0 || results[0] != PackageManager.PERMISSION_GRANTED)) {
            Toast.makeText(this, "إذن الكاميرا مطلوب", Toast.LENGTH_LONG).show();
            finish();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (ContextCompat.checkSelfPermission(this, android.Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return;
        if (session == null) {
            String errorMessage = null;
            try {
                switch (ArCoreApk.getInstance().requestInstall(this, !installRequested)) {
                    case INSTALL_REQUESTED:
                        installRequested = true;
                        return;
                    case INSTALLED:
                        break;
                }
                session = new Session(this);
                Config config = new Config(session);
                config.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL);
                config.setLightEstimationMode(Config.LightEstimationMode.DISABLED);
                config.setFocusMode(Config.FocusMode.AUTO);
                session.configure(config);
                cacheSensorOrientation();
            } catch (UnavailableArcoreNotInstalledException | UnavailableUserDeclinedInstallationException e) {
                errorMessage = "يحتاج هذا الوضع خدمة AR من جوجل وهي غير متاحة هنا";
            } catch (UnavailableApkTooOldException e) {
                errorMessage = "تحتاج خدمة AR على هذا الهاتف تحديثًا غير متاح";
            } catch (UnavailableSdkTooOldException e) {
                errorMessage = "حدّث تطبيق Vigil لأحدث نسخة أولًا";
            } catch (UnavailableDeviceNotCompatibleException e) {
                errorMessage = "هذا الهاتف لا يدعم تقنية AR من جوجل";
            } catch (Exception e) {
                errorMessage = "تعذّر تشغيل وضع AR على هذا الهاتف";
            }
            if (errorMessage != null) {
                fallbackToGyroMode(errorMessage);
                return;
            }
        }
        try {
            session.resume();
        } catch (CameraNotAvailableException e) {
            fallbackToGyroMode("تعذّر فتح الكاميرا لوضع AR");
            return;
        }
        glView.onResume();
        rotationHelper.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (session != null) {
            glView.onPause();
            rotationHelper.onPause();
            session.pause();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        clearAlarm();
        if (session != null) session.close();
        if (poseDetector != null) poseDetector.close();
    }

    /**
     * بديل تلقائي: إذا لم يدعم الهاتف وضع AR (جهاز غير مدعوم، خدمة جوجل غير متاحة، إلخ)
     * ننتقل مباشرة للحارس الذاتي العادي (تعويض الميل بالجيروسكوب) بدل ترك المستخدم بلا شيء.
     */
    private void fallbackToGyroMode(String reason) {
        Toast.makeText(this, reason + " — نستخدم الوضع العادي بدلًا منه", Toast.LENGTH_LONG).show();
        session = null;
        startActivity(new android.content.Intent(this, SelfGuardActivity.class));
        finish();
    }

    private void cacheSensorOrientation() {
        try {
            CameraManager cm = (CameraManager) getSystemService(CAMERA_SERVICE);
            String id = session.getCameraConfig().getCameraId();
            CameraCharacteristics ch = cm.getCameraCharacteristics(id);
            Integer so = ch.get(CameraCharacteristics.SENSOR_ORIENTATION);
            if (so != null) sensorOrientation = so;
        } catch (Exception ignored) { }
    }

    // ===================== GLSurfaceView.Renderer =====================

    @Override
    public void onSurfaceCreated(GL10 gl, EGLConfig config) {
        android.opengl.GLES20.glClearColor(0f, 0f, 0f, 1f);
        bgRenderer.createOnGlThread();
    }

    @Override
    public void onSurfaceChanged(GL10 gl, int width, int height) {
        rotationHelper.onSurfaceChanged(width, height);
        android.opengl.GLES20.glViewport(0, 0, width, height);
    }

    private final float[] viewMatrix = new float[16];
    private final float[] projMatrix = new float[16];
    private final float[] viewProj = new float[16];

    @Override
    public void onDrawFrame(GL10 gl) {
        android.opengl.GLES20.glClear(android.opengl.GLES20.GL_COLOR_BUFFER_BIT | android.opengl.GLES20.GL_DEPTH_BUFFER_BIT);
        if (session == null) return;
        rotationHelper.updateSessionIfNeeded(session);
        try {
            session.setCameraTextureName(bgRenderer.getTextureId());
            Frame frame = session.update();
            Camera camera = frame.getCamera();

            if (frame.hasDisplayGeometryChanged()) {
                bgRenderer.updateTexCoords(computeTexCoords(frame));
            }
            bgRenderer.draw();

            if (camera.getTrackingState() != TrackingState.TRACKING) return;

            camera.getViewMatrix(viewMatrix, 0);
            camera.getProjectionMatrix(projMatrix, 0, 0.05f, 50f);
            Matrix.multiplyMM(viewProj, 0, projMatrix, 0, viewMatrix, 0);

            float[] tap = pendingTap.getAndSet(null);
            if (tap != null) handleTap(frame, tap[0], tap[1]);

            updateProjections();
            maybeRunPoseDetection(frame);
        } catch (CameraNotAvailableException ignored) {
        } catch (Throwable ignored) {
            // لا نكسر حلقة الرسم أبدًا بسبب خطأ عابر بإطار واحد.
        }
    }

    private final float[] baseUv = {0f, 1f, 1f, 1f, 0f, 0f, 1f, 0f};
    private java.nio.FloatBuffer baseUvBuf, outUvBuf;

    private float[] computeTexCoords(Frame frame) {
        if (baseUvBuf == null) {
            java.nio.ByteBuffer bb = java.nio.ByteBuffer.allocateDirect(baseUv.length * 4);
            bb.order(java.nio.ByteOrder.nativeOrder());
            baseUvBuf = bb.asFloatBuffer();
            baseUvBuf.put(baseUv);
            java.nio.ByteBuffer bb2 = java.nio.ByteBuffer.allocateDirect(baseUv.length * 4);
            bb2.order(java.nio.ByteOrder.nativeOrder());
            outUvBuf = bb2.asFloatBuffer();
        }
        baseUvBuf.position(0);
        outUvBuf.position(0);
        frame.transformDisplayUvCoords(baseUvBuf, outUvBuf);
        outUvBuf.position(0);
        float[] out = new float[8];
        outUvBuf.get(out);
        return out;
    }

    private void handleTap(Frame frame, float x, float y) {
        if (mode == Mode.OUTSIDE) {
            int w = overlay.getWidth(), h = overlay.getHeight();
            if (w <= 0 || h <= 0) return;
            final float[] p = {x / w, y / h};
            runOnUiThread(() -> { outsideNormPoint = p; mode = Mode.DONE; updateUi(); });
            return;
        }
        if (mode != Mode.SHELF && mode != Mode.CHECKOUT && mode != Mode.DOOR) return;
        List<HitResult> hits;
        try { hits = frame.hitTest(x, y); } catch (Exception e) { return; }
        if (hits.isEmpty()) {
            runOnUiThread(() -> Toast.makeText(this, "لم أجد سطحًا هناك، جرّب نقطة أخرى", Toast.LENGTH_SHORT).show());
            return;
        }
        Anchor anchor = hits.get(0).createAnchor();
        final Mode placedIn = mode;
        switch (placedIn) {
            case SHELF:
                if (shelfAnchor != null) shelfAnchor.detach();
                shelfAnchor = anchor;
                break;
            case CHECKOUT:
                if (checkoutAnchor != null) checkoutAnchor.detach();
                checkoutAnchor = anchor;
                break;
            case DOOR:
                if (doorAnchor != null) doorAnchor.detach();
                doorAnchor = anchor;
                break;
            default:
                break;
        }
        runOnUiThread(() -> {
            if (placedIn == Mode.SHELF) mode = Mode.CHECKOUT;
            else if (placedIn == Mode.CHECKOUT) mode = Mode.DOOR;
            else if (placedIn == Mode.DOOR) mode = Mode.OUTSIDE;
            updateUi();
        });
    }

    /** يحسب إسقاط كل منطقة على الشاشة هذا الإطار، ويرسلها لطبقة الرسم ولمنطق الحراسة معًا. */
    private void updateProjections() {
        float[][] shelfScreen = cornersFor(shelfAnchor, SHELF_HALF_W, SHELF_HALF_H);
        float[][] checkoutScreen = cornersFor(checkoutAnchor, SHELF_HALF_W, SHELF_HALF_H);
        float[][] doorScreen = cornersFor(doorAnchor, DOOR_HALF_W, DOOR_HALF_H);
        float[] outsideScreen = (mode == Mode.DONE && outsideNormPoint != null) ? outsideNormPoint : null;

        liveShelf = shelfScreen != null ? toPts(shelfScreen) : liveShelf;
        liveCheckout = checkoutScreen != null ? toPts(checkoutScreen) : (checkoutAnchor == null ? null : liveCheckout);
        if (doorScreen != null) {
            liveExitA = midpoint(doorScreen[0], doorScreen[1]);
            liveExitB = midpoint(doorScreen[2], doorScreen[3]);
        }

        overlay.updateProjection(shelfScreen, checkoutScreen, doorScreen, outsideScreen);
    }

    private List<GuardEngine.Pt> toPts(float[][] poly) {
        List<GuardEngine.Pt> l = new ArrayList<>();
        for (float[] p : poly) l.add(new GuardEngine.Pt(p[0], p[1]));
        return l;
    }

    private GuardEngine.Pt midpoint(float[] a, float[] b) {
        return new GuardEngine.Pt((a[0] + b[0]) / 2.0, (a[1] + b[1]) / 2.0);
    }

    /** يبني زوايا المستطيل الأربع حول مرساة ARCore بحجم ثابت بالأمتار، ثم يسقطها على الشاشة. */
    private float[][] cornersFor(Anchor anchor, float halfW, float halfH) {
        if (anchor == null || anchor.getTrackingState() != TrackingState.TRACKING) return null;
        Pose p = anchor.getPose();
        float[] c = p.getTranslation();
        float[] right = p.getXAxis();
        float[] up = p.getYAxis();
        float[][] world = new float[4][3];
        for (int i = 0; i < 3; i++) {
            world[0][i] = c[i] + right[i] * (-halfW) + up[i] * (halfH);
            world[1][i] = c[i] + right[i] * (halfW) + up[i] * (halfH);
            world[2][i] = c[i] + right[i] * (halfW) + up[i] * (-halfH);
            world[3][i] = c[i] + right[i] * (-halfW) + up[i] * (-halfH);
        }
        float[][] screen = new float[4][];
        for (int i = 0; i < 4; i++) {
            screen[i] = project(world[i]);
            if (screen[i] == null) return null;
        }
        return screen;
    }

    private float[] project(float[] world) {
        float[] clip = new float[4];
        float[] w4 = {world[0], world[1], world[2], 1f};
        Matrix.multiplyMV(clip, 0, viewProj, 0, w4, 0);
        if (clip[3] <= 0.01f) return null;
        float ndcX = clip[0] / clip[3], ndcY = clip[1] / clip[3];
        return new float[]{(ndcX + 1f) / 2f, (1f - ndcY) / 2f};
    }

    // ===================== كشف الجسم (ML Kit) =====================

    private void maybeRunPoseDetection(Frame frame) {
        if (!guarding || poseBusy) return;
        long now = System.nanoTime();
        if (now - lastPoseNanos < 90_000_000L) return;
        Image image;
        try {
            image = frame.acquireCameraImage();
        } catch (NotYetAvailableException e) {
            return;
        } catch (Exception e) {
            return;
        }
        lastPoseNanos = now;
        poseBusy = true;
        int deviceDegrees = getWindowManager().getDefaultDisplay().getRotation() * 90;
        int rotation = ((sensorOrientation - deviceDegrees) % 360 + 360) % 360;
        InputImage input;
        try {
            input = InputImage.fromMediaImage(image, rotation);
        } catch (Exception e) {
            image.close();
            poseBusy = false;
            return;
        }
        int w = input.getWidth(), h = input.getHeight();
        poseDetector.process(input)
                .addOnSuccessListener(pose -> onPose(pose, w, h))
                .addOnCompleteListener(t -> { image.close(); poseBusy = false; });
    }

    private static final float MIN_LIKELIHOOD = 0.6f;

    private boolean sure(PoseLandmark lm) {
        return lm != null && lm.getInFrameLikelihood() >= MIN_LIKELIHOOD;
    }

    private void onPose(com.google.mlkit.vision.pose.Pose pose, int w, int h) {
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

        List<GuardEngine.Pt> wrists = new ArrayList<>();
        if (sure(lw)) wrists.add(new GuardEngine.Pt(lw.getPosition().x / w, lw.getPosition().y / h));
        if (sure(rw)) wrists.add(new GuardEngine.Pt(rw.getPosition().x / w, rw.getPosition().y / h));

        // تحديث المناطق كل إطار من مواضعها الحقيقية الحالية (AR) قبل التقييم مباشرة.
        GuardEngine.Config cfg = engine.config();
        List<GuardEngine.Pt> ls = liveShelf, lc = liveCheckout;
        GuardEngine.Pt lea = liveExitA, leb = liveExitB;
        if (ls != null) cfg.shelf = ls;
        cfg.checkout = lc;
        if (lea != null && leb != null) { cfg.exitA = lea; cfg.exitB = leb; }

        long now = System.nanoTime();
        double dt = lastFrameNanos == 0 ? 0.1 : Math.min(0.5, (now - lastFrameNanos) / 1_000_000_000.0);
        lastFrameNanos = now;

        boolean alarm = engine.update(new GuardEngine.Pt(fx / w, fy / h), wrists, dt);
        if (alarm) runOnUiThread(this::raiseAlarm);
    }

    @SuppressLint("UnsafeOptInUsageError")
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
}
