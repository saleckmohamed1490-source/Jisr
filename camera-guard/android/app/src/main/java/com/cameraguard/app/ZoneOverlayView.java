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
 * طبقة شفافة فوق معاينة الكاميرا: شبكة جاهزة (مربع الرف، مربع الدفع، خط الباب)
 * بأطراف يسحبها المستخدم بإصبعه ليضبط حجمها ومكانها، بدل رسمها من الصفر.
 * كل القياسات نسبية (0..1) بحجم العرض، لتُستخدم مباشرة في GuardEngine.
 */
public class ZoneOverlayView extends View {
    public enum Mode { SHELF, CHECKOUT, DOOR, OUTSIDE, DONE }

    public interface Listener { void onModeChanged(Mode m); }

    private Mode mode = Mode.SHELF;
    private Listener listener;

    private RectF shelf, checkout;
    private float[] doorLine;     // x1,y1,x2,y2
    private float[] outsidePoint; // x,y
    private boolean skipCheckout = false;

    private int dragHandle = -1; // 0..3 لمربع (الزوايا)، 0/1 لخط الباب
    private static final float HANDLE_R = 0.035f; // نصف قطر نقطة اللمس (نسبي لأصغر بُعد)

    private float anchorDx = 0, anchorDy = 0; // إزاحة تعويض ميل الهاتف أثناء الحراسة فقط

    public void setAnchorOffset(float dx, float dy) { anchorDx = dx; anchorDy = dy; postInvalidate(); }

    private final Paint shelfPaint = paint(0x66FFD400);
    private final Paint checkoutPaint = paint(0x663D7BFF);
    private final Paint doorPaint = paint(0xFFFF3B30);
    private final Paint handlePaint = paint(0xFFFFFFFF);
    private final Paint textPaint = new Paint();

    public ZoneOverlayView(Context c, AttributeSet a) {
        super(c, a);
        doorPaint.setStrokeWidth(10);
        textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(36);
        textPaint.setAntiAlias(true);
        setClickable(true);
        initDefaults();
    }

