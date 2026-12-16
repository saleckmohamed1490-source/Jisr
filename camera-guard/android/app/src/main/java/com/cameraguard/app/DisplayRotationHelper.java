package com.cameraguard.app;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.view.Display;
import android.view.WindowManager;

import com.google.ar.core.Session;

/** يبلّغ جلسة ARCore بدوران الشاشة وأبعادها حتى يكون إسقاط الصورة/المناطق صحيحًا. */
final class DisplayRotationHelper implements DisplayManager.DisplayListener {
    private boolean changed = true;
    private int rotation;
    private final Display display;
    private final Context context;

    DisplayRotationHelper(Context context) {
        this.context = context;
        DisplayManager dm = (DisplayManager) context.getSystemService(Context.DISPLAY_SERVICE);
        dm.registerDisplayListener(this, null);
        WindowManager wm = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
        display = wm.getDefaultDisplay();
    }

    void onResume() {
        DisplayManager dm = (DisplayManager) context.getSystemService(Context.DISPLAY_SERVICE);
        dm.registerDisplayListener(this, null);
    }

    void onPause() {
        DisplayManager dm = (DisplayManager) context.getSystemService(Context.DISPLAY_SERVICE);
        dm.unregisterDisplayListener(this);
    }

    void onSurfaceChanged(int w, int h) { changed = true; width = w; height = h; }

    private int width, height;

    void updateSessionIfNeeded(Session session) {
        if (changed) {
            display.getRotation();
            session.setDisplayGeometry(display.getRotation(), width, height);
            changed = false;
        }
    }

    @Override public void onDisplayAdded(int displayId) { }
    @Override public void onDisplayRemoved(int displayId) { }
    @Override public void onDisplayChanged(int displayId) { changed = true; }
}
