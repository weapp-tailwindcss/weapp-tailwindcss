package com.weapptailwindcss.lynxcompat;

import android.annotation.TargetApi;
import android.graphics.Bitmap;
import android.graphics.HardwareRenderer;
import android.graphics.PixelFormat;
import android.graphics.RenderNode;
import android.hardware.HardwareBuffer;
import android.media.Image;
import android.media.ImageReader;
import android.view.View;

/** 保留子节点的硬件合成效果，避免软件 Canvas 略过 Android 12 起的 RenderEffect。 */
@TargetApi(31)
final class HardwareViewCapture {
  private HardwareViewCapture() {}

  static Bitmap capture(View view) {
    int width = view.getWidth();
    int height = view.getHeight();
    RenderNode node = new RenderNode("Lynx capture");
    node.setPosition(0, 0, width, height);
    try (ImageReader reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2,
        HardwareBuffer.USAGE_GPU_SAMPLED_IMAGE | HardwareBuffer.USAGE_GPU_COLOR_OUTPUT)) {
      HardwareRenderer renderer = new HardwareRenderer();
      try {
        renderer.setOpaque(false);
        renderer.setSurface(reader.getSurface());
        renderer.setContentRoot(node);
        try {
          view.draw(node.beginRecording());
        } finally {
          node.endRecording();
        }
        int status = renderer.createRenderRequest().setWaitForPresent(true).syncAndDraw();
        if ((status & (HardwareRenderer.SYNC_LOST_SURFACE_REWARD_IF_FOUND | HardwareRenderer.SYNC_FRAME_DROPPED)) != 0) {
          throw new IllegalStateException("Lynx 硬件截图绘制失败：" + status);
        }
        try (Image frame = reader.acquireLatestImage()) {
          if (frame == null) throw new IllegalStateException("Lynx 硬件截图缺少帧");
          try (HardwareBuffer buffer = frame.getHardwareBuffer()) {
            if (buffer == null) throw new IllegalStateException("Lynx 硬件截图缺少缓冲区");
            Bitmap bitmap = Bitmap.wrapHardwareBuffer(buffer, null);
            if (bitmap == null) throw new IllegalStateException("无法读取 Lynx 硬件截图");
            try {
              return bitmap.copy(Bitmap.Config.ARGB_8888, false);
            } finally {
              bitmap.recycle();
            }
          }
        }
      } finally {
        renderer.destroy();
        node.discardDisplayList();
      }
    }
  }
}
