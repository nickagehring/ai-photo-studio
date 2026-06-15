"use client";

import { cn } from "@/lib/utils";

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage: [
    "linear-gradient(45deg, #d4d4d4 25%, transparent 25%)",
    "linear-gradient(-45deg, #d4d4d4 25%, transparent 25%)",
    "linear-gradient(45deg, transparent 75%, #d4d4d4 75%)",
    "linear-gradient(-45deg, transparent 75%, #d4d4d4 75%)",
  ].join(", "),
  backgroundSize: "4px 4px",
  backgroundPosition: "0 0, 0 2px, 2px -2px, -2px 0",
  backgroundColor: "#ebebeb",
};

export function StudioLayerThumbnail({
  dataUrl,
  alt,
  className,
}: {
  dataUrl?: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative size-4 shrink-0 overflow-hidden rounded-sm border border-[var(--wire-border)]",
        className
      )}
      style={CHECKERBOARD_STYLE}
      title={alt}
    >
      {dataUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={dataUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-contain"
        />
      ) : (
        <div className="absolute inset-0 bg-black/5" aria-hidden />
      )}
    </div>
  );
}
