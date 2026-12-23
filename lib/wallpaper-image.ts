/** Client-side image validation and downscaling for custom wallpapers. */

const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const DEFAULT_MAX_DIM = 2048;

export function validateImageFile(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Choose an image file.";
  if (file.size > MAX_INPUT_BYTES) return "That image is larger than 25 MB.";
  return null;
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> decoder for unsupported formats/options.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Decode an uploaded image and re-encode it as a downscaled WebP (JPEG
 * fallback) so large photos stay manageable in storage and memory.
 */
export async function fileToWallpaperBlob(
  file: File,
  maxDim = DEFAULT_MAX_DIM
): Promise<Blob> {
  const decoded = await decodeImage(file);
  try {
    const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, 0, 0, width, height);

    const webp = await canvasToBlob(canvas, "image/webp", 0.86);
    if (webp) return webp;
    const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.84);
    if (jpeg) return jpeg;
    throw new Error("Could not encode image");
  } finally {
    decoded.cleanup();
  }
}
