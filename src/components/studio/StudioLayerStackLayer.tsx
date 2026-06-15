"use client";

import { memo, useEffect, useRef } from "react";
import type { StudioLayerContent } from "@/lib/studioLayerContent";
import { drawLayerPixelsOnCanvas } from "@/lib/studioLayerContent";
import { layerDisplayStyle, layerRotationDeg } from "@/lib/studioLayerTransform";

export const StudioLayerStackLayer = memo(function StudioLayerStackLayer({
  content,
  opacity,
  pixelMode,
}: {
  content: StudioLayerContent;
  opacity: number;
  pixelMode: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const rotationDeg = layerRotationDeg(content);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      sourceRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas || !pixelMode) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = Math.max(1, Math.round(content.width));
      canvas.height = Math.max(1, Math.round(content.height));
      drawLayerPixelsOnCanvas(ctx, img, content.width, content.height);
    };
    img.src = content.dataUrl;
  }, [content.dataUrl, content.height, content.width, pixelMode]);

  if (pixelMode) {
    const cx = content.offsetX + content.width / 2;
    const cy = content.offsetY + content.height / 2;

    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left: cx,
          top: cy,
          width: content.width,
          height: content.height,
          opacity: Math.max(0, Math.min(1, opacity)),
          transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
        }}
      >
        <canvas
          ref={canvasRef}
          className="block"
          style={{
            width: content.width,
            height: content.height,
            imageRendering: "pixelated",
          }}
        />
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={content.dataUrl}
      alt=""
      draggable={false}
      className="max-w-none"
      style={layerDisplayStyle(
        { ...content, rotationDeg },
        Math.max(0, Math.min(1, opacity)),
        false
      )}
    />
  );
});
