/* oxlint-disable import/no-named-export -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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

const resolveCacheKindSolid = function resolveCacheKindSolid(
    cache: CacheKind,
  ): CacheKind {
    if (cache === "thumbnail") {
      return "thumbnail";
    }
    return "full";
  },
  CACHE_LIMITS: Record<CacheKind, number> = { full: 4, thumbnail: 8 },
  preloadedImagesSolid: Record<
    CacheKind,
    Map<string, LockedHTMLImageElement>
  > = {
    full: new Map(),
    thumbnail: new Map(),
  },
  cacheForSolid = function cacheForSolid(
    kindSolid: CacheKind,
  ): Map<string, LockedHTMLImageElement> {
    if (kindSolid === "thumbnail") {
      return preloadedImagesSolid.thumbnail;
    }
    return preloadedImagesSolid.full;
  },
  rememberImageSolid = function rememberImageSolid(
    source: string,
    imageSolid: LockedHTMLImageElement,
    kindSolid: CacheKind,
  ): void {
    const cache = cacheForSolid(kindSolid);
    cache.delete(source);
    cache.set(source, imageSolid);
    while (cache.size > CACHE_LIMITS[kindSolid]) {
      const oldestSourceSolid = cache.keys().next().value;
      if (oldestSourceSolid !== undefined) {
        cache.delete(oldestSourceSolid);
      }
    }
  },
  decodeInBackgroundSolid = async function decodeInBackgroundSolid(
    imageSolid: LockedHTMLImageElement | undefined,
  ): Promise<void> {
    if (typeof imageSolid?.decode === "function") {
      try {
        await imageSolid.decode();
      } catch {
        // A failed decode is harmless; the cached element stays reusable.
      }
    }
  },
  cachedPreloadedImageSolid = function cachedPreloadedImageSolid(
    source: string,
    kindSolid: CacheKind,
    isDecodeSolid: boolean,
  ): LockedHTMLImageElement | undefined {
    const imagesSolid = cacheForSolid(kindSolid),
      cachedSolid = imagesSolid.get(source);
    if (!cachedSolid) {
      return undefined;
    }
    rememberImageSolid(source, cachedSolid, kindSolid);
    if (isDecodeSolid) {
      void decodeInBackgroundSolid(cachedSolid);
    }
    return cachedSolid;
  },
  removeFailedImageSolid = function removeFailedImageSolid(
    source: string,
    imageSolid: LockedHTMLImageElement,
    kindSolid: CacheKind,
  ): void {
    const imagesSolid = cacheForSolid(kindSolid);
    if (imagesSolid.get(source) === imageSolid) {
      imagesSolid.delete(source);
    }
  },
  listenForImageErrorSolid = function listenForImageErrorSolid(
    source: string,
    imageSolid: LockedHTMLImageElement,
    kindSolid: CacheKind,
  ): void {
    imageSolid.addEventListener(
      "error",
      (): void => {
        removeFailedImageSolid(source, imageSolid, kindSolid);
      },
      { once: true },
    );
  },
  createEmptyPreloadedImageSolid = function createEmptyPreloadedImageSolid(
    priority: FetchPriority,
  ): LockedHTMLImageElement {
    const imageSolid = new Image();
    Reflect.set(imageSolid, "decoding", "async");
    if ("fetchPriority" in imageSolid) {
      Reflect.set(imageSolid, "fetchPriority", priority);
    }
    return imageSolid;
  },
  createPreloadedImageSolid = function createPreloadedImageSolid(
    optionsSolid: CreatePreloadedImageOptions,
  ): LockedHTMLImageElement {
    const imageSolid = createEmptyPreloadedImageSolid(optionsSolid.priority);
    listenForImageErrorSolid(optionsSolid.src, imageSolid, optionsSolid.kind);
    Reflect.set(imageSolid, "src", optionsSolid.src);
    rememberImageSolid(optionsSolid.src, imageSolid, optionsSolid.kind);
    if (optionsSolid.decode) {
      void decodeInBackgroundSolid(imageSolid);
    }
    return imageSolid;
  },
  preloadedImageForSolid = function preloadedImageForSolid(
    source: string,
    optionsSolid: PreloadImageOptions,
  ): LockedHTMLImageElement | undefined {
    const { cache = "full", decode = false, priority = "low" } = optionsSolid,
      kindSolid = resolveCacheKindSolid(cache),
      cachedSolid = cachedPreloadedImageSolid(source, kindSolid, decode);
    if (cachedSolid) {
      return cachedSolid;
    }
    return createPreloadedImageSolid({
      decode,
      kind: kindSolid,
      priority,
      src: source,
    });
  },
  preloadImageSolid = function preloadImageSolid(
    optionsSolid: PreloadImageOptions = {},
  ): LockedHTMLImageElement | undefined {
    const { source } = optionsSolid;
    if (
      typeof source !== "string" ||
      source === "" ||
      typeof Image === "undefined"
    ) {
      return undefined;
    }
    return preloadedImageForSolid(source, optionsSolid);
  },
  preloadImagesSolid = function preloadImagesSolid(
    srcsSolid: readonly unknown[] | undefined,
    optionsSolid?: PreloadOptions,
  ): void {
    const sourcesSolid = srcsSolid ?? [];
    for (const source of sourcesSolid) {
      preloadImageSolid({ ...optionsSolid, source });
    }
  },
  getPreloadedImageSolid = function getPreloadedImageSolid({
    cache = "full",
    source,
  }: GetPreloadedImageOptions = {}): LockedHTMLImageElement | undefined {
    if (typeof source !== "string" || source === "") {
      return undefined;
    }
    const kindSolid = resolveCacheKindSolid(cache),
      imagesSolid = cacheForSolid(kindSolid),
      imageSolid = imagesSolid.get(source);
    if (imageSolid) {
      rememberImageSolid(source, imageSolid, kindSolid);
    }
    return imageSolid;
  },
  imagePreloadCacheModuleSolid = {
    getPreloadedImage: getPreloadedImageSolid,
    preloadImage: preloadImageSolid,
    preloadImages: preloadImagesSolid,
  };

export default imagePreloadCacheModuleSolid;
