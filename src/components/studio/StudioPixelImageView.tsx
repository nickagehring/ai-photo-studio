"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type StudioPixelImageViewProps = {
  src: string;
  alt: string;
  naturalWidth: number;
  naturalHeight: number;
  displayWidth: number;
  displayHeight: number;
  pixelMode: boolean;
  cellSize: number;
  onNaturalSize?: (width: number, height: number) => void;
};

export function StudioPixelImageView({
  src,
  alt,
  naturalWidth,
  naturalHeight,
  displayWidth,
  displayHeight,
  pixelMode,
  cellSize,
  onNaturalSize,
}: StudioPixelImageViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!pixelMode) return;

    const canvas = canvasRef.current;
    if (!canvas || naturalWidth <= 0 || naturalHeight <= 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      if (width <= 0 || height <= 0) return;

      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      onNaturalSize?.(width, height);
    };
    img.src = src;
  }, [src, pixelMode, naturalWidth, naturalHeight, onNaturalSize]);

  if (pixelMode) {
    return (
      <div
        className="relative overflow-hidden"
        style={{ width: displayWidth, height: displayHeight }}
      >
        <canvas
          ref={canvasRef}
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: naturalWidth,
            height: naturalHeight,
            transform: `scale(${cellSize})`,
            imageRendering: "pixelated",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: [
              "linear-gradient(to right, rgba(255,255,255,0.25) 1px, transparent 1px)",
              "linear-gradient(to bottom, rgba(255,255,255,0.25) 1px, transparent 1px)",
            ].join(", "),
            backgroundSize: `${cellSize}px ${cellSize}px`,
          }}
        />
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={cn("block shadow-sm")}
      style={{
        width: displayWidth,
        height: displayHeight,
      }}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (onNaturalSize && img.naturalWidth > 0 && img.naturalHeight > 0) {
          onNaturalSize(img.naturalWidth, img.naturalHeight);
        }
      }}
    />
  );
}
