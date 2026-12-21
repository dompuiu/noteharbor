import { describe, expect, test, vi } from "vitest";
import pastedImagesModule from "../../src/lib/pasted-images";

const {
    normalizePastedImageFile,
    pastedFileNameToJpeg,
    shouldConvertPastedImage,
  } = pastedImagesModule,
  SOURCE_BITMAP_WIDTH = 10,
  SOURCE_BITMAP_HEIGHT = 8,
  convertPngBitmap = async function convertPngBitmap() {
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
        convertToBlob: vi.fn(async () => jpegBlob),
        getContext: vi.fn(() => context),
        height: 0,
        width: 0,
      },
      converted = await normalizePastedImageFile(png, {
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
        createImageBitmap: async () => bitmap,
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
        convertToBlob: vi.fn(async () => bigJpeg),
        getContext: vi.fn(() => context),
        height: 0,
        width: 0,
      };

    await expect(
      normalizePastedImageFile(png, {
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
        createImageBitmap: async () => bitmap,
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
        createImageBitmap: async () => {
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
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
        createImageBitmap: async () => bitmap,
      }),
    ).resolves.toBe(png);
  });
});
