// Speculative image loading for the Note slideshow and Image popover.
//
// Every managed image URL the editor builds is versioned with the note's
// `updated_at`, so a URL's bytes never change. A speculative load therefore
// Only has to happen once per URL; the browser's HTTP cache serves every later
// Paint. A small bounded set of `Image` objects is kept alive so the decoded
// Frame survives too, and speculative loads are marked low priority so they
// Never compete with the image the collector is looking at.
import { useEffect, useEffectEvent } from "react";
import imagePreloadCacheModule from "./image-preload-cache";

type CacheKind = "full" | "thumbnail";
type FetchPriority = "auto" | "high" | "low";

interface PreloadOptions {
  readonly cache?: CacheKind;
  readonly decode?: boolean;
  readonly priority?: FetchPriority;
}

interface PreloadHookOptions extends PreloadOptions {
  readonly delay?: number;
}

interface ImageSource {
  readonly src?: string;
}

interface ResolvedPreloadHookOptions {
  readonly cache: CacheKind;
  readonly decode: boolean;
  readonly delay: number;
  readonly priority: FetchPriority;
}

interface PreloadTimer {
  readonly idleHandle?: number;
  readonly timer?: number;
}

const { getPreloadedImage, preloadImage, preloadImages } =
    imagePreloadCacheModule,
  noopCleanup = function noopCleanup(): void {},
  // The previous/next sources in a wrapping image sequence, skipping a
  // Neighbour that is the same image as the open one (a note with only one
  // Side) and any missing source.
  neighbourImageSource = function neighbourImageSource(
    neighbour: ImageSource | undefined,
    current: ImageSource | undefined,
  ): string | undefined {
    if (
      neighbour?.src !== undefined &&
      neighbour.src !== "" &&
      neighbour.src !== current?.src
    ) {
      return neighbour.src;
    }
    return undefined;
  },
  // The previous/next sources in a wrapping image sequence, skipping a
  // Neighbour that is the same image as the open one (a note with only one
  // Side) and any missing source.
  neighbouringImageSources = function neighbouringImageSources(
    items: readonly ImageSource[] | undefined,
    index: number,
  ): readonly string[] {
    if (!items || items.length < 2 || index < 0) {
      return [];
    }

    const count = items.length,
      current = items.at(index);

    return [1, -1]
      .map((offset) => items.at((index + offset + count) % count))
      .map((neighbour) => neighbourImageSource(neighbour, current))
      .filter((source): source is string => source !== undefined);
  },
  filterPreloadUrls = function filterPreloadUrls(
    srcs: readonly unknown[] | undefined,
  ): readonly string[] {
    return (srcs ?? []).filter(
      (source): source is string =>
        typeof source === "string" && source.length > 0,
    );
  },
  cancelPreloadSchedule = function cancelPreloadSchedule(
    scheduled: PreloadTimer,
  ): void {
    if (
      scheduled.idleHandle !== undefined &&
      typeof cancelIdleCallback === "function"
    ) {
      cancelIdleCallback(scheduled.idleHandle);
    }
    if (scheduled.timer !== undefined) {
      clearTimeout(scheduled.timer);
    }
  },
  scheduleIdlePreload = function scheduleIdlePreload(
    scheduled: PreloadTimer,
    run: () => void,
  ): void {
    if (typeof requestIdleCallback === "function") {
      Reflect.set(
        scheduled,
        "idleHandle",
        requestIdleCallback(run, { timeout: 500 }),
      );
    } else {
      Reflect.set(scheduled, "timer", setTimeout(run, 0));
    }
  },
  startPreloadSchedule = function startPreloadSchedule(
    scheduled: PreloadTimer,
    delay: number,
    run: () => void,
  ): void {
    if (delay > 0) {
      Reflect.set(
        scheduled,
        "timer",
        setTimeout(() => {
          scheduleIdlePreload(scheduled, run);
        }, delay),
      );
      return;
    }
    scheduleIdlePreload(scheduled, run);
  },
  schedulePreload = function schedulePreload(
    delay: number,
    callback: () => void,
  ): () => void {
    let isCancelled = false;
    const scheduled: PreloadTimer = {},
      run = (): void => {
        if (!isCancelled) {
          callback();
        }
      };

    startPreloadSchedule(scheduled, delay, run);

    return (): void => {
      isCancelled = true;
      cancelPreloadSchedule(scheduled);
    };
  },
  resolvePreloadHookOptions = function resolvePreloadHookOptions(
    options: PreloadHookOptions,
  ): ResolvedPreloadHookOptions {
    return {
      cache: options.cache ?? "full",
      decode: options.decode ?? false,
      delay: options.delay ?? 0,
      priority: options.priority ?? "low",
    };
  },
  // The callers build fresh arrays each render; the joined key is what tells
  // The effect whether the set actually changed.
  useImagePreload = function useImagePreload(
    srcs: readonly unknown[] | undefined,
    options: PreloadHookOptions = {},
  ): void {
    const { cache, decode, delay, priority } =
        resolvePreloadHookOptions(options),
      urls = filterPreloadUrls(srcs),
      key = urls.join("\n"),
      preloadCurrentUrls = useEffectEvent(() => {
        preloadImages(urls, { cache, decode, priority });
      });

    useEffect(() => {
      if (!key) {
        return noopCleanup;
      }
      return schedulePreload(delay, preloadCurrentUrls);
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
