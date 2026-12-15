package com.cameraguard.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

/**
 * طبقة شفافة فوق معاينة الكاميرا: يرسم عليها المستخدم بإصبعه
 * ثلاث مناطق بالترتيب: الرف (أصفر)، الدفع (أزرق)، ثم خط الباب (أحمر).
 * كل القياسات نسبية (0..1) بحجم العرض، لتُستخدم مباشرة في GuardEngine.
 */
public class ZoneOverlayView extends View {
    public enum Mode { SHELF, CHECKOUT, DOOR, DONE }

    public interface Listener { void onModeChanged(Mode m); }

    private Mode mode = Mode.SHELF;
    private Listener listener;
    private float startX, startY, curX, curY;
    private boolean dragging = false;

    private RectF shelf, checkout;
    private float[] doorLine;     // x1,y1,x2,y2
    private float[] outsidePoint; // x,y

    private final Paint shelfPaint = paint(0x66FFD400);
    private final Paint checkoutPaint = paint(0x663D7BFF);
    private final Paint doorPaint = paint(0xFFFF3B30);
    private final Paint textPaint = new Paint();

    public ZoneOverlayView(Context c, AttributeSet a) {
        super(c, a);
        doorPaint.setStrokeWidth(10);
        textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(36);
        textPaint.setAntiAlias(true);
        setClickable(true);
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
        mode = Mode.SHELF; shelf = null; checkout = null; doorLine = null; outsidePoint = null;
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    public void undo() {
        if (mode == Mode.DONE) { mode = Mode.DOOR; doorLine = null; outsidePoint = null; }
        else if (mode == Mode.DOOR) { mode = Mode.CHECKOUT; checkout = null; }
        else if (mode == Mode.CHECKOUT) { mode = Mode.SHELF; shelf = null; }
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
                if (mode == Mode.DOOR && doorLine != null) {
                    // اللمسة الثالثة (بعد سحب الخط) تحدد نقطة "الخارج"
                    outsidePoint = new float[]{nx, ny};
                    mode = Mode.DONE;
                    invalidate();
                    if (listener != null) listener.onModeChanged(mode);
                    return true;
                }
                if (mode == Mode.DONE) return true;
                startX = curX = nx; startY = curY = ny; dragging = true; invalidate();
                return true;
            case MotionEvent.ACTION_MOVE:
                if (dragging) { curX = nx; curY = ny; invalidate(); }
                return true;
            case MotionEvent.ACTION_UP:
                if (!dragging) return true;
                dragging = false;
                finishShape(startX, startY, curX, curY);
                return true;
        }
        return super.onTouchEvent(ev);
    }

    private void finishShape(float x1, float y1, float x2, float y2) {
        if (mode == Mode.SHELF) {
            shelf = new RectF(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
            mode = Mode.CHECKOUT;
        } else if (mode == Mode.CHECKOUT) {
            checkout = new RectF(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
            mode = Mode.DOOR;
        } else if (mode == Mode.DOOR) {
            doorLine = new float[]{x1, y1, x2, y2};
            // ننتظر لمسة واحدة أخرى لتحديد جهة "الخارج"؛ نترك الوضع كما هو حتى تصل تلك اللمسة
        }
        invalidate();
        if (listener != null) listener.onModeChanged(mode);
    }

    public RectF shelfRect() { return shelf; }
    public RectF checkoutRect() { return checkout; }
    public float[] doorLine() { return doorLine; }
    public float[] outsidePoint() { return outsidePoint; }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth(), h = getHeight();
        if (shelf != null) canvas.drawRect(toPx(shelf, w, h), shelfPaint);
        if (checkout != null) canvas.drawRect(toPx(checkout, w, h), checkoutPaint);
        if (doorLine != null) canvas.drawLine(doorLine[0] * w, doorLine[1] * h, doorLine[2] * w, doorLine[3] * h, doorPaint);
        if (outsidePoint != null) canvas.drawCircle(outsidePoint[0] * w, outsidePoint[1] * h, 14, doorPaint);
        if (dragging) {
            RectF r = new RectF(Math.min(startX, curX) * w, Math.min(startY, curY) * h, Math.max(startX, curX) * w, Math.max(startY, curY) * h);
            Paint p = mode == Mode.SHELF ? shelfPaint : checkoutPaint;
            canvas.drawRect(r, p);
        }
        canvas.drawText(hint(), 20, 48, textPaint);
    }

    private String hint() {
        switch (mode) {
            case SHELF: return "اسحب إصبعك لتحديد منطقة الرف";
            case CHECKOUT: return "اسحب إصبعك لتحديد منطقة الدفع (الكاشير)";
            case DOOR: return doorLine == null ? "اسحب خطًا عند الباب" : "اضغط نقطة خارج الباب";
            default: return "تم ✓";
        }
    }

    private RectF toPx(RectF n, int w, int h) {
        return new RectF(n.left * w, n.top * h, n.right * w, n.bottom * h);
    }
}
