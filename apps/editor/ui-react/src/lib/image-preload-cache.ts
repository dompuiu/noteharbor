// Speculative image loading cache for the Note slideshow and Image popover.
type CacheKind = "full" | "thumbnail";
type FetchPriority = "auto" | "high" | "low";

interface PreloadOptions {
  readonly cache?: CacheKind;
  readonly decode?: boolean;
  readonly priority?: FetchPriority;
}

interface PreloadImageOptions extends PreloadOptions {
  readonly source?: unknown;
}

interface GetPreloadedImageOptions {
  readonly cache?: CacheKind;
  readonly source?: unknown;
}

interface CreatePreloadedImageOptions {
  readonly decode: boolean;
  readonly kind: CacheKind;
  readonly priority: FetchPriority;
  readonly src: string;
}

const resolveCacheKind = function resolveCacheKind(
    cache: CacheKind,
  ): CacheKind {
    if (cache === "thumbnail") {
      return "thumbnail";
    }
    return "full";
  },
  // Full-size plate scans run to several megabytes, and a decoded frame is much
  // Larger than the file. Thumbnails are tiny by comparison, so the two sizes
  // Get their own budgets: a walk over slides can hold a window of thumbnails
  // Without evicting the full plate the popover is about to show.
  CACHE_LIMITS: Record<CacheKind, number> = { full: 4, thumbnail: 8 },
  preloadedImages: Record<CacheKind, Map<string, LockedHTMLImageElement>> = {
    full: new Map(),
    thumbnail: new Map(),
  },
  cacheFor = function cacheFor(
    kind: CacheKind,
  ): Map<string, LockedHTMLImageElement> {
    if (kind === "thumbnail") {
      return preloadedImages.thumbnail;
    }
    return preloadedImages.full;
  },
  rememberImage = function rememberImage(
    source: string,
    image: LockedHTMLImageElement,
    kind: CacheKind,
  ): void {
    const cache = cacheFor(kind);

    // Re-inserting moves the URL to the young end of the LRU.
    cache.delete(source);
    cache.set(source, image);

    while (cache.size > CACHE_LIMITS[kind]) {
      const oldestSource = cache.keys().next().value;
      // Dropping the reference lets the browser reclaim the decoded frame.
      // Clearing `src` would risk firing another request for the current page.
      if (oldestSource !== undefined) {
        cache.delete(oldestSource);
      }
    }
  },
  decodeInBackground = async function decodeInBackground(
    image: LockedHTMLImageElement | undefined,
  ): Promise<void> {
    if (typeof image?.decode === "function") {
      try {
        await image.decode();
      } catch {
        // A failed decode is harmless; the cached element stays reusable.
      }
    }
  },
  cachedPreloadedImage = function cachedPreloadedImage(
    source: string,
    kind: CacheKind,
    isDecode: boolean,
  ): LockedHTMLImageElement | undefined {
    const images = cacheFor(kind),
      cached = images.get(source);

    if (!cached) {
      return undefined;
    }

    rememberImage(source, cached, kind);

    if (isDecode) {
      void decodeInBackground(cached);
    }

    return cached;
  },
  removeFailedImage = function removeFailedImage(
    source: string,
    image: LockedHTMLImageElement,
    kind: CacheKind,
  ): void {
    const images = cacheFor(kind);

    if (images.get(source) === image) {
      images.delete(source);
    }
  },
  listenForImageError = function listenForImageError(
    source: string,
    image: LockedHTMLImageElement,
    kind: CacheKind,
  ): void {
    // A failed speculative load must not poison the cache: drop it so a later
    // Open retries instead of reusing a dead image element.
    image.addEventListener(
      "error",
      () => {
        removeFailedImage(source, image, kind);
      },
      { once: true },
    );
  },
  createEmptyPreloadedImage = function createEmptyPreloadedImage(
    priority: FetchPriority,
  ): LockedHTMLImageElement {
    const image = new Image();

    image.decoding = "async";

    if ("fetchPriority" in image) {
      image.fetchPriority = priority;
    }

    return image;
  },
  createPreloadedImage = function createPreloadedImage(
    options: CreatePreloadedImageOptions,
  ): LockedHTMLImageElement {
    const image = createEmptyPreloadedImage(options.priority);

    listenForImageError(options.src, image, options.kind);
    Reflect.set(image, "src", options.src);
    rememberImage(options.src, image, options.kind);

    if (options.decode) {
      void decodeInBackground(image);
    }
    return image;
  },
  preloadedImageFor = function preloadedImageFor(
    source: string,
    options: PreloadImageOptions,
  ): LockedHTMLImageElement | undefined {
    const { cache = "full", decode = false, priority = "low" } = options,
      kind = resolveCacheKind(cache),
      cached = cachedPreloadedImage(source, kind, decode);

    if (cached) {
      return cached;
    }
    return createPreloadedImage({ decode, kind, priority, src: source });
  },
  preloadImage = function preloadImage(
    options: PreloadImageOptions = {},
  ): LockedHTMLImageElement | undefined {
    const { source } = options;

    if (
      typeof source !== "string" ||
      source === "" ||
      typeof Image === "undefined"
    ) {
      return undefined;
    }

    return preloadedImageFor(source, options);
  },
  preloadImages = function preloadImages(
    srcs: readonly unknown[] | undefined,
    options?: PreloadOptions,
  ): void {
    const sources = srcs ?? [];

    for (const source of sources) {
      preloadImage({ ...options, source });
    }
  },
  // The live element for an already-warmed URL, so a caller can skip a second
  // Probe and decode when the frame is ready to paint.
  getPreloadedImage = function getPreloadedImage({
    cache = "full",
    source,
  }: GetPreloadedImageOptions = {}): LockedHTMLImageElement | undefined {
    if (typeof source !== "string" || source === "") {
      return undefined;
    }

    const kind = resolveCacheKind(cache),
      images = cacheFor(kind),
      image = images.get(source);

    if (image) {
      rememberImage(source, image, kind);
    }

    return image ?? undefined;
  },
  imagePreloadCacheModule = {
    getPreloadedImage,
    preloadImage,
    preloadImages,
  };

export default imagePreloadCacheModule;
