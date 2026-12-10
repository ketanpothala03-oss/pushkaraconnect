const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function compressImageFile(file, maxWidth = 1200, quality = 0.75) {
  if (!file) return null;
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP photographs are permitted.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Photograph must be 5 MB or smaller.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read photograph file.'));
      image.src = bitmapUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.round(img.width * scale);
    const targetHeight = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );

    const compressedFile = new File(
      [blob],
      file.name.replace(/\.[^/.]+$/, '') + '.jpg',
      { type: 'image/jpeg' }
    );

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return {
      file: compressedFile,
      dataUrl,
      originalSize: file.size,
      compressedSize: compressedFile.size,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
