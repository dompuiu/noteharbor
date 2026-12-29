/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-classes-per-file, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, typescript/no-invalid-void-type, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/no-unnecessary-default-arguments, unicorn-js/no-unnecessary-global-this, unicorn/no-useless-undefined, unicorn/prefer-global-this, vitest/max-expects, vitest/no-conditional-expect, vitest/no-conditional-in-test, vitest/padding-around-all -- Popover image tests exercise source sequencing, probe branches, failures, keys, and pick events. */
import { describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import imagePreloadCacheModule from "../src/lib/image-preload-cache";
import popoverImageDisplayModule from "../src/lib/popover-image-display";
import usePopoverImage from "../src/lib/use-popover-image";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  { runPopoverSourceDisplay } = popoverImageDisplayModule,
  flush = function flush(): void {
    flushStagedWrites();
  },
  createDeferred = function createDeferred<T>(): {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
  } {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((promiseResolve) => {
      resolve = promiseResolve;
    });
    return { promise, resolve };
  },
  fakeKeydown = function fakeKeydown(isRepeat = false): KeyboardEvent {
    return new KeyboardEvent("keydown", {
      cancelable: true,
      key: "ArrowRight",
      repeat: isRepeat,
    });
  };

describe("popover image display", () => {
  test("sequences source display across cached, decoded, probe, and listener paths", async () => {
    expect.hasAssertions();

    const setDisplayedSource = vi.fn(),
      context = {
        keyHeldRef: { current: false },
        requestSeqRef: { current: 0 },
        setDisplayedSrc: setDisplayedSource,
        shownSeqRef: { current: 0 },
      };
    runPopoverSourceDisplay(undefined, context);
    expect(setDisplayedSource).toHaveBeenLastCalledWith(undefined);
    expect(context.shownSeqRef.current).toBe(1);
    runPopoverSourceDisplay("", context);
    expect(setDisplayedSource).toHaveBeenLastCalledWith(undefined);
    expect(context.shownSeqRef.current).toBe(2);

    class CompleteImage extends EventTarget {
      public complete = true;
      public fetchPriority = "";
      public naturalWidth = 10;
      public src = "";
      public decoding = "";
      public decode = vi.fn(() => undefined);
    }
    const originalImage = Image;
    vi.stubGlobal("Image", CompleteImage);
    imagePreloadCacheModule.preloadImage({ source: "/cached.jpg" });
    runPopoverSourceDisplay("/cached.jpg", context);
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/cached.jpg");
    expect(context.shownSeqRef.current).toBe(3);

    class DecodeImage extends EventTarget {
      public complete = false;
      public fetchPriority = "";
      public naturalWidth = 0;
      public src = "";
      public decoding = "";
      public decode = vi.fn(() => undefined);
    }
    vi.stubGlobal("Image", DecodeImage);
    runPopoverSourceDisplay("/decode.jpg", context);
    await Promise.resolve();
    await Promise.resolve();
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/decode.jpg");
    expect(context.shownSeqRef.current).toBe(4);

    class RejectDecodeImage extends EventTarget {
      public complete = false;
      public fetchPriority = "";
      public naturalWidth = 0;
      public src = "";
      public decoding = "";
      public decode = vi.fn(async () => {
        await Promise.resolve();
        throw new Error("decode failed");
      });
    }
    vi.stubGlobal("Image", RejectDecodeImage);
    runPopoverSourceDisplay("/reject.jpg", context);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/reject.jpg");
    expect(context.shownSeqRef.current).toBe(5);

    const probes: PortalImage[] = [];
    class PortalImage extends EventTarget {
      public complete = false;
      public fetchPriority = "";
      public naturalWidth = 0;
      public src = "";
      public decoding = "";
      public constructor() {
        super();
        probes.push(this);
      }
    }
    vi.stubGlobal("Image", PortalImage);
    runPopoverSourceDisplay("/listener.jpg", context);
    const firstProbe = probes.at(-1);
    if (!firstProbe) {
      throw new Error("probe image was not created");
    }
    expect(firstProbe.src).toBe("/listener.jpg");
    firstProbe.dispatchEvent(new Event("load"));
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/listener.jpg");
    expect(context.shownSeqRef.current).toBe(6);
    runPopoverSourceDisplay("/error.jpg", context);
    const secondProbe = probes.at(-1);
    secondProbe?.dispatchEvent(new Event("error"));
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/error.jpg");
    expect(context.shownSeqRef.current).toBe(7);

    // Outdated and repeated sequence values are ignored.
    runPopoverSourceDisplay("/pending-a.jpg", context);
    const pendingA = probes.at(-1);
    runPopoverSourceDisplay("/pending-b.jpg", context);
    const pendingB = probes.at(-1);
    pendingB?.dispatchEvent(new Event("load"));
    pendingA?.dispatchEvent(new Event("load"));
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/pending-b.jpg");
    expect(context.shownSeqRef.current).toBe(9);

    // A held key lets an earlier sequence show before the latest source.
    context.keyHeldRef.current = true;
    runPopoverSourceDisplay("/held-a.jpg", context);
    const heldA = probes.at(-1);
    runPopoverSourceDisplay("/held-b.jpg", context);
    const heldB = probes.at(-1);
    heldA?.dispatchEvent(new Event("load"));
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/held-a.jpg");
    heldB?.dispatchEvent(new Event("load"));
    expect(setDisplayedSource).toHaveBeenLastCalledWith("/held-b.jpg");
    const lastSeq = context.shownSeqRef.current;
    heldB?.dispatchEvent(new Event("load"));
    expect(context.shownSeqRef.current).toBe(lastSeq);

    // Cached image that needs decode or reveal listeners.
    vi.stubGlobal("Image", CompleteImage);
    imagePreloadCacheModule.preloadImage({ source: "/warm-decode.jpg" });
    const warmedDecode = imagePreloadCacheModule.getPreloadedImage({
      source: "/warm-decode.jpg",
    });
    if (warmedDecode) {
      Reflect.set(warmedDecode, "complete", false);
      Reflect.set(warmedDecode, "naturalWidth", 0);
      let decodeResolve: (() => void) | undefined;
      Reflect.set(
        warmedDecode,
        "decode",
        vi.fn(async () => {
          return new Promise<void>((resolve) => {
            decodeResolve = resolve;
          });
        }),
      );
      runPopoverSourceDisplay("/warm-decode.jpg", context);
      decodeResolve?.();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      expect(setDisplayedSource).toHaveBeenLastCalledWith("/warm-decode.jpg");
    }

    imagePreloadCacheModule.preloadImage({ source: "/warm-listeners.jpg" });
    const warmedListeners = imagePreloadCacheModule.getPreloadedImage({
      source: "/warm-listeners.jpg",
    });
    if (warmedListeners) {
      Reflect.set(warmedListeners, "complete", false);
      Reflect.set(warmedListeners, "naturalWidth", 0);
      Reflect.set(warmedListeners, "decode", undefined);
      runPopoverSourceDisplay("/warm-listeners.jpg", context);
      warmedListeners.dispatchEvent(new Event("load"));
      expect(setDisplayedSource).toHaveBeenLastCalledWith(
        "/warm-listeners.jpg",
      );
    }
    vi.stubGlobal("Image", originalImage);
  });
});

interface PortalImage extends EventTarget {
  complete: boolean;
  decoding: string;
  decode?: () => Promise<void>;
  fetchPriority: string;
  naturalWidth: number;
  src: string;
}

describe("use popover image", () => {
  test("tracks loading, failures, key-held paging, and keyup/blur release", async () => {
    expect.hasAssertions();

    const decodeDeferred = createDeferred<void>();
    class FakeImage extends EventTarget {
      public complete = false;
      public decoding = "";
      public fetchPriority = "";
      public naturalWidth = 0;
      public src = "";
      public decode = async (): Promise<void> => {
        if (this.src.includes("slow")) {
          await decodeDeferred.promise;
          return;
        }
        if (this.src.includes("fast")) {
          this.complete = true;
          this.naturalWidth = 10;
          return;
        }
        throw new Error("bad decode");
      };
    }
    const originalImage = Image;
    vi.stubGlobal("Image", FakeImage);
    const [source, setSource] = createSignal<string | undefined>(undefined),
      [thumb, setThumb] = createSignal<string | undefined>(undefined),
      state: { model?: ReturnType<typeof usePopoverImage> } = {},
      Harness = function Harness(): JSX.Element {
        state.model = usePopoverImage({
          src: source,
          thumb,
        });
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flush();
    const { model } = state;
    if (!model) {
      throw new Error("popover image did not initialize");
    }

    expect(model.hasSource).toBe(false);
    expect(model.hasImage).toBe(false);
    expect(model.fullLoaded).toBe(false);
    expect(model.imageFailed).toBe(false);
    expect(model.fileName).toBe("");
    expect(model.displayedSrc).toBeUndefined();

    setSource("/fast.jpg");
    setThumb("/thumb.jpg");
    flush();
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(model.displayedSrc).toBe("/fast.jpg");
    expect(model.hasSource).toBe(true);
    expect(model.hasImage).toBe(true);
    expect(model.fullLoaded).toBe(true);

    const move = vi.fn();
    model.pageWithKey(fakeKeydown(true), move);

    expect(move).toHaveBeenCalledTimes(1);

    setSource("/slow.jpg");
    flush();
    const blockedMove = vi.fn(),
      repeatEvent = fakeKeydown(true);
    model.pageWithKey(repeatEvent, blockedMove);

    expect(repeatEvent.defaultPrevented).toBe(true);
    expect(blockedMove).not.toHaveBeenCalled();

    const nonRepeatMove = vi.fn();
    model.pageWithKey(fakeKeydown(false), nonRepeatMove);

    expect(nonRepeatMove).toHaveBeenCalledTimes(1);

    decodeDeferred.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(model.displayedSrc).toBe("/slow.jpg");
    expect(model.fullLoaded).toBe(true);

    model.failImage(undefined);
    model.failImage("");
    model.failImage("/unrelated.jpg");

    expect(model.imageFailed).toBe(false);

    model.failImage("/thumb.jpg");
    flush();

    expect(model.imageFailed).toBe(true);
    expect(model.hasImage).toBe(false);
    expect(model.fileName).toBe("thumb.jpg");

    model.failImage("/slow.jpg");
    flush();

    expect(model.fileName).toBe("slow.jpg");

    setSource("/error.jpg");
    flush();
    await Promise.resolve();
    await Promise.resolve();
    flush();

    expect(model.imageFailed).toBe(false);
    expect(model.fileName).toBe("");
    expect(model.displayedSrc).toBe("/error.jpg");

    model.keyHeldRef.current = true;
    window.dispatchEvent(new Event("keyup"));

    expect(model.keyHeldRef.current).toBe(false);

    model.keyHeldRef.current = true;
    window.dispatchEvent(new Event("blur"));

    expect(model.keyHeldRef.current).toBe(false);

    model.keyHeldRef.current = true;
    unmount();

    expect(model.keyHeldRef.current).toBe(false);

    vi.stubGlobal("Image", originalImage);
  });
});
