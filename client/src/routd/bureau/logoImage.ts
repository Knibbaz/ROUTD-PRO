/** The server takes a logo of at most this many characters as a data URL. */
const MAX_LOGO_CHARS = 90_000;

/** The largest size that fits inside the box, never enlarged. */
export function fitInside(width: number, height: number, maxWidth: number, maxHeight: number) {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Deze afbeelding kan niet worden gelezen.'));
    image.src = url;
  });
}

/** Draws the chosen file small enough for the server, as PNG or, when that is too large, WebP. */
export async function logoDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    for (const height of [200, 140, 96]) {
      const size = fitInside(image.naturalWidth, image.naturalHeight, height * 3, height);
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext('2d')?.drawImage(image, 0, 0, size.width, size.height);
      for (const type of ['image/png', 'image/webp']) {
        const dataUrl = canvas.toDataURL(type, 0.9);
        if (dataUrl.length <= MAX_LOGO_CHARS) return dataUrl;
      }
    }
    throw new Error('Het logo blijft te groot. Kies een eenvoudiger bestand.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
