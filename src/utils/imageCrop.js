export const DEFAULT_IMAGE_CROP = Object.freeze({ x: 0.5, y: 0.5, zoom: 1 });

export function normalizeImageCrop(value) {
  return {
    x: clamp(Number(value?.x ?? DEFAULT_IMAGE_CROP.x), 0, 1),
    y: clamp(Number(value?.y ?? DEFAULT_IMAGE_CROP.y), 0, 1),
    zoom: clamp(Number(value?.zoom ?? DEFAULT_IMAGE_CROP.zoom), 1, 3),
  };
}

export function imageCropLayout(naturalWidth, naturalHeight, frameWidth, frameHeight, cropValue) {
  if (!naturalWidth || !naturalHeight || !frameWidth || !frameHeight) return null;

  const crop = normalizeImageCrop(cropValue);
  const coverScale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight);
  const width = naturalWidth * coverScale * crop.zoom;
  const height = naturalHeight * coverScale * crop.zoom;

  return {
    width,
    height,
    left: -(width - frameWidth) * crop.x,
    top: -(height - frameHeight) * crop.y,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}
