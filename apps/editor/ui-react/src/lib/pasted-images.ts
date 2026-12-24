import textValue from "./text";
// Clipboard pastes of web images arrive as decoded `image/png` bitmaps
// (the original JPEG bytes are lost), so a 1.7 MB JPEG photo can become an
// ~8 MB PNG. Converting pasted PNGs back to JPEG keeps uploads small while
// Leaving explicit file uploads and scraped URLs untouched.

const PASTED_IMAGE_JPEG_QUALITY = 0.92,
  PASTED_IMAGE_FALLBACK_NAME = "pasted-image.jpg",
  shouldConvertPastedImage = function shouldConvertPastedImage(
    file?: LockedFile,
  ): boolean {
    return file?.type === "image/png";
  },
  pastedFileNameToJpeg = function pastedFileNameToJpeg(name?: unknown): string {
    const base = textValue(name ?? "").trim();
    if (!base) {
      return PASTED_IMAGE_FALLBACK_NAME;
    }
    {
      const withoutExtension = base.replace(/\.[^.]*$/, ""),
        stem = withoutExtension.trim() || "pasted-image";
      return `${stem}.jpg`;
    }
  },
  defaultCreateCanvas = function defaultCreateCanvas():
    | HTMLCanvasElement
    | undefined {
    if (typeof document === "undefined" || !("createElement" in document)) {
      return undefined;
    }
    return document.createElement("canvas");
  },
  legacyCanvasToJpegBlob = async function legacyCanvasToJpegBlob(
    canvas: LockedHTMLCanvasElement,
    quality: number,
  ): Promise<Blob | undefined> {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob(
          (blob) => {
            resolve(blob ?? undefined);
          },
          "image/jpeg",
          quality,
        );
      } catch (error) {
        reject(new Error("Canvas JPEG encoding failed.", { cause: error }));
      }
    });
  },
  canvasToJpegBlob = async function canvasToJpegBlob(
    canvas: LockedHTMLCanvasElement,
    quality: number,
  ): Promise<Blob | undefined> {
    if (typeof canvas.convertToBlob === "function") {
      return canvas.convertToBlob({ quality, type: "image/jpeg" });
    }
    return legacyCanvasToJpegBlob(canvas, quality);
  },
  resolveCreateImageBitmap = function resolveCreateImageBitmap(
    dependencies: PastedImageDependencies,
  ): typeof createImageBitmap | undefined {
    if (dependencies.createImageBitmap !== undefined) {
      return dependencies.createImageBitmap;
    }
    if (typeof createImageBitmap !== "undefined") {
      return createImageBitmap;
    }
    return undefined;
  },
  doesFlattenBitmapOnCanvas = function doesFlattenBitmapOnCanvas(
    canvas: LockedHTMLCanvasElement,
    bitmap: Readonly<ImageBitmap>,
  ): boolean {
    const context = canvas.getContext("2d");

    if (!context) {
      return false;
    }

    // JPEG has no alpha channel: flatten onto white so transparent
    // Clipboard PNGs do not turn black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0);

    return true;
  },
  bitmapToJpegFile = async function bitmapToJpegFile(
    bitmap: Readonly<ImageBitmap>,
    file: LockedFile,
    canvas: LockedHTMLCanvasElement,
  ): Promise<File> {
    if (!doesFlattenBitmapOnCanvas(canvas, bitmap)) {
      return file;
    }

    const blob = await canvasToJpegBlob(canvas, PASTED_IMAGE_JPEG_QUALITY);

    if (!blob || blob.size >= file.size) {
      return file;
    }

    return new File([blob], pastedFileNameToJpeg(file.name), {
      type: "image/jpeg",
    });
  },
  convertBitmapToFile = async function convertBitmapToFile(
    bitmap: Readonly<ImageBitmap>,
    file: LockedFile,
    createCanvas: () => LockedHTMLCanvasElement | undefined,
  ): Promise<File> {
    const canvas = createCanvas();

    if (!canvas) {
      return file;
    }

    Reflect.set(canvas, "width", bitmap.width);
    Reflect.set(canvas, "height", bitmap.height);

    return bitmapToJpegFile(bitmap, file, canvas);
  },
  createPastedBitmap = async function createPastedBitmap(
    createImageBitmapFunction: typeof createImageBitmap,
    file: LockedFile,
  ): Promise<ImageBitmap | undefined> {
    try {
      return await createImageBitmapFunction(file);
    } catch {
      return undefined;
    }
  },
  tryConvertPastedImage = async function tryConvertPastedImage(
    file: LockedFile,
    createImageBitmapFunction: typeof createImageBitmap,
    createCanvas: () => LockedHTMLCanvasElement | undefined,
  ): Promise<File> {
    const bitmap = await createPastedBitmap(createImageBitmapFunction, file);

    if (bitmap === undefined) {
      return file;
    }
    try {
      const converted = await convertBitmapToFile(bitmap, file, createCanvas);

      bitmap.close();
      return converted;
    } catch {
      bitmap.close();
      return file;
    }
  },
  normalizePastedImageFile = async function normalizePastedImageFile(
    file: LockedFile,
    dependencies: PastedImageDependencies = {},
  ): Promise<File> {
    if (!shouldConvertPastedImage(file)) {
      return file;
    }

    const createImageBitmapFunction = resolveCreateImageBitmap(dependencies);

    if (typeof createImageBitmapFunction !== "function") {
      return file;
    }

    return tryConvertPastedImage(
      file,
      createImageBitmapFunction,
      dependencies.createCanvas ?? defaultCreateCanvas,
    );
  },
  pastedImagesModule = {
    normalizePastedImageFile,
    pastedFileNameToJpeg,
    shouldConvertPastedImage,
  };

interface PastedImageDependencies {
  readonly createImageBitmap?: typeof createImageBitmap;
  readonly createCanvas?: () => LockedHTMLCanvasElement | undefined;
}

export default pastedImagesModule;