    private void initDefaults() {
        shelf = new RectF(0.12f, 0.35f, 0.88f, 0.60f);
        checkout = new RectF(0.12f, 0.68f, 0.88f, 0.88f);
        doorLine = new float[]{0.15f, 0.92f, 0.85f, 0.92f};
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
        mode = Mode.SHELF; skipCheckout = false; outsidePoint = null; dragHandle = -1;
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

    /** ينتقل للخطوة التالية بعد ضبط الشكل الحالي بالسحب. */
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

    public boolean isComplete() { return shelf != null && doorLine != null && outsidePoint != null; }

    @Override
    public boolean onTouchEvent(MotionEvent ev) {
        float nx = ev.getX() / Math.max(1, getWidth());
        float ny = ev.getY() / Math.max(1, getHeight());
        switch (ev.getAction()) {
            case MotionEvent.ACTION_DOWN:
                if (mode == Mode.OUTSIDE) {
                    outsidePoint = new float[]{nx, ny};
                    mode = Mode.DONE;
                    invalidate();
                    if (listener != null) listener.onModeChanged(mode);
                    return true;
                }
                if (mode == Mode.DONE) return true;
                dragHandle = nearestHandle(nx, ny);
                return true;
            case MotionEvent.ACTION_MOVE:
                if (dragHandle >= 0) { moveHandle(dragHandle, nx, ny); invalidate(); }
                return true;
            case MotionEvent.ACTION_UP:
                dragHandle = -1;
                return true;
        }
        return super.onTouchEvent(ev);
    }

    private int nearestHandle(float nx, float ny) {
        if (mode == Mode.DOOR) {
            float d0 = dist(nx, ny, doorLine[0], doorLine[1]);
            float d1 = dist(nx, ny, doorLine[2], doorLine[3]);
            float best = Math.min(d0, d1);
            if (best > HANDLE_R * 2.5f) return -1;
            return d0 <= d1 ? 0 : 1;
        }
        RectF r = mode == Mode.SHELF ? shelf : checkout;
        if (r == null) return -1;
        float[][] corners = {{r.left, r.top}, {r.right, r.top}, {r.right, r.bottom}, {r.left, r.bottom}};
        int best = -1;
        float bestD = HANDLE_R * 2.5f;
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
        nx = clamp01(nx); ny = clamp01(ny);
        if (mode == Mode.DOOR) {
            if (h == 0) { doorLine[0] = nx; doorLine[1] = ny; }
            else { doorLine[2] = nx; doorLine[3] = ny; }
            return;
        }
        RectF r = mode == Mode.SHELF ? shelf : checkout;
        if (r == null) return;
        switch (h) {
            case 0: r.left = nx; r.top = ny; break;
            case 1: r.right = nx; r.top = ny; break;
            case 2: r.right = nx; r.bottom = ny; break;
            case 3: r.left = nx; r.bottom = ny; break;
        }
    }

    private float clamp01(float v) { return Math.max(0f, Math.min(1f, v)); }

    public RectF shelfRect() { return shelf; }
    public RectF checkoutRect() { return checkout; }
    public float[] doorLine() { return doorLine; }
    public float[] outsidePoint() { return outsidePoint; }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth(), h = getHeight();
        boolean review = mode == Mode.DONE;
        // تعويض ميل الهاتف لا يُطبَّق إلا أثناء الحراسة الفعلية (DONE)، لا أثناء ضبط المناطق.
        float dx = review ? anchorDx : 0f, dy = review ? anchorDy : 0f;
        // يظهر شكل واحد فقط في كل خطوة (المرحلة الحالية)، وتظهر كل الأشكال معًا للمراجعة بعد الانتهاء فقط.
        if (review || mode == Mode.SHELF) drawRectWithHandles(canvas, shelf, w, h, dx, dy, shelfPaint, mode == Mode.SHELF);
        if ((review || mode == Mode.CHECKOUT) && checkout != null) drawRectWithHandles(canvas, checkout, w, h, dx, dy, checkoutPaint, mode == Mode.CHECKOUT);
        if (review || mode == Mode.DOOR || mode == Mode.OUTSIDE) {
            float x1 = (doorLine[0] + dx) * w, y1 = (doorLine[1] + dy) * h;
            float x2 = (doorLine[2] + dx) * w, y2 = (doorLine[3] + dy) * h;
            canvas.drawLine(x1, y1, x2, y2, doorPaint);
            canvas.drawText("🚪 الباب", (x1 + x2) / 2, (y1 + y2) / 2 - 24, textPaint);
            if (mode == Mode.DOOR) {
                canvas.drawCircle(x1, y1, 18, handlePaint);
                canvas.drawCircle(x2, y2, 18, handlePaint);
            }
        }
        if (outsidePoint != null) canvas.drawCircle((outsidePoint[0] + dx) * w, (outsidePoint[1] + dy) * h, 14, doorPaint);
        canvas.drawText(hint(), 20, 48, textPaint);
    }

    private void drawRectWithHandles(Canvas canvas, RectF n, int w, int h, float dx, float dy, Paint fill, boolean active) {
        RectF px = new RectF((n.left + dx) * w, (n.top + dy) * h, (n.right + dx) * w, (n.bottom + dy) * h);
        canvas.drawRect(px, fill);
        if (!active) return;
        float[][] corners = {{px.left, px.top}, {px.right, px.top}, {px.right, px.bottom}, {px.left, px.bottom}};
        for (float[] c : corners) canvas.drawCircle(c[0], c[1], 18, handlePaint);
    }

    private String hint() {
        switch (mode) {
            case SHELF: return "اسحب زوايا المربع الأصفر فوق الرف، ثم اضغط «التالي»";
            case CHECKOUT: return "اسحب زوايا المربع الأزرق فوق منطقة الدفع، أو اضغط «تخطي»";
            case DOOR: return "اسحب طرفي الخط الأحمر على الباب، ثم اضغط «التالي»";
            case OUTSIDE: return "اضغط نقطة واحدة خارج الباب";
            default: return "تم ✓ — لا تحرك الهاتف بعد الآن";
        }
    }
}
