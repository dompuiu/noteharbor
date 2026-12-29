/* oxlint-disable eslint/max-lines-per-function, eslint/one-var -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import textValue from "./text";

// Clipboard pastes of web images arrive as decoded `image/png` bitmaps
// (the original JPEG bytes are lost), so a 1.7 MB JPEG photo can become an
// ~8 MB PNG. Converting pasted PNGs back to JPEG keeps uploads small while
// Leaving explicit file uploads and scraped URLs untouched.

const PASTED_IMAGE_JPEG_QUALITY = 0.92,
  PASTED_IMAGE_FALLBACK_NAME = "pasted-image.jpg",
  shouldConvertPastedImageSolid = function shouldConvertPastedImageSolid(
    fileSolid?: LockedFile,
  ): boolean {
    return fileSolid?.type === "image/png";
  },
  pastedFileNameToJpegSolid = function pastedFileNameToJpegSolid(
    nameSolid?: unknown,
  ): string {
    const baseSolid = textValue(nameSolid ?? "").trim();
    if (!baseSolid) {
      return PASTED_IMAGE_FALLBACK_NAME;
    }
    const withoutExtensionSolid = baseSolid.replace(/\.[^.]*$/, ""),
      stemSolid = withoutExtensionSolid.trim() || "pasted-image";
    return `${stemSolid}.jpg`;
  },
  defaultCreateCanvasSolid = function defaultCreateCanvasSolid():
    | HTMLCanvasElement
    | undefined {
    if (typeof document === "undefined" || !("createElement" in document)) {
      return undefined;
    }
    return document.createElement("canvas");
  },
  legacyCanvasToJpegBlobSolid = async function legacyCanvasToJpegBlobSolid(
    canvasSolid: LockedHTMLCanvasElement,
    qualitySolid: number,
  ): Promise<Blob | undefined> {
    return new Promise((resolveSolid, rejectSolid) => {
      try {
        canvasSolid.toBlob(
          (blobSolid) => {
            resolveSolid(blobSolid ?? undefined);
          },
          "image/jpeg",
          qualitySolid,
        );
      } catch (error) {
        rejectSolid(
          new Error("Canvas JPEG encoding failed.", { cause: error }),
        );
      }
    });
  },
  canvasToJpegBlobSolid = async function canvasToJpegBlobSolid(
    canvasSolid: LockedHTMLCanvasElement,
    qualitySolid: number,
  ): Promise<Blob | undefined> {
    if (typeof canvasSolid.convertToBlob === "function") {
      return canvasSolid.convertToBlob({
        quality: qualitySolid,
        type: "image/jpeg",
      });
    }
    return legacyCanvasToJpegBlobSolid(canvasSolid, qualitySolid);
  },
  resolveCreateImageBitmapSolid = function resolveCreateImageBitmapSolid(
    dependenciesSolid: PastedImageDependencies,
  ): typeof createImageBitmap | undefined {
    if (dependenciesSolid.createImageBitmap !== undefined) {
      return dependenciesSolid.createImageBitmap;
    }
    if (typeof createImageBitmap !== "undefined") {
      return createImageBitmap;
    }
    return undefined;
  },
  doesFlattenBitmapOnCanvasSolid = function doesFlattenBitmapOnCanvasSolid(
    canvasSolid: LockedHTMLCanvasElement,
    bitmapSolid: Readonly<ImageBitmap>,
  ): boolean {
    const contextSolid = canvasSolid.getContext("2d");
    if (!contextSolid) {
      return false;
    }
    // JPEG has no alpha channel: flatten onto white so transparent clipboard
    // PNGs do not turn black.
    contextSolid.fillStyle = "#ffffff";
    contextSolid.fillRect(0, 0, canvasSolid.width, canvasSolid.height);
    contextSolid.drawImage(bitmapSolid, 0, 0);
    return true;
  },
  bitmapToJpegFileSolid = async function bitmapToJpegFileSolid(
    bitmapSolid: Readonly<ImageBitmap>,
    fileSolid: LockedFile,
    canvasSolid: LockedHTMLCanvasElement,
  ): Promise<File> {
    if (!doesFlattenBitmapOnCanvasSolid(canvasSolid, bitmapSolid)) {
      return fileSolid;
    }
    const blobSolid = await canvasToJpegBlobSolid(
      canvasSolid,
      PASTED_IMAGE_JPEG_QUALITY,
    );
    if (!blobSolid || blobSolid.size >= fileSolid.size) {
      return fileSolid;
    }
    return new File([blobSolid], pastedFileNameToJpegSolid(fileSolid.name), {
      type: "image/jpeg",
    });
  },
  convertBitmapToFileSolid = async function convertBitmapToFileSolid(
    bitmapSolid: Readonly<ImageBitmap>,
    fileSolid: LockedFile,
    createCanvasSolid: () => LockedHTMLCanvasElement | undefined,
  ): Promise<File> {
    const canvasSolid = createCanvasSolid();
    if (!canvasSolid) {
      return fileSolid;
    }
    Reflect.set(canvasSolid, "width", bitmapSolid.width);
    Reflect.set(canvasSolid, "height", bitmapSolid.height);
    return bitmapToJpegFileSolid(bitmapSolid, fileSolid, canvasSolid);
  },
  createPastedBitmapSolid = async function createPastedBitmapSolid(
    createImageBitmapFunctionSolid: typeof createImageBitmap,
    fileSolid: LockedFile,
  ): Promise<ImageBitmap | undefined> {
    try {
      return await createImageBitmapFunctionSolid(fileSolid);
    } catch {
      return undefined;
    }
  },
  tryConvertPastedImageSolid = async function tryConvertPastedImageSolid(
    fileSolid: LockedFile,
    createImageBitmapFunctionSolid: typeof createImageBitmap,
    createCanvasSolid: () => LockedHTMLCanvasElement | undefined,
  ): Promise<File> {
    const bitmapSolid = await createPastedBitmapSolid(
      createImageBitmapFunctionSolid,
      fileSolid,
    );
    if (bitmapSolid === undefined) {
      return fileSolid;
    }
    try {
      const convertedSolid = await convertBitmapToFileSolid(
        bitmapSolid,
        fileSolid,
        createCanvasSolid,
      );
      bitmapSolid.close();
      return convertedSolid;
    } catch {
      bitmapSolid.close();
      return fileSolid;
    }
  },
  normalizePastedImageFileSolid = async function normalizePastedImageFileSolid(
    fileSolid: LockedFile,
    dependenciesSolid: PastedImageDependencies = {},
  ): Promise<File> {
    if (!shouldConvertPastedImageSolid(fileSolid)) {
      return fileSolid;
    }
    const createImageBitmapFunctionSolid =
      resolveCreateImageBitmapSolid(dependenciesSolid);
    if (typeof createImageBitmapFunctionSolid !== "function") {
      return fileSolid;
    }
    return tryConvertPastedImageSolid(
      fileSolid,
      createImageBitmapFunctionSolid,
      dependenciesSolid.createCanvas ?? defaultCreateCanvasSolid,
    );
  },
  pastedImagesModuleSolid = {
    normalizePastedImageFile: normalizePastedImageFileSolid,
    pastedFileNameToJpeg: pastedFileNameToJpegSolid,
    shouldConvertPastedImage: shouldConvertPastedImageSolid,
  };

interface PastedImageDependencies {
  readonly createCanvas?: () => LockedHTMLCanvasElement | undefined;
  readonly createImageBitmap?: typeof createImageBitmap;
}

export default pastedImagesModuleSolid;
