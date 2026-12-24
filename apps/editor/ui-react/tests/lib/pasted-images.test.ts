import { type Mock, describe, expect, test, vi } from "vitest";
import pastedImagesModule from "../../src/lib/pasted-images";

interface FakeBitmap {
  readonly close: Mock;
  readonly height: number;
  readonly width: number;
}

interface FakeContext {
  readonly drawImage: Mock;
  readonly fillRect: Mock;
  readonly fillStyle: string;
}

interface FakeCanvas {
  readonly convertToBlob: Mock<() => Promise<Blob>>;
  readonly getContext: Mock<() => FakeContext>;
  readonly height: number;
  readonly width: number;
}

interface BitmapFixture {
  readonly bitmap: FakeBitmap;
  readonly canvas: FakeCanvas;
  readonly ctx: FakeContext;
}

interface ConvertedBitmap {
  readonly bitmap: FakeBitmap;
  readonly canvas: FakeCanvas;
  readonly converted: File;
  readonly ctx: FakeContext;
}

interface ThrowingCanvas {
  getContext: Mock<() => FakeContext>;
  height: number;
  toBlob: Mock<() => never>;
  width: number;
}

const {
    normalizePastedImageFile,
    pastedFileNameToJpeg,
    shouldConvertPastedImage,
  } = pastedImagesModule,
  SOURCE_BITMAP_WIDTH = 10,
  SOURCE_BITMAP_HEIGHT = 8,
  SMALL_BITMAP_SIZE = 4,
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
  makeConversionFixture = function makeConversionFixture(
    blob: Readonly<Blob>,
    width: number,
    height: number,
  ): BitmapFixture {
    const bitmap = { close: vi.fn(), height, width },
      context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: "" },
      canvas = {
        convertToBlob: vi.fn(async () => {
          await Promise.resolve();
          return blob;
        }),
        getContext: vi.fn(() => context),
        height: 0,
        width: 0,
      };
    return { bitmap, canvas, ctx: context };
  },
  convertPngBitmap =
    async function convertPngBitmap(): Promise<ConvertedBitmap> {
      const png = new File(["png-bytes-0123456789"], "image.png", {
          type: "image/png",
        }),
        fixture = makeConversionFixture(
          new Blob(["jpeg"], { type: "image/jpeg" }),
          SOURCE_BITMAP_WIDTH,
          SOURCE_BITMAP_HEIGHT,
        ),
        converted = await normalizePastedImageFile(png, {
          createCanvas: () => asLockedCanvas(fixture.canvas),
          createImageBitmap: async () => {
            await Promise.resolve();
            return fixture.bitmap;
          },
        });
      return { ...fixture, converted };
    },
  makeThrowingCanvas = function makeThrowingCanvas(): ThrowingCanvas {
    const context = { drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: "" };
    return {
      getContext: vi.fn(() => context),
      height: 0,
      toBlob: vi.fn(() => {
        throw new Error("encode failed");
      }),
      width: 0,
    };
  },
  runKeepsPng = async function runKeepsPng(): Promise<void> {
    const png = new File(["0123456789"], "image.png", { type: "image/png" }),
      fixture = makeConversionFixture(
        new Blob(["0123456789abcdef"], { type: "image/jpeg" }),
        SMALL_BITMAP_SIZE,
        SMALL_BITMAP_SIZE,
      );

    await expect(
      normalizePastedImageFile(png, {
        createCanvas: () => asLockedCanvas(fixture.canvas),
        createImageBitmap: async () => {
          await Promise.resolve();
          return fixture.bitmap;
        },
      }),
    ).resolves.toBe(png);
  },
  runEncodeThrows = async function runEncodeThrows(): Promise<void> {
    const png = new File(["png"], "image.png", { type: "image/png" }),
      canvas = makeThrowingCanvas(),
      bitmap = {
        close: vi.fn(),
        height: SMALL_BITMAP_SIZE,
        width: SMALL_BITMAP_SIZE,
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
});

describe("normalizePastedImageFile part 2", () => {
  test("converts PNG clipboard bitmap to smaller JPEG", async () => {
    expect.hasAssertions();

    const { canvas, converted } = await convertPngBitmap();

    expect(converted).toBeInstanceOf(File);
    expect(converted.type).toBe("image/jpeg");
    expect(converted.name).toBe("image.jpg");
    expect(canvas.width).toBe(SOURCE_BITMAP_WIDTH);
    expect(canvas.height).toBe(SOURCE_BITMAP_HEIGHT);
  });
});

describe("normalizePastedImageFile part 3", () => {
  test("draws the clipboard bitmap onto the canvas and closes it", async () => {
    expect.hasAssertions();

    const { bitmap, ctx } = await convertPngBitmap();

    expect(ctx.drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    expect(bitmap.close).toHaveBeenCalled();
  });
});

describe("normalizePastedImageFile part 4", () => {
  test("keeps PNG when JPEG output is not smaller", async () => {
    expect.hasAssertions();

    await runKeepsPng();
  });
});

describe("normalizePastedImageFile part 5", () => {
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
});

describe("normalizePastedImageFile part 6", () => {
  test("returns original PNG when canvas encoding throws", async () => {
    expect.hasAssertions();

    await runEncodeThrows();
  });
});
