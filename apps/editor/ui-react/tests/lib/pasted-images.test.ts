import { type Mock, describe, expect, test, vi } from "vitest";
import pastedImagesModule from "../../src/lib/pasted-images";

const {
    normalizePastedImageFile,
    pastedFileNameToJpeg,
    shouldConvertPastedImage,
  } = pastedImagesModule,
  SOURCE_BITMAP_WIDTH = 10,
  SOURCE_BITMAP_HEIGHT = 8,
  isLockedCanvas = function isLockedCanvas(
    value: unknown,
  ): value is LockedHTMLCanvasElement {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "getContext" in value &&
      ("toBlob" in value || "convertToBlob" in value)
    );
  },
  asLockedCanvas = function asLockedCanvas(
    value: unknown,
  ): LockedHTMLCanvasElement {
    if (!isLockedCanvas(value)) {
      throw new TypeError("Expected a canvas");
    }
    return value;
  },
  convertPngBitmap = async function convertPngBitmap(): Promise<{
    bitmap: { close: Mock; height: number; width: number };
    canvas: {
      convertToBlob: Mock<() => Promise<Blob>>;
      getContext: Mock<
        () => { drawImage: Mock; fillRect: Mock; fillStyle: string }
      >;
      height: number;
      width: number;
    };
    converted: File;
    ctx: { drawImage: Mock; fillRect: Mock; fillStyle: string };
  }> {
    const png = new File(["png-bytes-0123456789"], "image.png", {
        type: "image/png",
      }),
      jpegBlob = new Blob(["jpeg"], { type: "image/jpeg" }),
      bitmap = {
        close: vi.fn(),
        height: SOURCE_BITMAP_HEIGHT,
        width: SOURCE_BITMAP_WIDTH,
      },
      context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: "" },
      canvas = {
        convertToBlob: vi.fn(async () => {
          await Promise.resolve();
          return jpegBlob;
        }),
        getContext: vi.fn(() => context),
        height: 0,
        width: 0,
      },
      converted = await normalizePastedImageFile(png, {
        createCanvas: () => asLockedCanvas(canvas),
        createImageBitmap: async () => {
          await Promise.resolve();
          return bitmap;
        },
      });

    return { bitmap, canvas, converted, ctx: context };
  };

describe("shouldConvertPastedImage", () => {
  test("converts clipboard PNGs, keeps JPEGs as-is", () => {
    expect.hasAssertions();
    expect(
      shouldConvertPastedImage(
        new File(["x"], "image.png", { type: "image/png" }),
      ),
    ).toBe(true);
    expect(
      shouldConvertPastedImage(
        new File(["x"], "photo.jpg", { type: "image/jpeg" }),
      ),
    ).toBe(false);
    expect(shouldConvertPastedImage()).toBe(false);
  });
});

describe("pastedFileNameToJpeg", () => {
  test("swaps extension to .jpg", () => {
    expect.hasAssertions();
    expect(pastedFileNameToJpeg("image.png")).toBe("image.jpg");
    expect(pastedFileNameToJpeg("photo.PNG")).toBe("photo.jpg");
    expect(pastedFileNameToJpeg("")).toBe("pasted-image.jpg");
    expect(pastedFileNameToJpeg()).toBe("pasted-image.jpg");
  });
});

describe("normalizePastedImageFile", () => {
  test("returns non-PNG files untouched", async () => {
    expect.hasAssertions();

    const file = new File(["abc"], "photo.jpg", { type: "image/jpeg" });

    await expect(normalizePastedImageFile(file)).resolves.toBe(file);
  });

  test("converts PNG clipboard bitmap to smaller JPEG", async () => {
    expect.hasAssertions();

    const { canvas, converted } = await convertPngBitmap();

    expect(converted).toBeInstanceOf(File);
    expect(converted.type).toBe("image/jpeg");
    expect(converted.name).toBe("image.jpg");
    expect(canvas.width).toBe(SOURCE_BITMAP_WIDTH);
    expect(canvas.height).toBe(SOURCE_BITMAP_HEIGHT);
  });

  test("draws the clipboard bitmap onto the canvas and closes it", async () => {
    expect.hasAssertions();

    const { bitmap, ctx } = await convertPngBitmap();

    expect(ctx.drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    expect(bitmap.close).toHaveBeenCalled();
  });

  test("keeps PNG when JPEG output is not smaller", async () => {
    expect.hasAssertions();

    const png = new File(["0123456789"], "image.png", { type: "image/png" }),
      bigJpeg = new Blob(["0123456789abcdef"], { type: "image/jpeg" }),
      bitmap = { close: vi.fn(), height: 4, width: 4 },
      context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: "" },
      canvas = {
        convertToBlob: vi.fn(async () => {
          await Promise.resolve();
          return bigJpeg;
        }),
        getContext: vi.fn(() => context),
        height: 0,
        width: 0,
      };

    await expect(
      normalizePastedImageFile(png, {
        createCanvas: () => asLockedCanvas(canvas),
        createImageBitmap: async () => {
          await Promise.resolve();
          return bitmap;
        },
      }),
    ).resolves.toBe(png);
  });

  test("returns original PNG when decoder is unavailable or fails", async () => {
    expect.hasAssertions();

    const png = new File(["png"], "image.png", { type: "image/png" });

    await expect(
      normalizePastedImageFile(png, { createImageBitmap: undefined }),
    ).resolves.toBe(png);
    await expect(
      normalizePastedImageFile(png, {
        createImageBitmap: () => {
          throw new Error("decode failed");
        },
      }),
    ).resolves.toBe(png);
  });

  test("returns original PNG when canvas encoding throws", async () => {
    expect.hasAssertions();

    const png = new File(["png"], "image.png", { type: "image/png" }),
      bitmap = { close: vi.fn(), height: 4, width: 4 },
      context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: "" },
      canvas = {
        getContext: vi.fn(() => context),
        height: 0,
        toBlob: vi.fn(() => {
          throw new Error("encode failed");
        }),
        width: 0,
      };

    await expect(
      normalizePastedImageFile(png, {
        createCanvas: () => asLockedCanvas(canvas),
        createImageBitmap: async () => {
          await Promise.resolve();
          return bitmap;
        },
      }),
    ).resolves.toBe(png);
  });
});
