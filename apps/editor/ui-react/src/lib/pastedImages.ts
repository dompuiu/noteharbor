import { textValue } from "./text";
// Clipboard pastes of web images arrive as decoded `image/png` bitmaps
// (the original JPEG bytes are lost), so a 1.7 MB JPEG photo can become an
// ~8 MB PNG. Converting pasted PNGs back to JPEG keeps uploads small while
// Leaving explicit file uploads and scraped URLs untouched.

const PASTED_IMAGE_JPEG_QUALITY = 0.92,
  PASTED_IMAGE_FALLBACK_NAME = "pasted-image.jpg",
  shouldConvertPastedImage = function shouldConvertPastedImage(
    file: File | null | undefined,
  ): boolean {
    return file != null && file.type === "image/png";
  },
  pastedFileNameToJpeg = function pastedFileNameToJpeg(name: unknown): string {
    const base = textValue(name ?? "").trim();
    if (!base) {
      return PASTED_IMAGE_FALLBACK_NAME;
    }
    {
      const withoutExt = base.replace(/\.[^.]*$/, ""),
        stem = withoutExt.trim() || "pasted-image";
      return `${stem}.jpg`;
    }
  },
  defaultCreateCanvas =
    function defaultCreateCanvas(): HTMLCanvasElement | null {
      if (
        typeof document === "undefined" ||
        typeof document.createElement !== "function"
      ) {
        return null;
      }
      return document.createElement("canvas");
    },
  canvasToJpegBlob = function canvasToJpegBlob(
    canvas: CanvasWithConvert,
    quality: number,
  ): Promise<Blob | null> {
    if (typeof canvas.convertToBlob === "function") {
      return canvas.convertToBlob({ type: "image/jpeg", quality });
    }
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
      } catch (error) {
        reject(error);
      }
    });
  },
  normalizePastedImageFile = async function normalizePastedImageFile(
    file: File,
    dependencies: PastedImageDependencies = {},
  ): Promise<File> {
    if (!shouldConvertPastedImage(file)) {
      return file;
    }

    const createImageBitmapFn =
      dependencies.createImageBitmap ??
      (typeof window !== "undefined" ? window.createImageBitmap : undefined) ??
      (typeof globalThis !== "undefined"
        ? // eslint-disable-next-line unicorn-js/no-unnecessary-global-this -- guard keeps missing browser APIs safe
          globalThis.createImageBitmap
        : undefined);
    if (typeof createImageBitmapFn !== "function") {
      return file;
    }

    {
      const createCanvas = dependencies.createCanvas ?? defaultCreateCanvas;

      try {
        const bitmap = await createImageBitmapFn(file);
        try {
          const canvas = createCanvas();
          if (!canvas) {
            return file;
          }
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          {
            const context = canvas.getContext("2d");
            if (!context) {
              return file;
            }
            // JPEG has no alpha channel: flatten onto white so transparent
            // Clipboard PNGs do not turn black.
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(bitmap, 0, 0);
          }

          {
            const blob = await canvasToJpegBlob(
              canvas,
              PASTED_IMAGE_JPEG_QUALITY,
            );
            if (!blob || blob.size >= file.size) {
              return file;
            }
            return new File([blob], pastedFileNameToJpeg(file.name), {
              type: "image/jpeg",
            });
          }
        } finally {
          bitmap.close();
        }
      } catch {
        return file;
      }
    }
  };

interface CanvasWithConvert extends HTMLCanvasElement {
  convertToBlob?: (options?: {
    type?: string;
    quality?: number;
  }) => Promise<Blob>;
}

interface PastedImageDependencies {
  createImageBitmap?: typeof createImageBitmap | null;
  createCanvas?: (() => HTMLCanvasElement | null) | null;
}

export {
  normalizePastedImageFile,
  pastedFileNameToJpeg,
  shouldConvertPastedImage,
};
