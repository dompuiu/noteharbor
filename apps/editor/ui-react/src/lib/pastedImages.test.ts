import { describe, expect, test, vi } from "vitest";
import {
  normalizePastedImageFile,
  pastedFileNameToJpeg,
  shouldConvertPastedImage,
} from "./pastedImages";

const SOURCE_BITMAP_WIDTH = 10,
  SOURCE_BITMAP_HEIGHT = 8;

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
    expect(shouldConvertPastedImage(null)).toBe(false);
  });
});

describe("pastedFileNameToJpeg", () => {
  test("swaps extension to .jpg", () => {
    expect.hasAssertions();
    expect(pastedFileNameToJpeg("image.png")).toBe("image.jpg");
    expect(pastedFileNameToJpeg("photo.PNG")).toBe("photo.jpg");
    expect(pastedFileNameToJpeg("")).toBe("pasted-image.jpg");
    expect(pastedFileNameToJpeg(null)).toBe("pasted-image.jpg");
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

    const png = new File(["png-bytes-0123456789"], "image.png", {
        type: "image/png",
      }),
      jpegBlob = new Blob(["jpeg"], { type: "image/jpeg" }),
      bitmap = {
        width: SOURCE_BITMAP_WIDTH,
        height: SOURCE_BITMAP_HEIGHT,
        close: vi.fn(),
      },
      ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() },
      canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ctx),
        convertToBlob: vi.fn(async () => jpegBlob),
      },
      converted = await normalizePastedImageFile(png, {
        createImageBitmap: async () => bitmap,
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
      });

    expect(converted).toBeInstanceOf(File);
    expect(converted.type).toBe("image/jpeg");
    expect(converted.name).toBe("image.jpg");
    expect(canvas.width).toBe(SOURCE_BITMAP_WIDTH);
    expect(canvas.height).toBe(SOURCE_BITMAP_HEIGHT);
    expect(ctx.drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    expect(bitmap.close).toHaveBeenCalled();
  });

  test("keeps PNG when JPEG output is not smaller", async () => {
    expect.hasAssertions();

    const png = new File(["0123456789"], "image.png", { type: "image/png" }),
      bigJpeg = new Blob(["0123456789abcdef"], { type: "image/jpeg" }),
      bitmap = { width: 4, height: 4, close: vi.fn() },
      ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() },
      canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ctx),
        convertToBlob: vi.fn(async () => bigJpeg),
      };

    await expect(
      normalizePastedImageFile(png, {
        createImageBitmap: async () => bitmap,
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
      }),
    ).resolves.toBe(png);
  });

  test("returns original PNG when decoder is unavailable or fails", async () => {
    expect.hasAssertions();

    const png = new File(["png"], "image.png", { type: "image/png" });

    await expect(
      normalizePastedImageFile(png, { createImageBitmap: null }),
    ).resolves.toBe(png);
    await expect(
      normalizePastedImageFile(png, {
        createImageBitmap: async () => {
          throw new Error("decode failed");
        },
      }),
    ).resolves.toBe(png);
  });
});
