package com.cameraguard.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

/**
 * طبقة شفافة فوق معاينة الكاميرا: ثلاثة مربعات جاهزة (الرف، الدفع، والباب كباب واقف أحمر)
 * يسحبها المستخدم بإصبعه من جسمها لنقلها فوق المكان الحقيقي، أو من زواياها لتغيير حجمها.
 * كل القياسات نسبية (0..1) بحجم العرض، لتُستخدم مباشرة في GuardEngine.
 */
public class ZoneOverlayView extends View {
    public enum Mode { SHELF, CHECKOUT, DOOR, OUTSIDE, DONE }

    public interface Listener { void onModeChanged(Mode m); }

    private Mode mode = Mode.SHELF;
    private Listener listener;

    private RectF shelf, checkout, doorRect;
    private float[] outsidePoint; // x,y
    private boolean skipCheckout = false;

    // أثناء السحب: إما زاوية (0..3) أو نقل كامل الشكل (عندها نحفظ إزاحة اللمسة عن الزاوية العلوية اليسرى)
    private int dragHandle = -1;
    private boolean dragWhole = false;
    private float dragOffX, dragOffY;
    private static final float HANDLE_R = 0.05f; // نصف قطر نقطة اللمس (نسبي)

    private final Paint shelfPaint = paint(0x66FFD400);
    private final Paint checkoutPaint = paint(0x663D7BFF);
    private final Paint doorPaint = paint(0x99FF3B30);
    private final Paint doorStroke = paint(0xFFFF3B30);
    private final Paint handlePaint = paint(0xFFFFFFFF);
    private final Paint textPaint = new Paint();

    public ZoneOverlayView(Context c, AttributeSet a) {
        super(c, a);
        doorStroke.setStyle(Paint.Style.STROKE);
        doorStroke.setStrokeWidth(8);
        textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(34);
        textPaint.setAntiAlias(true);
        setClickable(true);
        initDefaults();
    }

    // المناطق الثلاث تبدأ في الجزء الأعلى من الشاشة حتى لا تتداخل مع أزرار الإعداد أسفل الشاشة.
    private void initDefaults() {
        shelf = new RectF(0.10f, 0.14f, 0.90f, 0.38f);
        checkout = new RectF(0.10f, 0.44f, 0.90f, 0.62f);
        doorRect = new RectF(0.40f, 0.14f, 0.60f, 0.62f);
    }

    private static Paint paint(int color) {
        Paint p = new Paint();
        p.setColor(color);
        p.setAntiAlias(true);
        return p;
    }

    public void setListener(Listener l) { listener = l; }
    public Mode getMode() { return mode; }

