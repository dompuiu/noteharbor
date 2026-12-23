import type imagePreloadModule from "../../src/lib/image-preload";
import { vi } from "vitest";

type ImagePreloadModule = typeof imagePreloadModule;

class FakeImage extends EventTarget {
  public static createdImages: FakeImage[] = [];
  public decodeCalls = 0;
  public decoding = "";
  public fetchPriority = "";
  public src = "";

  public constructor() {
    super();
    FakeImage.createdImages.push(this);
  }

  public async decode(): Promise<void> {
    this.decodeCalls += 1;
    await Promise.resolve();
  }
}

const imagePreloadTestState: { module?: ImagePreloadModule } = {},
  requireImageModule = function requireImageModule(): ImagePreloadModule {
    if (!imagePreloadTestState.module) {
      throw new TypeError("preload module is not loaded");
    }
    return imagePreloadTestState.module;
  },
  NON_STRING_SOURCE = 42,
  PRELOAD_DELAY_MS = 200,
  requireImage = function requireImage(
    image: LockedHTMLImageElement | undefined,
  ): FakeImage {
    if (!(image instanceof FakeImage)) {
      throw new TypeError("expected a preloaded image");
    }

    return image;
  },
  setupImagePreloadModule =
    async function setupImagePreloadModule(): Promise<void> {
      vi.resetModules();
      FakeImage.createdImages = [];
      vi.stubGlobal("Image", FakeImage);
      const imagePreloadNamespace = await import("../../src/lib/image-preload");
      imagePreloadTestState.module = imagePreloadNamespace.default;
    },
  setupTimedImagePreload =
    async function setupTimedImagePreload(): Promise<void> {
      await setupImagePreloadModule();
      vi.useFakeTimers();
      vi.stubGlobal("requestIdleCallback", (callback: () => void) =>
        setTimeout(callback, 0),
      );
      vi.stubGlobal("cancelIdleCallback", (handle: number) => {
        clearTimeout(handle);
      });
    },
  support = {
    FakeImage,
    NON_STRING_SOURCE,
    PRELOAD_DELAY_MS,
    requireImage,
    requireImageModule,
    setupImagePreloadModule,
    setupTimedImagePreload,
  };

export default support;
