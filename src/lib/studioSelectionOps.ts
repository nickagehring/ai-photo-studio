import type { SelectionMask } from "@/lib/studioSelectionModel";

export type WorldPoint = { x: number; y: number };

export type StudioCropLikeRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeRect(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  constrainSquare: boolean
): StudioCropLikeRect {
  let width = endX - startX;
  let height = endY - startY;
  let x = startX;
  let y = startY;

  if (width < 0) {
    x += width;
    width = -width;
  }
  if (height < 0) {
    y += height;
    height = -height;
  }

  if (constrainSquare) {
    const size = Math.max(width, height);
    width = size;
    height = size;
  }

  return { x, y, width, height };
}

export function createRectMask(
  width: number,
  height: number,
  rect: StudioCropLikeRect
): SelectionMask {
  const mask = new Uint8Array(width * height);
  const x0 = clampInt(rect.x, 0, width - 1);
  const y0 = clampInt(rect.y, 0, height - 1);
  const x1 = clampInt(rect.x + rect.width, 0, width);
  const y1 = clampInt(rect.y + rect.height, 0, height);

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      mask[y * width + x] = 255;
    }
  }
  return mask;
}

export function createRectMaskFromDrag(
  imageWidth: number,
  imageHeight: number,
  start: WorldPoint,
  end: WorldPoint,
  constrainSquare: boolean
): SelectionMask {
  const rect = normalizeRect(
    start.x,
    start.y,
    end.x,
    end.y,
    constrainSquare
  );
  return createRectMask(imageWidth, imageHeight, rect);
}

export function createEllipseMaskFromDrag(
  imageWidth: number,
  imageHeight: number,
  start: WorldPoint,
  end: WorldPoint,
  constrainCircle: boolean
): SelectionMask {
  const rect = normalizeRect(
    start.x,
    start.y,
    end.x,
    end.y,
    constrainCircle
  );
  const mask = new Uint8Array(imageWidth * imageHeight);
  if (rect.width <= 0 || rect.height <= 0) return mask;

  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const rx = rect.width / 2;
  const ry = rect.height / 2;
  const x0 = clampInt(rect.x, 0, imageWidth - 1);
  const y0 = clampInt(rect.y, 0, imageHeight - 1);
  const x1 = clampInt(rect.x + rect.width, 0, imageWidth);
  const y1 = clampInt(rect.y + rect.height, 0, imageHeight);

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        mask[y * imageWidth + x] = 255;
      }
    }
  }
  return mask;
}

function pointInPolygon(x: number, y: number, points: WorldPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const xi = points[i]!.x;
    const yi = points[i]!.y;
    const xj = points[j]!.x;
    const yj = points[j]!.y;
    const intersects =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function createLassoMask(
  imageWidth: number,
  imageHeight: number,
  points: WorldPoint[]
): SelectionMask {
  const mask = new Uint8Array(imageWidth * imageHeight);
  if (points.length < 3) return mask;

  let minX = imageWidth;
  let minY = imageHeight;
  let maxX = 0;
  let maxY = 0;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const x0 = clampInt(minX, 0, imageWidth - 1);
  const y0 = clampInt(minY, 0, imageHeight - 1);
  const x1 = clampInt(maxX + 1, 0, imageWidth);
  const y1 = clampInt(maxY + 1, 0, imageHeight);

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (pointInPolygon(x + 0.5, y + 0.5, points)) {
        mask[y * imageWidth + x] = 255;
      }
    }
  }
  return mask;
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function toleranceThreshold(tolerance: number): number {
  return Math.max(1, (tolerance / 100) * 120);
}

export function createMagicWandMask(
  imageData: ImageData,
  x: number,
  y: number,
  tolerance: number
): SelectionMask {
  const { width, height, data } = imageData;
  const mask = new Uint8Array(width * height);
  const px = clampInt(x, 0, width - 1);
  const py = clampInt(y, 0, height - 1);
  const start = (py * width + px) * 4;
  const targetR = data[start]!;
  const targetG = data[start + 1]!;
  const targetB = data[start + 2]!;
  const threshold = toleranceThreshold(tolerance);
  const visited = new Uint8Array(width * height);
  const stack = [py * width + px];

  while (stack.length > 0) {
    const index = stack.pop()!;
    if (visited[index]) continue;
    visited[index] = 1;

    const offset = index * 4;
    const distance = colorDistance(
      data[offset]!,
      data[offset + 1]!,
      data[offset + 2]!,
      targetR,
      targetG,
      targetB
    );
    if (distance > threshold) continue;

    mask[index] = 255;
    const xIndex = index % width;
    const yIndex = Math.floor(index / width);
    if (xIndex > 0) stack.push(index - 1);
    if (xIndex < width - 1) stack.push(index + 1);
    if (yIndex > 0) stack.push(index - width);
    if (yIndex < height - 1) stack.push(index + width);
  }

  return mask;
}