    public void reset() {
        mode = Mode.SHELF; skipCheckout = false; outsidePoint = null; dragHandle = -1; dragWhole = false;
        initDefaults();
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    public void undo() {
        if (mode == Mode.DONE || mode == Mode.OUTSIDE) { mode = Mode.DOOR; outsidePoint = null; }
        else if (mode == Mode.DOOR) mode = skipCheckout ? Mode.SHELF : Mode.CHECKOUT;
        else if (mode == Mode.CHECKOUT) mode = Mode.SHELF;
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    /** ينتقل للخطوة التالية بعد ضبط الشكل الحالي. */
    public void confirmStep() {
        if (mode == Mode.SHELF) mode = Mode.CHECKOUT;
        else if (mode == Mode.CHECKOUT) mode = Mode.DOOR;
        else if (mode == Mode.DOOR) mode = Mode.OUTSIDE;
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    /** يتخطى تحديد منطقة الدفع (اختيارية). */
    public void skipCheckout() {
        if (mode != Mode.CHECKOUT) return;
        checkout = null;
        skipCheckout = true;
        mode = Mode.DOOR;
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    public boolean isComplete() { return shelf != null && doorRect != null && outsidePoint != null; }

    private RectF activeRect() {
        if (mode == Mode.SHELF) return shelf;
        if (mode == Mode.CHECKOUT) return checkout;
        if (mode == Mode.DOOR) return doorRect;
        return null;
    }

    @Override
    public boolean onTouchEvent(MotionEvent ev) {
        float nx = ev.getX() / Math.max(1, getWidth());
        float ny = ev.getY() / Math.max(1, getHeight());
        switch (ev.getAction()) {
            case MotionEvent.ACTION_DOWN: {
                if (mode == Mode.OUTSIDE) {
                    outsidePoint = new float[]{nx, ny};
                    mode = Mode.DONE;
                    invalidate();
                    if (listener != null) listener.onModeChanged(mode);
                    return true;
                }
                if (mode == Mode.DONE) return true;
                RectF r = activeRect();
                if (r == null) return true;
                dragHandle = nearestHandle(r, nx, ny);
                dragWhole = false;
                if (dragHandle < 0 && r.contains(nx, ny)) {
                    dragWhole = true;
                    dragOffX = nx - r.left; dragOffY = ny - r.top;
                }
                return true;
            }
            case MotionEvent.ACTION_MOVE:
                if (dragHandle >= 0) { moveHandle(dragHandle, nx, ny); invalidate(); }
                else if (dragWhole) { moveWhole(nx - dragOffX, ny - dragOffY); invalidate(); }
                return true;
            case MotionEvent.ACTION_UP:
                dragHandle = -1; dragWhole = false;
                return true;
        }
        return super.onTouchEvent(ev);
    }

    private int nearestHandle(RectF r, float nx, float ny) {
        float[][] corners = {{r.left, r.top}, {r.right, r.top}, {r.right, r.bottom}, {r.left, r.bottom}};
        int best = -1;
        float bestD = HANDLE_R;
        for (int i = 0; i < 4; i++) {
            float d = dist(nx, ny, corners[i][0], corners[i][1]);
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    }

    private float dist(float x1, float y1, float x2, float y2) {
        float dx = x1 - x2, dy = y1 - y2;
        return (float) Math.sqrt(dx * dx + dy * dy);
    }

    private void moveHandle(int h, float nx, float ny) {
        RectF r = activeRect();
        if (r == null) return;
        nx = clamp01(nx); ny = clamp01(ny);
        switch (h) {
            case 0: r.left = nx; r.top = ny; break;
            case 1: r.right = nx; r.top = ny; break;
            case 2: r.right = nx; r.bottom = ny; break;
            case 3: r.left = nx; r.bottom = ny; break;
        }
    }

    private void moveWhole(float newLeft, float newTop) {
        RectF r = activeRect();
        if (r == null) return;
        float w = r.width(), h = r.height();
        newLeft = Math.max(0f, Math.min(1f - w, newLeft));
        newTop = Math.max(0f, Math.min(1f - h, newTop));
        r.set(newLeft, newTop, newLeft + w, newTop + h);
    }

    private float clamp01(float v) { return Math.max(0f, Math.min(1f, v)); }

    public RectF shelfRect() { return shelf; }
    public RectF checkoutRect() { return checkout; }
    public RectF doorRect() { return doorRect; }
    public float[] outsidePoint() { return outsidePoint; }

    private float anchorDx = 0, anchorDy = 0; // إزاحة تعويض ميل الهاتف أثناء الحراسة فقط

    public void setAnchorOffset(float dx, float dy) { anchorDx = dx; anchorDy = dy; postInvalidate(); }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth(), h = getHeight();
        boolean review = mode == Mode.DONE;
        float dx = review ? anchorDx : 0f, dy = review ? anchorDy : 0f;
        // يظهر شكل واحد فقط في كل خطوة (المرحلة الحالية)، وتظهر كل الأشكال معًا للمراجعة بعد الانتهاء فقط.
        if (review || mode == Mode.SHELF) drawRectWithHandles(canvas, shelf, w, h, dx, dy, shelfPaint, null, mode == Mode.SHELF);
        if ((review || mode == Mode.CHECKOUT) && checkout != null) drawRectWithHandles(canvas, checkout, w, h, dx, dy, checkoutPaint, null, mode == Mode.CHECKOUT);
        if (review || mode == Mode.DOOR || mode == Mode.OUTSIDE) {
            drawRectWithHandles(canvas, doorRect, w, h, dx, dy, doorPaint, doorStroke, mode == Mode.DOOR);
            RectF px = toPx(doorRect, w, h, dx, dy);
            canvas.drawText("🚪 الباب", px.centerX() - 40, px.top - 16, textPaint);
        }
        if (outsidePoint != null) canvas.drawCircle((outsidePoint[0] + dx) * w, (outsidePoint[1] + dy) * h, 14, doorStroke);
        canvas.drawText(hint(), 20, 48, textPaint);
    }

    private RectF toPx(RectF n, int w, int h, float dx, float dy) {
        return new RectF((n.left + dx) * w, (n.top + dy) * h, (n.right + dx) * w, (n.bottom + dy) * h);
    }

    private void drawRectWithHandles(Canvas canvas, RectF n, int w, int h, float dx, float dy, Paint fill, Paint stroke, boolean active) {
        RectF px = toPx(n, w, h, dx, dy);
        canvas.drawRect(px, fill);
        if (stroke != null) canvas.drawRect(px, stroke);
        if (!active) return;
        float[][] corners = {{px.left, px.top}, {px.right, px.top}, {px.right, px.bottom}, {px.left, px.bottom}};
        for (float[] c : corners) canvas.drawCircle(c[0], c[1], 18, handlePaint);
    }

    private String hint() {
        switch (mode) {
            case SHELF: return "اسحب من داخل المربع لنقله فوق الرف، أو من زواياه لتكبيره";
            case CHECKOUT: return "اسحب المربع فوق منطقة الدفع، أو اضغط «تخطي»";
            case DOOR: return "اسحب الباب الأحمر فوق الباب الحقيقي، ثم «التالي»";
            case OUTSIDE: return "اضغط نقطة واحدة خارج الباب";
            default: return "تم ✓";
        }
    }
}
