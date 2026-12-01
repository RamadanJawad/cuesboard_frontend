const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function readImageFile(file) {
  if (!file || !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return Promise.reject(new Error('imageCrop.fileTypeError'));
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return Promise.reject(new Error('imageCrop.fileSizeError'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('imageCrop.readError'));
    reader.readAsDataURL(file);
  });
}
