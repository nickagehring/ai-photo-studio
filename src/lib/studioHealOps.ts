import type { SelectionMask } from "@/lib/studioSelectionModel";

type Rgb = { r: number; g: number; b: number; a: number };

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function readPixel(data: Uint8ClampedArray, width: number, x: number, y: number): Rgb {
  const i = (y * width + x) * 4;
  return {
    r: data[i]!,
    g: data[i + 1]!,
    b: data[i + 2]!,
    a: data[i + 3]!,
  };
}

function writePixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  color: Rgb
): void {
  const i = (y * width + x) * 4;
  data[i] = clampByte(color.r);
  data[i + 1] = clampByte(color.g);
  data[i + 2] = clampByte(color.b);
  data[i + 3] = clampByte(color.a);
}

function averageColors(colors: Rgb[]): Rgb {
  if (colors.length === 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  for (const color of colors) {
    r += color.r;
    g += color.g;
    b += color.b;
    a += color.a;
  }
  const count = colors.length;
  return {
    r: r / count,
    g: g / count,
    b: b / count,
    a: a / count,
  };
}

function collectRingSamples(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number
): Rgb[] {
  const samples: Rgb[] = [];
  const x0 = Math.max(0, Math.floor(cx - outerRadius));
  const x1 = Math.min(width - 1, Math.ceil(cx + outerRadius));
  const y0 = Math.max(0, Math.floor(cy - outerRadius));
  const y1 = Math.min(height - 1, Math.ceil(cy + outerRadius));
  const inner2 = innerRadius * innerRadius;
  const outer2 = outerRadius * outerRadius;

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      const dist2 = dx * dx + dy * dy;
      if (dist2 >= inner2 && dist2 <= outer2) {
        samples.push(readPixel(data, width, x, y));
      }
    }
  }
  return samples;
}

/** Spot-heal style fill using surrounding ring pixels. */
export function healBrushStamp(
  imageData: ImageData,
  cx: number,
  cy: number,
  brushSize: number,
  passes = 1
): void {
  const { width, height, data } = imageData;
  const radius = Math.max(1, brushSize / 2);
  const inner = radius * 0.75;
  const outer = radius * 1.35;

  for (let pass = 0; pass < passes; pass += 1) {
    const ring = collectRingSamples(data, width, height, cx, cy, inner, outer);
    if (ring.length === 0) continue;
    const fill = averageColors(ring);

    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(width - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(height - 1, Math.ceil(cy + radius));
    const r2 = radius * radius;

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > r2) continue;

        const dist = Math.sqrt(dist2);
        const feather = 1 - dist / radius;
        const current = readPixel(data, width, x, y);
        writePixel(data, width, x, y, {
          r: current.r + (fill.r - current.r) * feather,
          g: current.g + (fill.g - current.g) * feather,
          b: current.b + (fill.b - current.b) * feather,
          a: current.a + (fill.a - current.a) * feather,
        });
      }
    }
  }
}

export function healBrushStroke(
  imageData: ImageData,
  from: { x: number; y: number },
  to: { x: number; y: number },
  brushSize: number,
  passes = 1
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const step = Math.max(1, brushSize / 4);
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    healBrushStamp(
      imageData,
      from.x + dx * t,
      from.y + dy * t,
      brushSize,
      passes
    );
  }
}

function isMasked(mask: SelectionMask, width: number, x: number, y: number): boolean {
  return mask[y * width + x]! > 0;
}

/** Fill a masked region by propagating colors inward from the boundary. */
export function inpaintSelectionMask(
  imageData: ImageData,
  mask: SelectionMask,
  iterations = 12
): ImageData {
  const { width, height, data } = imageData;
  const working = new Uint8ClampedArray(data);
  const fill = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]! > 0) fill[i] = 1;
  }

  for (let iter = 0; iter < iterations; iter += 1) {
    let changed = false;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        if (!fill[index]) continue;

        const neighbors: Rgb[] = [];
        if (x > 0 && !fill[y * width + (x - 1)]) {
          neighbors.push(readPixel(working, width, x - 1, y));
        }
        if (x < width - 1 && !fill[y * width + (x + 1)]) {
          neighbors.push(readPixel(working, width, x + 1, y));
        }
        if (y > 0 && !fill[(y - 1) * width + x]) {
          neighbors.push(readPixel(working, width, x, y - 1));
        }
        if (y < height - 1 && !fill[(y + 1) * width + x]) {
          neighbors.push(readPixel(working, width, x, y + 1));
        }

        if (neighbors.length === 0) continue;
        const avg = averageColors(neighbors);
        writePixel(working, width, x, y, avg);
        fill[index] = 0;
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Any remaining holes get a local blur from the nearest ring.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isMasked(mask, width, x, y)) continue;
      const ring = collectRingSamples(working, width, height, x, y, 1, 6);
      if (ring.length === 0) continue;
      writePixel(working, width, x, y, averageColors(ring));
    }
  }

  return new ImageData(working, width, height);
}
