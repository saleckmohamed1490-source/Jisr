package com.cameraguard.app;

import android.opengl.GLES11Ext;
import android.opengl.GLES20;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

/**
 * يرسم صورة الكاميرا الحية (التي توفرها جلسة ARCore) كخلفية ملء الشاشة باستخدام OpenGL،
 * فوقها نرسم مناطق الحراسة. هذا الجزء شكلي بحت (لا علاقة له بمنطق الكشف).
 */
final class BackgroundRenderer {
    private static final String VERTEX_SHADER =
            "attribute vec4 a_Position;\n" +
            "attribute vec2 a_TexCoord;\n" +
            "varying vec2 v_TexCoord;\n" +
            "void main() {\n" +
            "  gl_Position = a_Position;\n" +
            "  v_TexCoord = a_TexCoord;\n" +
            "}\n";

    private static final String FRAGMENT_SHADER =
            "#extension GL_OES_EGL_image_external : require\n" +
            "precision mediump float;\n" +
            "varying vec2 v_TexCoord;\n" +
            "uniform samplerExternalOES u_Texture;\n" +
            "void main() {\n" +
            "  gl_FragColor = texture2D(u_Texture, v_TexCoord);\n" +
            "}\n";

    private static final float[] QUAD_COORDS = {-1f, -1f, +1f, -1f, -1f, +1f, +1f, +1f};

    private int program;
    private int textureId;
    private final FloatBuffer quadVertices;
    private FloatBuffer quadTexCoords;

    BackgroundRenderer() {
        ByteBuffer bb = ByteBuffer.allocateDirect(QUAD_COORDS.length * 4);
        bb.order(ByteOrder.nativeOrder());
        quadVertices = bb.asFloatBuffer();
        quadVertices.put(QUAD_COORDS);
        quadVertices.position(0);
    }

    void createOnGlThread() {
        int[] textures = new int[1];
        GLES20.glGenTextures(1, textures, 0);
        textureId = textures[0];
        int target = GLES11Ext.GL_TEXTURE_EXTERNAL_OES;
        GLES20.glBindTexture(target, textureId);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);

        int vs = loadShader(GLES20.GL_VERTEX_SHADER, VERTEX_SHADER);
        int fs = loadShader(GLES20.GL_FRAGMENT_SHADER, FRAGMENT_SHADER);
        program = GLES20.glCreateProgram();
        GLES20.glAttachShader(program, vs);
        GLES20.glAttachShader(program, fs);
        GLES20.glLinkProgram(program);
    }

    int getTextureId() { return textureId; }

    /** يحدَّث كل إطار بإحداثيات النسيج التي توفرها ARCore (تراعي دوران/قص الشاشة). */
    void updateTexCoords(float[] coords) {
        ByteBuffer bb = ByteBuffer.allocateDirect(coords.length * 4);
        bb.order(ByteOrder.nativeOrder());
        quadTexCoords = bb.asFloatBuffer();
        quadTexCoords.put(coords);
        quadTexCoords.position(0);
    }

    void draw() {
        if (quadTexCoords == null) return;
        GLES20.glDisable(GLES20.GL_DEPTH_TEST);
        GLES20.glDepthMask(false);
        GLES20.glUseProgram(program);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId);

        int posAttr = GLES20.glGetAttribLocation(program, "a_Position");
        int texAttr = GLES20.glGetAttribLocation(program, "a_TexCoord");
        quadVertices.position(0);
        GLES20.glVertexAttribPointer(posAttr, 2, GLES20.GL_FLOAT, false, 0, quadVertices);
        quadTexCoords.position(0);
        GLES20.glVertexAttribPointer(texAttr, 2, GLES20.GL_FLOAT, false, 0, quadTexCoords);
        GLES20.glEnableVertexAttribArray(posAttr);
        GLES20.glEnableVertexAttribArray(texAttr);

        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);

        GLES20.glDisableVertexAttribArray(posAttr);
        GLES20.glDisableVertexAttribArray(texAttr);
        GLES20.glDepthMask(true);
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);
    }

    private static int loadShader(int type, String src) {
        int shader = GLES20.glCreateShader(type);
        GLES20.glShaderSource(shader, src);
        GLES20.glCompileShader(shader);
        return shader;
    }
}
