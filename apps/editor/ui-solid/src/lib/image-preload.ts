/* oxlint-disable eslint/max-lines-per-function, import/no-named-export, typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import { createEffect } from "solid-js";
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
  idleHandle?: number;
  timer?: ReturnType<typeof setTimeout>;
}

const { getPreloadedImage, preloadImage, preloadImages } =
    imagePreloadCacheModule,
  noopCleanupSolid = (): void => undefined,
  neighbourImageSourceSolid = function neighbourImageSourceSolid(
    neighbourSolid: ImageSource | undefined,
    currentSolid: ImageSource | undefined,
  ): string | undefined {
    if (
      neighbourSolid?.src !== undefined &&
      neighbourSolid.src !== "" &&
      neighbourSolid.src !== currentSolid?.src
    ) {
      return neighbourSolid.src;
    }
    return undefined;
  },
  neighbouringImageSourcesSolid = function neighbouringImageSourcesSolid(
    itemsSolid: readonly ImageSource[] | undefined,
    indexSolid: number,
  ): readonly string[] {
    if (!itemsSolid || itemsSolid.length < 2 || indexSolid < 0) {
      return [];
    }
    const countSolid = itemsSolid.length,
      currentSolid = itemsSolid.at(indexSolid);
    return [1, -1]
      .map((offsetSolid) =>
        itemsSolid.at((indexSolid + offsetSolid + countSolid) % countSolid),
      )
      .map((neighbourSolid) =>
        neighbourImageSourceSolid(neighbourSolid, currentSolid),
      )
      .filter(
        (sourceSolid): sourceSolid is string => sourceSolid !== undefined,
      );
  },
  filterPreloadUrlsSolid = function filterPreloadUrlsSolid(
    srcsSolid: readonly unknown[] | undefined,
  ): readonly string[] {
    return (srcsSolid ?? []).filter(
      (sourceSolid): sourceSolid is string =>
        typeof sourceSolid === "string" && sourceSolid.length > 0,
    );
  },
  cancelPreloadScheduleSolid = function cancelPreloadScheduleSolid(
    scheduledSolid: PreloadTimer,
  ): void {
    if (
      scheduledSolid.idleHandle !== undefined &&
      typeof cancelIdleCallback === "function"
    ) {
      cancelIdleCallback(scheduledSolid.idleHandle);
    }
    if (scheduledSolid.timer !== undefined) {
      clearTimeout(scheduledSolid.timer);
    }
  },
  scheduleIdlePreloadSolid = function scheduleIdlePreloadSolid(
    scheduledSolid: PreloadTimer,
    runSolid: () => void,
  ): void {
    if (typeof requestIdleCallback === "function") {
      scheduledSolid.idleHandle = requestIdleCallback(runSolid, {
        timeout: 500,
      });
    } else {
      scheduledSolid.timer = setTimeout(runSolid, 0);
    }
  },
  startPreloadScheduleSolid = function startPreloadScheduleSolid(
    scheduledSolid: PreloadTimer,
    delay: number,
    runSolid: () => void,
  ): void {
    if (delay > 0) {
      scheduledSolid.timer = setTimeout(() => {
        scheduleIdlePreloadSolid(scheduledSolid, runSolid);
      }, delay);
      return;
    }
    scheduleIdlePreloadSolid(scheduledSolid, runSolid);
  },
  schedulePreloadSolid = function schedulePreloadSolid(
    delay: number,
    callbackSolid: () => void,
  ): () => void {
    let isCancelledSolid = false;
    const scheduledSolid: PreloadTimer = {},
      runSolid = (): void => {
        if (!isCancelledSolid) {
          callbackSolid();
        }
      };
    startPreloadScheduleSolid(scheduledSolid, delay, runSolid);
    return (): void => {
      isCancelledSolid = true;
      cancelPreloadScheduleSolid(scheduledSolid);
    };
  },
  resolvePreloadHookOptionsSolid = function resolvePreloadHookOptionsSolid(
    optionsSolid: PreloadHookOptions,
  ): ResolvedPreloadHookOptions {
    return {
      cache: optionsSolid.cache ?? "full",
      decode: optionsSolid.decode ?? false,
      delay: optionsSolid.delay ?? 0,
      priority: optionsSolid.priority ?? "low",
    };
  },
  useImagePreloadSolid = function useImagePreloadSolid(
    getSrcsSolid: () => readonly unknown[] | undefined,
    optionsSolid: PreloadHookOptions = {},
  ): void {
    const { cache, decode, delay, priority } =
      resolvePreloadHookOptionsSolid(optionsSolid);
    createEffect(
      () => {
        const urls = filterPreloadUrlsSolid(getSrcsSolid());
        return { key: urls.join("\n"), urls };
      },
      ({ key, urls }) => {
        if (!key) {
          return noopCleanupSolid;
        }
        return schedulePreloadSolid(delay, (): void => {
          preloadImages(urls, { cache, decode, priority });
        });
      },
    );
  },
  imagePreloadModuleSolid = {
    getPreloadedImage,
    neighbouringImageSources: neighbouringImageSourcesSolid,
    preloadImage,
    preloadImages,
    useImagePreload: useImagePreloadSolid,
  };

export default imagePreloadModuleSolid;