export function paintQuickSelectionMask(
  imageData: ImageData,
  mask: SelectionMask,
  centerX: number,
  centerY: number,
  brushSize: number,
  tolerance: number
): SelectionMask {
  const { width, height, data } = imageData;
  const next = mask.slice();
  const radius = Math.max(1, brushSize / 2);
  const threshold = toleranceThreshold(tolerance);
  const cx = clampInt(centerX, 0, width - 1);
  const cy = clampInt(centerY, 0, height - 1);
  const sample = (cy * width + cx) * 4;
  const sampleR = data[sample]!;
  const sampleG = data[sample + 1]!;
  const sampleB = data[sample + 2]!;
  const r0 = Math.max(0, Math.floor(cx - radius));
  const r1 = Math.min(width - 1, Math.ceil(cx + radius));
  const t0 = Math.max(0, Math.floor(cy - radius));
  const t1 = Math.min(height - 1, Math.ceil(cy + radius));

  for (let y = t0; y <= t1; y += 1) {
    for (let x = r0; x <= r1; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > radius * radius) continue;
      const offset = (y * width + x) * 4;
      const distance = colorDistance(
        data[offset]!,
        data[offset + 1]!,
        data[offset + 2]!,
        sampleR,
        sampleG,
        sampleB
      );
      if (distance <= threshold) {
        next[y * width + x] = 255;
      }
    }
  }

  return next;
}

function detectSubjectMaskAtTolerance(
  imageData: ImageData,
  tolerance: number
): SelectionMask {
  const { width, height, data } = imageData;
  const seedX = Math.floor(width / 2);
  const seedY = Math.floor(height / 2);
  const threshold = toleranceThreshold(tolerance);
  const edge = new Float32Array(width * height);

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      const offset = index * 4;
      const left = (index - 1) * 4;
      const right = (index + 1) * 4;
      const up = (index - width) * 4;
      const down = (index + width) * 4;
      const gx =
        -data[left]! + data[right]! - data[left + 1]! + data[right + 1]! -
        data[left + 2]! + data[right + 2]!;
      const gy =
        -data[up]! + data[down]! - data[up + 1]! + data[down + 1]! -
        data[up + 2]! + data[down + 2]!;
      edge[index] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  const seedOffset = (seedY * width + seedX) * 4;
  const seedR = data[seedOffset]!;
  const seedG = data[seedOffset + 1]!;
  const seedB = data[seedOffset + 2]!;
  const mask = new Uint8Array(width * height);
  const visited = new Uint8Array(width * height);
  const stack = [seedY * width + seedX];
  const edgeLimit = 80;

  while (stack.length > 0) {
    const index = stack.pop()!;
    if (visited[index]) continue;
    visited[index] = 1;

    const offset = index * 4;
    const distance = colorDistance(
      data[offset]!,
      data[offset + 1]!,
      data[offset + 2]!,
      seedR,
      seedG,
      seedB
    );
    if (distance > threshold || edge[index]! > edgeLimit) continue;

    mask[index] = 255;
    const xIndex = index % width;
    const yIndex = Math.floor(index / width);
    if (xIndex > 0) stack.push(index - 1);
    if (xIndex < width - 1) stack.push(index + 1);
    if (yIndex > 0) stack.push(index - width);
    if (yIndex < height - 1) stack.push(index + width);
  }

  return mask;
}

export function detectSubjectMask(imageData: ImageData): SelectionMask {
  const { width, height } = imageData;
  const minPixels = Math.floor(width * height * 0.03);
  const tolerances = [24, 32, 40, 52, 64];

  for (const tolerance of tolerances) {
    const mask = detectSubjectMaskAtTolerance(imageData, tolerance);
    let count = 0;
    for (let i = 0; i < mask.length; i += 1) {
      if (mask[i]! > 0) count += 1;
    }
    if (count >= minPixels) return mask;
  }

  return detectSubjectMaskAtTolerance(imageData, 64);
}
