package com.cameraguard.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

/**
 * طبقة رسم فقط (لا تحمل منطق AR): تعرض مضلعات المناطق الثلاث بعد إسقاطها من الفضاء
 * ثلاثي الأبعاد على الشاشة كل إطار، فتبدو ملتصقة بمكانها الحقيقي حتى لو تحرك الهاتف أو مشى
 * المستخدم. تمرر لمسة الإعداد للنشاط (الذي يطلب من ARCore تثبيت نقطة في العالم الحقيقي).
 */
public class AnchorOverlayView extends View {
    public enum Mode { SHELF, CHECKOUT, DOOR, OUTSIDE, DONE }

    public interface TapListener { void onTap(float xPx, float yPx); }

    private Mode mode = Mode.SHELF;
    private TapListener tapListener;
    private String message = "";

    private float[][] shelfPoly, checkoutPoly, doorPoly;
    private float[] outsidePoint;

    private final Paint shelfPaint = fill(0x66FFD400);
    private final Paint checkoutPaint = fill(0x663D7BFF);
    private final Paint doorPaint = fill(0x99FF3B30);
    private final Paint doorStroke = stroke(0xFFFF3B30);
    private final Paint textPaint = new Paint();
    private final Paint markerPaint = fill(0xFF34C759);

    public AnchorOverlayView(Context c, AttributeSet a) {
        super(c, a);
        textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(34);
        textPaint.setAntiAlias(true);
        setClickable(true);
    }

    public void setTapListener(TapListener l) { tapListener = l; }
    public void setMode(Mode m) { mode = m; postInvalidate(); }
    public void setMessage(String m) { message = m; }

    /** يُستدعى من النشاط كل إطار بنقاط المضلعات بعد الإسقاط (null = لم تُحدَّد بعد). */
    public void updateProjection(float[][] shelf, float[][] checkout, float[][] door, float[] outside) {
        shelfPoly = shelf; checkoutPoly = checkout; doorPoly = door; outsidePoint = outside;
        postInvalidate();
    }

    @Override
    public boolean onTouchEvent(MotionEvent ev) {
        if (ev.getAction() == MotionEvent.ACTION_DOWN && tapListener != null) {
            tapListener.onTap(ev.getX(), ev.getY());
            return true;
        }
        return true;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        boolean review = mode == Mode.DONE;
        if ((review || mode == Mode.SHELF) && shelfPoly != null) drawPoly(canvas, shelfPoly, shelfPaint, null);
        if ((review || mode == Mode.CHECKOUT) && checkoutPoly != null) drawPoly(canvas, checkoutPoly, checkoutPaint, null);
        if ((review || mode == Mode.DOOR || mode == Mode.OUTSIDE) && doorPoly != null) {
            drawPoly(canvas, doorPoly, doorPaint, doorStroke);
            canvas.drawText("🚪 الباب", doorPoly[0][0] * getWidth(), doorPoly[0][1] * getHeight() - 16, textPaint);
        }
        if (outsidePoint != null) {
            canvas.drawCircle(outsidePoint[0] * getWidth(), outsidePoint[1] * getHeight(), 16, markerPaint);
        }
        canvas.drawText(message, 20, 48, textPaint);
    }

    private void drawPoly(Canvas canvas, float[][] pts, Paint fill, Paint stroke) {
        int w = getWidth(), h = getHeight();
        Path path = new Path();
        path.moveTo(pts[0][0] * w, pts[0][1] * h);
        for (int i = 1; i < pts.length; i++) path.lineTo(pts[i][0] * w, pts[i][1] * h);
        path.close();
        canvas.drawPath(path, fill);
        if (stroke != null) canvas.drawPath(path, stroke);
    }

    private static Paint fill(int color) {
        Paint p = new Paint();
        p.setColor(color);
        p.setAntiAlias(true);
        return p;
    }

    private static Paint stroke(int color) {
        Paint p = fill(color);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(8);
        return p;
    }
}
