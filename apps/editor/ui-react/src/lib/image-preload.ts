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

const { getPreloadedImage, preloadImage, preloadImages } =
    imagePreloadCacheModule,
  noopCleanup = function noopCleanup(): void {},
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
      current = items.at(index),
      sources: string[] = [];

    for (const offset of [1, -1]) {
      const neighbour = items.at((index + offset + count) % count);

      if (
        neighbour?.src !== undefined &&
        neighbour.src !== "" &&
        neighbour.src !== current?.src
      ) {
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
        return noopCleanup;
      }

      let isCancelled = false;
      const scheduled: {
          idleHandle?: ReturnType<typeof requestIdleCallback>;
          timer?: ReturnType<typeof setTimeout>;
        } = {},
        run = (): void => {
          if (!isCancelled) {
            preloadCurrentUrls();
          }
        },
        runWhenIdle = (): void => {
          if (isCancelled) {
            return;
          }

          if (typeof requestIdleCallback === "function") {
            scheduled.idleHandle = requestIdleCallback(run, { timeout: 500 });
          } else {
            scheduled.timer = setTimeout(run, 0);
          }
        };

      if (delay > 0) {
        scheduled.timer = setTimeout(runWhenIdle, delay);
      } else {
        runWhenIdle();
      }

      return (): void => {
        isCancelled = true;

        if (
          scheduled.idleHandle !== undefined &&
          typeof cancelIdleCallback === "function"
        ) {
          cancelIdleCallback(scheduled.idleHandle);
        }

        if (scheduled.timer !== undefined) {
          clearTimeout(scheduled.timer);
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
