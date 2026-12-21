// Speculative image loading for the Note slideshow and Image popover.
//
// Every managed image URL the editor builds is versioned with the note's
// `updated_at`, so a URL's bytes never change. A speculative load therefore
// Only has to happen once per URL; the browser's HTTP cache serves every later
// Paint. A small bounded set of `Image` objects is kept alive so the decoded
// Frame survives too, and speculative loads are marked low priority so they
// Never compete with the image the collector is looking at.
import { useEffect, useEffectEvent } from "react";

type CacheKind = "full" | "thumbnail";
type FetchPriority = "auto" | "high" | "low";

interface PreloadOptions {
  cache?: CacheKind;
  decode?: boolean;
  priority?: FetchPriority;
}

interface PreloadImageOptions extends PreloadOptions {
  source?: unknown;
}

interface GetPreloadedImageOptions {
  cache?: CacheKind;
  source?: unknown;
}

interface PreloadHookOptions extends PreloadOptions {
  delay?: number;
}

interface ImageSource {
  src?: string;
}

interface CreatePreloadedImageOptions {
  decode: boolean;
  kind: CacheKind;
  priority: FetchPriority;
  src: string;
}

const resolveCacheKind = function resolveCacheKind(
    cache: CacheKind,
  ): CacheKind {
    if (cache === "thumbnail") {
      return "thumbnail";
    }
    return "full";
  },
  cachedPreloadedImage = function cachedPreloadedImage(
    source: string,
    kind: CacheKind,
    isDecode: boolean,
  ): HTMLImageElement | undefined {
    const images = cacheFor(kind),
      cached = images.get(source);

    if (!cached) {
      return;
    }

    rememberImage(source, cached, kind);

    if (isDecode) {
      void decodeInBackground(cached);
    }

    return cached;
  },
  createPreloadedImage = function createPreloadedImage({
    decode,
    kind,
    priority,
    src,
  }: CreatePreloadedImageOptions): HTMLImageElement {
    const images = cacheFor(kind),
      image = new Image();

    image.decoding = "async";

    if ("fetchPriority" in image) {
      image.fetchPriority = priority;
    }

    // A failed speculative load must not poison the cache: drop it so a later
    // Open retries instead of reusing a dead image element.
    image.addEventListener(
      "error",
      () => {
        if (images.get(src) === image) {
          images.delete(src);
        }
      },
      { once: true },
    );

    image.src = src;
    rememberImage(src, image, kind);

    if (decode) {
      void decodeInBackground(image);
    }

    return image;
  },
  // Full-size plate scans run to several megabytes, and a decoded frame is much
  // Larger than the file. Thumbnails are tiny by comparison, so the two sizes
  // Get their own budgets: a walk over slides can hold a window of thumbnails
  // Without evicting the full plate the popover is about to show.
  CACHE_LIMITS: Record<CacheKind, number> = { full: 4, thumbnail: 8 },
  preloadedImages: Record<CacheKind, Map<string, HTMLImageElement>> = {
    full: new Map(),
    thumbnail: new Map(),
  },
  cacheFor = function cacheFor(kind: CacheKind): Map<string, HTMLImageElement> {
    if (kind === "thumbnail") {
      return preloadedImages.thumbnail;
    }
    return preloadedImages.full;
  },
  rememberImage = function rememberImage(
    source: string,
    image: HTMLImageElement,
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
      if (oldestSource != undefined) {
        cache.delete(oldestSource);
      }
    }
  },
  decodeInBackground = async function decodeInBackground(
    image: HTMLImageElement | undefined,
  ): Promise<void> {
    if (typeof image?.decode === "function") {
      try {
        await image.decode();
      } catch {
        // A failed decode is harmless; the cached element stays reusable.
      }
    }
  },
  preloadImage = function preloadImage({
    cache = "full",
    decode = false,
    priority = "low",
    source,
  }: PreloadImageOptions = {}): HTMLImageElement | undefined {
    if (!source || typeof source !== "string" || typeof Image === "undefined") {
      return;
    }

    const kind = resolveCacheKind(cache),
      cached = cachedPreloadedImage(source, kind, decode);

    if (cached) {
      return cached;
    }

    return createPreloadedImage({ decode, kind, priority, src: source });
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
  }: GetPreloadedImageOptions = {}): HTMLImageElement | undefined {
    if (!source || typeof source !== "string") {
      return;
    }

    const kind = resolveCacheKind(cache),
      images = cacheFor(kind),
      image = images.get(source);

    if (image) {
      rememberImage(source, image, kind);
    }

    return image ?? undefined;
  },
  // The previous/next sources in a wrapping image sequence, skipping a
  // Neighbour that is the same image as the open one (a note with only one
  // Side) and any missing source.
  neighbouringImageSources = function neighbouringImageSources(
    items: readonly ImageSource[] | undefined,
    index: number,
  ): string[] {
    if (!items || items.length < 2 || index < 0) {
      return [];
    }

    const count = items.length,
      current = items.at(index),
      sources: string[] = [];

    for (const offset of [1, -1]) {
      const neighbour = items.at((index + offset + count) % count);

      if (neighbour?.src && neighbour.src !== current?.src) {
        sources.push(neighbour.src);
      }
    }

    return sources;
  },
  // Preloads a changing set of URLs after the current paint. A non-zero `delay`
  // Waits that long before asking for an idle slot, so a held arrow key does not
  // Queue a fetch for every note it skips past.
  useImagePreload = function useImagePreload(
    srcs: readonly unknown[] | undefined,
    {
      cache = "full",
      decode = false,
      delay = 0,
      priority = "low",
    }: PreloadHookOptions = {},
  ): void {
    const urls = (srcs ?? []).filter(
        (source): source is string =>
          typeof source === "string" && source.length > 0,
      ),
      // The callers build fresh arrays each render; the joined key is what tells
      // The effect whether the set actually changed.
      key = urls.join("\n"),
      preloadCurrentUrls = useEffectEvent(() => {
        preloadImages(urls, { cache, decode, priority });
      });

    useEffect(() => {
      if (!key) {
        return;
      }

      let isCancelled = false,
        idleHandle: ReturnType<typeof requestIdleCallback> | undefined,
        timer: ReturnType<typeof setTimeout> | undefined;
      const run = () => {
          if (!isCancelled) {
            preloadCurrentUrls();
          }
        },
        runWhenIdle = () => {
          if (isCancelled) {
            return;
          }

          if (typeof requestIdleCallback === "function") {
            idleHandle = requestIdleCallback(run, { timeout: 500 });
          } else {
            timer = setTimeout(run, 0);
          }
        };

      if (delay > 0) {
        timer = setTimeout(runWhenIdle, delay);
      } else {
        runWhenIdle();
      }

      return () => {
        isCancelled = true;

        if (
          idleHandle != undefined &&
          typeof cancelIdleCallback === "function"
        ) {
          cancelIdleCallback(idleHandle);
        }

        if (timer != undefined) {
          clearTimeout(timer);
        }
      };
      // The callers pass fresh arrays each render; `key` is what says whether
      // The set of sources actually changed.
    }, [cache, decode, delay, key, priority]);
  },
  imagePreloadModule = {
    getPreloadedImage,
    neighbouringImageSources,
    preloadImage,
    preloadImages,
    useImagePreload,
  };

export default imagePreloadModule;
