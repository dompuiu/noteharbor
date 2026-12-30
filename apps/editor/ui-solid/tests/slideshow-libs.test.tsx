/* oxlint-disable eslint/capitalized-comments, eslint/max-classes-per-file, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-unused-expressions, eslint/one-var, eslint/prefer-destructuring, eslint/sort-imports, typescript/no-confusing-void-expression, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn-js/name-replacements, unicorn-js/no-array-front-mutation, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test, vitest/padding-around-all -- Slideshow and image-preload library tests cover navigation, preview curation, cache limits, and paced moves. */
import { describe, expect, test, vi } from "vitest";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { render, renderHook } from "@solidjs/testing-library";
import toastModule from "../src/components/toast";
import imagePreloadModule from "../src/lib/image-preload";
import imagePreloadCacheModule from "../src/lib/image-preload-cache";
import imagePanZoomGeometryModule from "../src/lib/image-pan-zoom-geometry";
import imagePanZoomHelpersModule from "../src/lib/image-pan-zoom-helpers";
import imagePanZoomLayoutModule from "../src/lib/image-pan-zoom-layout";
import slideshowDisplayModule from "../src/lib/slideshow-display";
import slideshowFocusModule from "../src/lib/slideshow-focus";
import slideshowPreviewModule from "../src/lib/slideshow-preview";
import slideshowPreviewItemsModule from "../src/lib/slideshow-preview-items";
import tableRouteModule, { type TableRoute } from "../src/lib/table-route";
import tableSlideshowPreviewModule from "../src/lib/table-slideshow-preview";
import usePacedMove from "../src/lib/use-paced-move";
import useSlideshowFoundationModule from "../src/lib/use-slideshow-foundation";
import solidHarness from "./support/solid-harness";
import fixturesModule from "./support/fixtures";

const { useSlideshowFoundation, useSlideshowPacedMoves } =
    useSlideshowFoundationModule,
  { ToastProvider } = toastModule,
  { emptyTableRoute } = tableRouteModule,
  { flushStagedWrites } = solidHarness,
  { makeImage, makeNote } = fixturesModule,
  route = function route(
    overrides: Readonly<Partial<TableRoute>> = {},
  ): TableRoute {
    return { ...emptyTableRoute(), ...overrides };
  },
  notes = [
    makeNote({
      denomination: "One Leu",
      display_order: 1,
      id: 1,
      images: [
        makeImage({ localPath: "/front.jpg", type: "front", variant: "full" }),
        makeImage({
          localPath: "/front-thumb.jpg",
          type: "front",
          variant: "thumbnail",
        }),
      ],
      updated_at: "v1",
    }),
    makeNote({
      denomination: "Two Leu",
      display_order: 2,
      id: 2,
      images: [
        makeImage({ localPath: "/back.jpg", type: "back", variant: "full" }),
      ],
    }),
  ];

describe("slideshow preview items and helpers", () => {
  test("versions image paths, picks images, and extracts file names", () => {
    expect.hasAssertions();

    expect(
      slideshowPreviewItemsModule.fileNameFromPath(
        "/api/images/notes/1/front%20full.jpg?v=1",
      ),
    ).toBe("front full.jpg");
    expect(slideshowPreviewItemsModule.fileNameFromPath(undefined)).toBe("");
    expect(
      slideshowPreviewItemsModule.fileNameFromPath("/bad/%E0%A4%A.jpg"),
    ).toBe("%E0%A4%A.jpg");

    const note = notes[0],
      items = slideshowPreviewItemsModule.getPreviewItems(note);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      alt: "One Leu, Front",
      kind: "front",
      label: "Front",
      slide: "/front.jpg?v=v1&w=1600",
      src: "/front.jpg?v=v1",
      thumb: "/front-thumb.jpg?v=v1",
    });

    const withMissing = slideshowPreviewItemsModule.getPreviewItems(
      makeNote({ denomination: "Empty" }),
      { includeMissingSides: true },
    );

    expect(withMissing).toMatchObject([
      { alt: "Empty, Front", kind: "front", src: undefined },
      { alt: "Empty, Back", kind: "back", src: undefined },
    ]);

    const missing = slideshowPreviewItemsModule.getPreviewItems(
      makeNote({ denomination: "Empty" }),
    );

    expect(missing).toStrictEqual([
      {
        alt: "Empty preview unavailable",
        kind: "missing",
        label: "No image",
        slide: undefined,
        src: undefined,
        thumb: undefined,
      },
    ]);

    const queryNote = makeNote({
      images: [
        makeImage({
          localPath: "/front.jpg?v=1",
          type: "front",
          variant: "full",
        }),
      ],
      updated_at: "",
    });

    expect(
      slideshowPreviewItemsModule.getPreviewItems(queryNote)[0],
    ).toMatchObject({
      slide: "/front.jpg?v=1&w=1600",
      src: "/front.jpg?v=1",
    });
  });

  test("resolves collection names, sequences, announcements, and progress copy", () => {
    expect.hasAssertions();

    const note = notes[0],
      preview = slideshowPreviewModule;

    expect(
      preview.resolveNoteCollectionName(note, { 1: "Mapped" }, "Fallback"),
    ).toBe("Mapped");
    expect(
      preview.resolveNoteCollectionName(
        makeNote({ collection_id: 1, collection_name: "Own" }),
        { 1: "Mapped" },
        "Fallback",
      ),
    ).toBe("Own");
    expect(
      preview.resolveNoteCollectionName(
        makeNote({ collection_id: 2 }),
        { 1: "Mapped" },
        "Fallback",
      ),
    ).toBe("Fallback");
    expect(
      preview.resolveNoteCollectionName(undefined, undefined, " Fallback "),
    ).toBe("Fallback");
    expect(
      preview.resolveNoteCollectionName(makeNote(), undefined, "Fallback"),
    ).toBe("Fallback");

    expect(preview.getPreviewSequence(notes, undefined)).toStrictEqual([]);
    expect(preview.getPreviewSequence(notes, "")).toStrictEqual([]);

    const sequence = preview.getPreviewSequence(notes, "front");

    expect(sequence.map((item) => [item.note.id, item.kind])).toStrictEqual([
      [1, "front"],
      [1, "back"],
      [2, "front"],
      [2, "back"],
    ]);
    expect(preview.findPreviewIndex(sequence, notes[0], "back")).toBe(1);
    expect(preview.findPreviewIndex(sequence, undefined, "back")).toBe(-1);
    expect(preview.findPreviewIndex(sequence, notes[0], undefined)).toBe(-1);
    expect(preview.findPreviewIndex(sequence, notes[0], "")).toBe(-1);

    expect(preview.getNeighbourNote(notes, 0, -1)).toBeUndefined();
    expect(preview.getNeighbourNote(notes, 1, 1)).toBeUndefined();
    expect(preview.getNeighbourNote(notes, 0, 1)).toBe(notes[1]);
    expect(preview.getNeighbouringThumbs(notes, 0)).toStrictEqual([
      "/back.jpg",
    ]);
    expect(preview.getNeighbouringThumbs(notes, 1)).toStrictEqual([
      "/front-thumb.jpg?v=v1",
    ]);
    expect(preview.getNeighbouringThumbs([], 0)).toStrictEqual([]);
    expect(preview.getNeighbouringSlides(notes, 0)).toStrictEqual([
      "/back.jpg?w=1600",
    ]);
    expect(preview.getNeighbouringSlides(notes, 1)).toStrictEqual([
      "/front.jpg?v=v1&w=1600",
    ]);
    expect(preview.getNeighbouringSlides([], 0)).toStrictEqual([]);

    expect(preview.getNoteAnnouncement(undefined, 0, 2)).toBe("");
    expect(preview.getNoteAnnouncement(notes[0], 0, 2)).toBe(
      "note 1 of 2, One Leu",
    );
    expect(preview.getNoteAnnouncement(makeNote(), 0, 1)).toBe(
      "note 1 of 1, Untitled note",
    );
    expect(preview.getSlideshowTitle(undefined)).toBe("Note slideshow");
    expect(preview.getSlideshowTitle(notes[0])).toBe("One Leu");
    expect(preview.getWalkProgressCopy(1)).toBe("Collection · walking 1 note");
    expect(preview.getWalkProgressCopy(2)).toBe("Collection · walking 2 notes");
    expect(preview.fileNameFromPath).toBeTypeOf("function");
    expect(preview.getPreviewItems).toBeTypeOf("function");
  });
});

describe("slideshow display and focus", () => {
  test("builds display state and resolves preview items", () => {
    expect.hasAssertions();

    expect(slideshowDisplayModule.itemAt(["a", "b"], 1)).toBe("b");
    expect(slideshowDisplayModule.itemAt(["a"], -1)).toBeUndefined();
    expect(
      slideshowDisplayModule.resolvePreviewItems(notes[0], 0),
    ).toStrictEqual([]);
    expect(
      slideshowDisplayModule.resolvePreviewItems(notes[0], 2),
    ).toHaveLength(2);
    expect(
      slideshowDisplayModule.buildSlideshowDisplayState(1, undefined),
    ).toStrictEqual({ previewSequenceIndex: 0, resolvedAriaModal: "true" });
    expect(
      slideshowDisplayModule.buildSlideshowDisplayState(1, {
        alt: "",
        kind: "front",
        label: "",
        slide: undefined,
        src: "",
        thumb: undefined,
      }),
    ).toStrictEqual({ previewSequenceIndex: 2, resolvedAriaModal: undefined });

    class FakeImage extends EventTarget {
      public decoding = "";
      public fetchPriority = "";
      public src = "";
    }
    vi.stubGlobal("Image", FakeImage);
    slideshowDisplayModule.preloadPreviewItem({
      alt: "",
      kind: "front",
      label: "",
      slide: undefined,
      src: "https://example.com/preload.jpg",
      thumb: undefined,
    });

    expect(
      imagePreloadCacheModule.getPreloadedImage({
        source: "https://example.com/preload.jpg",
      }),
    ).toBeInstanceOf(FakeImage);
  });

  test("creates slideshow actions for moving, preview closing, and copying", async () => {
    expect.hasAssertions();

    const onChangeIndex = vi.fn(),
      onClosePreview = vi.fn(),
      requestRoomMove = vi.fn((move: () => void) => {
        move();
      }),
      onCopy = vi.fn(),
      cancelPreviewMove = vi.fn(),
      shellToast = { show: vi.fn() },
      options = {
        cancelPreviewMove,
        currentIndex: 1,
        note: notes[0],
        notesLength: 3,
        onChangeIndex,
        onClosePreview,
        onCopy,
        requestRoomMove,
        shellToastRef: { current: shellToast as never },
      },
      actions = slideshowDisplayModule.createSlideshowActions(options);
    actions.moveSlideshow(-1);

    expect(requestRoomMove).toHaveBeenCalled();
    expect(onChangeIndex).toHaveBeenCalled();

    const updater = onChangeIndex.mock.calls[0][0] as (
      current: number,
    ) => number;

    expect(updater(1)).toBe(0);
    expect(updater(9)).toBe(2);

    actions.moveSlideshow(5);

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    actions.leavePreview();

    expect(cancelPreviewMove).toHaveBeenCalled();
    expect(onClosePreview).toHaveBeenCalledWith(1);

    const writeText = vi.fn(async () => {
      /* empty */
    });
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await actions.handleCopyNoteDetails();

    expect(writeText).toHaveBeenCalled();
    expect(shellToast.show).toHaveBeenCalledWith("Note fields copied");

    const failing = slideshowDisplayModule.createSlideshowActions({
      ...options,
      onCopy,
      shellToastRef: undefined,
    });
    writeText.mockRejectedValueOnce(new Error("denied"));
    await failing.handleCopyNoteDetails();

    expect(onCopy).toHaveBeenCalledWith(
      "Could not copy note details to clipboard.",
    );

    slideshowDisplayModule
      .createSlideshowActions({
        ...options,
        onClosePreview: undefined,
        shellToastRef: undefined,
      })
      .leavePreview();

    expect(cancelPreviewMove).toHaveBeenCalledTimes(2);
  });

  test("syncs slideshow focus between preview, room, and closed states", () => {
    expect.hasAssertions();

    const screen = document.createElement("section");
    screen.tabIndex = -1;
    const trigger = document.createElement("button");
    let isFocusedTrigger = false;
    let isFocusedScreen = false;
    trigger.focus = (): void => {
      isFocusedTrigger = true;
    };
    screen.focus = (): void => {
      isFocusedScreen = true;
    };
    document.body.append(screen);
    screen.append(trigger);
    const previewOpenRef = { current: false },
      previewTriggerRef = {
        current: undefined as LockedHTMLButtonElement | undefined,
      },
      screenRef = {
        current: screen as LockedHTMLElement | null,
      };
    let activeOverride: Element | null = null;
    vi.spyOn(document, "activeElement", "get").mockImplementation(
      () => activeOverride,
    );

    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: "front",
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });
    expect(previewOpenRef.current).toBe(true);
    expect(isFocusedScreen).toBe(false);

    activeOverride = document.body;
    previewTriggerRef.current = trigger;
    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: "front",
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });
    expect(previewOpenRef.current).toBe(true);

    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: undefined,
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });
    expect(isFocusedTrigger).toBe(true);

    previewOpenRef.current = false;
    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: true,
      previewKind: undefined,
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });

    expect(isFocusedScreen).toBe(false);

    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: undefined,
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });

    expect(isFocusedScreen).toBe(true);

    activeOverride = trigger;
    isFocusedScreen = false;
    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: undefined,
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });

    expect(isFocusedScreen).toBe(false);

    screenRef.current = null;
    slideshowFocusModule.syncSlideshowFocus({
      keyboardDisabled: false,
      previewKind: undefined,
      previewOpenRef,
      previewTriggerRef,
      screenRef,
    });
    screen.remove();
  });
});

describe("table slideshow preview navigation", () => {
  test("resolves next notes, moved previews, jumps, and edges", () => {
    expect.hasAssertions();

    const active = route({
      kind: "slideshow",
      noteId: 1,
      previewKind: "front",
    });

    expect(
      tableSlideshowPreviewModule.resolveNextSlideshowNote(
        notes,
        active,
        (current) => current + 1,
      )?.id,
    ).toBe(2);
    expect(
      tableSlideshowPreviewModule.resolveNextSlideshowNote(notes, active, 5)
        ?.id,
    ).toBe(2);
    expect(
      tableSlideshowPreviewModule.resolveNextSlideshowNote(notes, route(), 0)
        ?.id,
    ).toBe(1);

    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, notes, 1),
    ).toStrictEqual({ noteId: 1, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, notes, 2),
    ).toStrictEqual({ noteId: 2, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, notes, -1),
    ).toStrictEqual({ noteId: 2, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(
        route({ kind: "slideshow", noteId: 1, previewKind: "side" }),
        notes,
        1,
      ),
    ).toStrictEqual({ noteId: 1, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(
        route({ kind: "slideshow", noteId: 1, previewKind: "side" }),
        notes,
        -1,
      ),
    ).toStrictEqual({ noteId: 1, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(
        route({ kind: "slideshow", noteId: 1, previewKind: "back" }),
        notes,
        1,
      ),
    ).toStrictEqual({ noteId: 2, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, notes, -2),
    ).toStrictEqual({ noteId: 2, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, notes, -3),
    ).toStrictEqual({ noteId: 1, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(route(), notes, 1),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(active, [], 1),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveMovedPreview(
        route({ kind: "slideshow", noteId: 99, previewKind: "front" }),
        notes,
        1,
      ),
    ).toBeUndefined();

    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: active,
        position: 1,
        slideshowNotes: notes,
      }),
    ).toStrictEqual({ noteId: 1, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: active,
        position: 4,
        slideshowNotes: notes,
      }),
    ).toStrictEqual({ noteId: 2, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: active,
        position: -2,
        slideshowNotes: notes,
      }),
    ).toStrictEqual({ noteId: 1, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: route(),
        position: 1,
        slideshowNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveJumpPreview({
        currentRoute: active,
        position: 1,
        slideshowNotes: [],
      }),
    ).toBeUndefined();

    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: active,
        edge: "start",
        slideshowNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: active,
        edge: "end",
        slideshowNotes: notes,
      }),
    ).toStrictEqual({ noteId: 2, previewKind: "back" });
    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: active,
        edge: "start",
        slideshowNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: route({
          kind: "slideshow",
          noteId: 2,
          previewKind: "back",
        }),
        edge: "end",
        slideshowNotes: notes,
      }),
    ).toBeUndefined();
    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: active,
        edge: "start",
        slideshowNotes: [notes[1]],
      }),
    ).toStrictEqual({ noteId: 2, previewKind: "front" });
    expect(
      tableSlideshowPreviewModule.resolveJumpPreviewEdge({
        currentRoute: route(),
        edge: "start",
        slideshowNotes: notes,
      }),
    ).toBeUndefined();
  });
});

describe("paced move and image preload", () => {
  test("paces moves, settles walking state, and cancels pending timers", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.setSystemTime(0);

    const hook = renderHook(() => usePacedMove()),
      moves: number[] = [];
    hook.result.requestMove(() => {
      moves.push(1);
    });
    flushStagedWrites();

    expect(moves).toStrictEqual([1]);
    expect(hook.result.walking).toBe(true);

    hook.result.requestMove(() => {
      moves.push(2);
    });
    hook.result.requestMove(() => {
      moves.push(3);
    });
    vi.advanceTimersByTime(199);

    expect(moves).toStrictEqual([1]);

    vi.advanceTimersByTime(1);
    flushStagedWrites();

    expect(moves).toStrictEqual([1, 3]);

    vi.advanceTimersByTime(300);
    flushStagedWrites();

    expect(hook.result.walking).toBe(false);

    vi.setSystemTime(700);
    hook.result.requestMove(() => {
      moves.push(4);
    });
    hook.result.requestMove(() => {
      moves.push(5);
    });
    hook.result.cancelPendingMove();
    vi.advanceTimersByTime(1000);

    expect(moves).toStrictEqual([1, 3, 4]);

    hook.result.cancelPendingMove();
    hook.result.requestMove(() => {
      moves.push(6);
    });
    hook.result.cancelPendingMove();
    vi.advanceTimersByTime(1000);

    expect(moves).toStrictEqual([1, 3, 4, 6]);

    hook.result.requestMove(() => {
      moves.push(7);
    });
    hook.result.requestMove(() => {
      moves.push(8);
    });
    hook.cleanup();
    vi.advanceTimersByTime(1000);

    expect(moves).toStrictEqual([1, 3, 4, 6, 7]);

    vi.useRealTimers();
  });

  test("marks walking before a move that flushes staged writes", () => {
    expect.hasAssertions();

    const hook = renderHook(() => usePacedMove());

    hook.result.requestMove(() => {
      flushStagedWrites();
      expect(hook.result.walking).toBe(true);
    });

    hook.cleanup();
  });

  test("preloads images, reuses cache entries, evicts old entries, and drops errors", async () => {
    expect.hasAssertions();

    class FakeImage extends EventTarget {
      public static created: FakeImage[] = [];
      public decodeCalls = 0;
      public decoding = "";
      public fetchPriority = "";
      public src = "";

      public constructor() {
        super();
        FakeImage.created.push(this);
      }

      public async decode(): Promise<void> {
        this.decodeCalls += 1;
        await Promise.resolve();
      }
    }
    vi.stubGlobal("Image", FakeImage);
    FakeImage.created = [];

    expect(imagePreloadCacheModule.preloadImage()).toBeUndefined();
    expect(
      imagePreloadCacheModule.preloadImage({ source: "" }),
    ).toBeUndefined();
    expect(
      imagePreloadCacheModule.preloadImage({ source: 42 as unknown as string }),
    ).toBeUndefined();
    expect(imagePreloadCacheModule.getPreloadedImage()).toBeUndefined();
    expect(
      imagePreloadCacheModule.getPreloadedImage({ source: "" }),
    ).toBeUndefined();

    const full = imagePreloadCacheModule.preloadImage({
      decode: true,
      priority: "high",
      source: "/full-1.jpg",
    });

    expect(full).toBeInstanceOf(FakeImage);
    expect(FakeImage.created[0]).toMatchObject({
      decoding: "async",
      fetchPriority: "high",
      src: "/full-1.jpg",
    });
    expect(
      imagePreloadCacheModule.preloadImage({ source: "/full-1.jpg" }),
    ).toBe(full);

    imagePreloadCacheModule.preloadImage({
      decode: true,
      source: "/full-1.jpg",
    });
    await Promise.resolve();

    expect((full as unknown as FakeImage).decodeCalls).toBe(2);

    const badDecode = imagePreloadCacheModule.preloadImage({
      source: "/bad-decode.jpg",
    });
    Reflect.set(badDecode as unknown as object, "decode", (): void => {
      throw new Error("decode failed");
    });
    imagePreloadCacheModule.preloadImage({
      decode: true,
      source: "/bad-decode.jpg",
    });
    await Promise.resolve();

    const thumb = imagePreloadCacheModule.preloadImage({
      cache: "thumbnail",
      source: "/thumb-1.jpg",
    });

    expect(
      imagePreloadCacheModule.getPreloadedImage({
        cache: "thumbnail",
        source: "/thumb-1.jpg",
      }),
    ).toBe(thumb);
    expect(
      imagePreloadCacheModule.getPreloadedImage({ source: "/thumb-1.jpg" }),
    ).toBeUndefined();

    const failed = imagePreloadCacheModule.preloadImage({
      source: "/fail.jpg",
    }) as unknown as FakeImage;
    failed.dispatchEvent(new Event("error"));

    expect(
      imagePreloadCacheModule.getPreloadedImage({ source: "/fail.jpg" }),
    ).toBeUndefined();

    const retried = imagePreloadCacheModule.preloadImage({
      source: "/fail.jpg",
    });

    expect(retried).not.toBe(failed);

    const otherFailed = imagePreloadCacheModule.preloadImage({
      source: "/fail-other.jpg",
    }) as unknown as FakeImage;
    failed.dispatchEvent(new Event("error"));
    otherFailed.dispatchEvent(new Event("error"));

    imagePreloadCacheModule.preloadImages(
      [
        "/evict-1.jpg",
        "/evict-2.jpg",
        "/evict-3.jpg",
        "/evict-4.jpg",
        "/evict-5.jpg",
        undefined,
      ],
      { cache: "full" },
    );

    expect(
      imagePreloadCacheModule.getPreloadedImage({ source: "/evict-1.jpg" }),
    ).toBeUndefined();
    expect(
      imagePreloadCacheModule.getPreloadedImage({ source: "/evict-5.jpg" }),
    ).toBeDefined();

    imagePreloadCacheModule.preloadImages(undefined);

    const sequence = [{ src: "/a.jpg" }, { src: "/b.jpg" }, { src: "/a.jpg" }];

    expect(
      imagePreloadModule.neighbouringImageSources(sequence, 0),
    ).toStrictEqual(["/b.jpg"]);
    expect(
      imagePreloadModule.neighbouringImageSources([{ src: "/a.jpg" }], 0),
    ).toStrictEqual([]);
    expect(
      imagePreloadModule.neighbouringImageSources(sequence, -1),
    ).toStrictEqual([]);
    expect(
      imagePreloadModule.neighbouringImageSources(undefined, 0),
    ).toStrictEqual([]);
    expect(imagePreloadModule.getPreloadedImage).toBeTypeOf("function");
  });

  test("useImagePreload schedules sources, ignores empty lists, and cancels cleanup", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const idleCallbacks: (() => void)[] = [],
      cancels: number[] = [];
    vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    vi.stubGlobal("cancelIdleCallback", (handle: number) => {
      cancels.push(handle);
    });
    class FakeImage extends EventTarget {
      public decoding = "";
      public fetchPriority = "";
      public src = "";
    }
    vi.stubGlobal("Image", FakeImage);
    const rendered = renderHook(() => {
      const [innerSources, setInnerSources] = createSignal<
        readonly unknown[] | undefined
      >(["/delayed.jpg", "", 3]);
      imagePreloadModule.useImagePreload(innerSources, {
        delay: 10,
        priority: "auto",
      });
      return { setInnerSources };
    });
    vi.advanceTimersByTime(10);

    expect(idleCallbacks.length).toBeGreaterThanOrEqual(1);

    idleCallbacks.shift()?.();
    flushStagedWrites();
    rendered.result.setInnerSources(["/next.jpg"]);
    flushStagedWrites();
    vi.advanceTimersByTime(10);
    idleCallbacks.shift()?.();
    rendered.result.setInnerSources([]);
    flushStagedWrites();
    rendered.cleanup();

    vi.useRealTimers();
  });

  test("uses timeout-based idle preload fallback when idle callbacks are unavailable", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    class FakeImage extends EventTarget {
      public decoding = "";
      public fetchPriority = "";
      public src = "";
    }
    vi.stubGlobal("Image", FakeImage);
    const rendered = renderHook(() => {
      imagePreloadModule.useImagePreload(() => ["/fallback.jpg"]);
      return {};
    });

    expect(vi.getTimerCount()).toBeGreaterThan(0);

    vi.advanceTimersByTime(0);
    flushStagedWrites();
    rendered.cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe("image pan zoom geometry, layout, and resize helpers", () => {
  test("clamps offsets and computes fit geometry", () => {
    expect.hasAssertions();

    const clamp = imagePanZoomGeometryModule.createClampOffset({
      naturalSize: { height: 100, width: 200 },
      viewportSize: { height: 100, width: 100 },
      zoomScale: 0.5,
    });

    expect(clamp.clampOffset({ x: 20, y: 20 })).toStrictEqual({
      x: 0,
      y: 25,
    });
    expect(clamp.clampOffset({ x: 100, y: 100 }, 1)).toStrictEqual({
      x: 0,
      y: 0,
    });
    expect(clamp.clampOffset({ x: -200, y: -100 }, 1)).toStrictEqual({
      x: -100,
      y: 0,
    });
    expect(clamp.effectiveOffsetFor({ x: 1, y: 2 }, 0)).toStrictEqual({
      x: 1,
      y: 2,
    });
    expect(clamp.effectiveOffsetFor({ x: 1, y: 2 }, 1)).toStrictEqual({
      x: 0,
      y: 0,
    });
    expect(
      clamp.clampOffset({ x: 0, y: 0 }, 1, { height: 200, width: 200 }),
    ).toStrictEqual({ x: 0, y: 50 });
  });

  test("computes layout classes, styles, zoom states, and actual size", () => {
    expect.hasAssertions();

    const layout = imagePanZoomLayoutModule;

    expect(
      layout.sameSize({ height: 1, width: 2 }, { height: 1, width: 2 }),
    ).toBe(true);
    expect(
      layout.sameSize({ height: 1, width: 2 }, { height: 2, width: 2 }),
    ).toBe(false);
    expect(
      layout.getFitScale({ height: 10, width: 0 }, { height: 10, width: 20 }),
    ).toBe(0);
    expect(
      layout.getFitScale({ height: 10, width: 10 }, { height: 10, width: 0 }),
    ).toBe(0);
    expect(
      layout.getFitScale({ height: 10, width: 10 }, { height: 10, width: 20 }),
    ).toBe(2);
    expect(layout.getShownScale(true, 2, 1)).toBe(2);
    expect(layout.getShownScale(false, 2, 1)).toBe(1);
    expect(layout.getScaledSize({ height: 10, width: 20 }, 2)).toStrictEqual({
      height: 20,
      width: 40,
    });
    expect(layout.getOverflow(40, 20)).toBe(20);
    expect(layout.getOverflow(10, 20)).toBe(0);
    expect(layout.isPannable(false, 1, 1)).toBe(false);
    expect(layout.isPannable(true, 1, 0)).toBe(true);
    expect(layout.isPannable(true, 0, 0)).toBe(false);
    expect(layout.getMaxZoomScale(0.5)).toBe(2);
    expect(
      layout.canZoomInFrom({
        fitScale: 1,
        fullLoaded: true,
        hasImage: true,
        maxZoomScale: 2,
        zoomScale: 0,
        zoomed: false,
      }),
    ).toBe(true);
    expect(
      layout.canZoomInFrom({
        fitScale: 0,
        fullLoaded: true,
        hasImage: true,
        maxZoomScale: 2,
        zoomScale: 0,
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.canZoomInFrom({
        fitScale: 1,
        fullLoaded: false,
        hasImage: true,
        maxZoomScale: 2,
        zoomScale: 0,
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.canZoomInFrom({
        fitScale: 1,
        fullLoaded: true,
        hasImage: false,
        maxZoomScale: 2,
        zoomScale: 0,
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.canZoomInFrom({
        fitScale: 1,
        fullLoaded: true,
        hasImage: true,
        maxZoomScale: 2,
        zoomScale: 1,
        zoomed: true,
      }),
    ).toBe(true);
    expect(
      layout.canZoomInFrom({
        fitScale: 1,
        fullLoaded: true,
        hasImage: true,
        maxZoomScale: 2,
        zoomScale: 2,
        zoomed: true,
      }),
    ).toBe(false);

    expect(
      layout.shouldShowThumb({
        fullLoaded: false,
        hasImage: true,
        src: "/full.jpg",
        thumb: "/thumb.jpg",
        zoomed: false,
      }),
    ).toBe(true);
    expect(
      layout.shouldShowThumb({
        fullLoaded: true,
        hasImage: true,
        src: "/full.jpg",
        thumb: "/thumb.jpg",
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.shouldShowThumb({
        fullLoaded: false,
        hasImage: true,
        src: "/same.jpg",
        thumb: "/same.jpg",
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.shouldShowThumb({
        fullLoaded: false,
        hasImage: true,
        src: "/full.jpg",
        thumb: undefined,
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.shouldShowThumb({
        fullLoaded: false,
        hasImage: false,
        src: "/full.jpg",
        thumb: "/thumb.jpg",
        zoomed: false,
      }),
    ).toBe(false);
    expect(
      layout.shouldShowThumb({
        fullLoaded: false,
        hasImage: true,
        src: "/full.jpg",
        thumb: "/thumb.jpg",
        zoomed: true,
      }),
    ).toBe(false);

    expect(layout.getZoomPercent(false, true, 1)).toBe(0);
    expect(layout.getZoomPercent(true, false, 1)).toBe(0);
    expect(layout.getZoomPercent(true, true, 0)).toBe(0);
    expect(layout.getZoomPercent(true, true, 1.25)).toBe(125);

    expect(
      layout.getImageWrapClassName({
        isDragging: true,
        pannable: true,
        showThumb: true,
        zoomed: true,
      }),
    ).toBe(
      "image-popover-image-wrap image-popover-image-wrap--warming image-popover-image-wrap--zoomed image-popover-image-wrap--pannable image-popover-image-wrap--dragging",
    );
    expect(
      layout.getImageWrapClassName({
        isDragging: false,
        pannable: false,
        showThumb: false,
        zoomed: false,
      }),
    ).toBe("image-popover-image-wrap");
    expect(
      layout.getImageWrapStyle(false, true, { height: 10, width: 20 }),
    ).toBeUndefined();
    expect(
      layout.getImageWrapStyle(true, true, { height: 0, width: 20 }),
    ).toBeUndefined();
    expect(
      layout.getImageWrapStyle(true, false, { height: 10, width: 20 }),
    ).toStrictEqual({
      "--image-popover-fit-height": "10px",
      "--image-popover-fit-width": "20px",
    });
    expect(
      layout.getImageWrapStyle(true, true, { height: 10, width: 20 }),
    ).toStrictEqual({
      "--image-popover-fit-height": "10px",
      "--image-popover-fit-width": "20px",
      height: "10px",
    });
    expect(
      layout.getImageStyle(false, { height: 10, width: 20 }, { x: 1, y: 2 }),
    ).toBeUndefined();
    expect(
      layout.getImageStyle(true, { height: 0, width: 20 }, { x: 1, y: 2 }),
    ).toBeUndefined();
    expect(
      layout.getImageStyle(true, { height: 10, width: 20 }, { x: 1, y: 2 }),
    ).toMatchObject({
      height: "10px",
      transform: "translate(1px, 2px)",
      width: "20px",
    });

    expect(
      layout.getActualSizeState({
        fitScale: 1,
        fullLoaded: true,
        hasImage: false,
        scale: 0,
        zoomed: false,
      }),
    ).toStrictEqual({
      inert: true,
      pressed: false,
      title: "Image unavailable",
    });
    expect(
      layout.getActualSizeState({
        fitScale: 1,
        fullLoaded: false,
        hasImage: true,
        scale: 0,
        zoomed: false,
      }).title,
    ).toBe("The image is still loading");
    expect(
      layout.getActualSizeState({
        fitScale: 0,
        fullLoaded: true,
        hasImage: true,
        scale: 0,
        zoomed: false,
      }).title,
    ).toBe("The image's size is not known yet");
    expect(
      layout.getActualSizeState({
        fitScale: 1,
        fullLoaded: true,
        hasImage: true,
        scale: 0,
        zoomed: false,
      }),
    ).toStrictEqual({
      inert: true,
      pressed: false,
      title: "The image already shows one image pixel per screen pixel",
    });
    expect(
      layout.getActualSizeState({
        fitScale: 0.5,
        fullLoaded: true,
        hasImage: true,
        scale: 1,
        zoomed: true,
      }),
    ).toStrictEqual({
      inert: false,
      pressed: true,
      title: "The image already shows one image pixel per screen pixel",
    });
    expect(
      layout.getActualSizeState({
        fitScale: 0.5,
        fullLoaded: true,
        hasImage: true,
        scale: 0,
        zoomed: false,
      }).title,
    ).toBe("Show the image at one image pixel per screen pixel");
    expect(layout.POPOVER_ZOOM_LEVELS).toContain(4);
    expect(layout.ZOOM_EPSILON).toBe(0.001);
  });

  test("handles box measurement, resize observation, source markers, and zoom ladders", () => {
    expect.hasAssertions();

    const helpers = imagePanZoomHelpersModule;

    expect(helpers.noopCleanup()).toBeUndefined();
    expect(
      helpers.faceFitScaleFor(
        { height: 1, width: 0 },
        { height: 1, width: 10 },
      ),
    ).toBe(0);
    expect(
      helpers.faceFitScaleFor(
        { height: 1, width: 10 },
        { height: 1, width: 20 },
      ),
    ).toBe(2);

    const marker = { current: undefined as string | undefined };

    expect(helpers.doesMarkSourceMeasured(marker, "a")).toBe(true);
    expect(helpers.doesMarkSourceMeasured(marker, "a")).toBe(false);
    expect(helpers.doesMarkSourceMeasured(marker, "b")).toBe(true);
    expect(helpers.lowerZoomScale([1, 1.25, 1.5, 2], 1.3)).toBe(1.25);
    expect(helpers.lowerZoomScale([1, 1.25], 0.5)).toBe(0);

    const image = document.createElement("img"),
      rect = { height: 10, width: 20 } as DOMRect;
    let isStyled = false;
    image.getBoundingClientRect = (): DOMRect => rect;
    expect(helpers.measureBoxRect(image, false)).toBe(rect);
    image.setAttribute("style", "width: 20px");
    image.getBoundingClientRect = (): DOMRect => {
      isStyled = image.hasAttribute("style");
      return rect;
    };
    helpers.measureBoxRect(image, true);
    expect(isStyled).toBe(false);
    expect(image.getAttribute("style")).toBe("width: 20px");

    const observeSpy = vi.fn(),
      disconnectSpy = vi.fn();
    class FakeResizeObserver {
      public callback: () => void;
      public observe = observeSpy;

      public disconnect = disconnectSpy;

      public constructor(callback: () => void) {
        this.callback = callback;
      }
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const imageWrap = document.createElement("div"),
      overlay = document.createElement("div"),
      measurePlate = vi.fn(),
      cleanup = helpers.observePlateResize({
        imageWrap,
        measurePlate,
        overlayRef: { current: overlay },
      });

    expect(observeSpy).toHaveBeenCalledTimes(2);

    cleanup();

    expect(disconnectSpy).toHaveBeenCalled();

    const cleanupNoOverlay = helpers.observePlateResize({
      imageWrap,
      measurePlate,
      overlayRef: { current: null },
    });

    expect(observeSpy).toHaveBeenCalledTimes(3);

    cleanupNoOverlay();
    vi.stubGlobal("ResizeObserver", undefined);

    expect(
      helpers.observePlateResize({
        imageWrap,
        measurePlate,
        overlayRef: { current: null },
      }),
    ).toBe(helpers.noopCleanup);
  });
});

describe("slideshow foundation", () => {
  test("tracks failed plate sources once and reports paced room walking", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.setSystemTime(0);
    const state: {
        foundation?: ReturnType<typeof useSlideshowFoundation>;
        paced?: ReturnType<typeof useSlideshowPacedMoves>;
      } = {},
      Harness = function Harness(): JSX.Element {
        state.foundation = useSlideshowFoundation(undefined);
        state.paced = useSlideshowPacedMoves();
        return <div />;
      },
      rendered = render(() => (
        <ToastProvider>
          <Harness />
        </ToastProvider>
      ));
    flushStagedWrites();
    const { foundation } = state,
      { paced } = state;
    if (!foundation || !paced) {
      throw new Error("slideshow foundation did not initialize");
    }

    expect(foundation.failedPlateSources.size).toBe(0);

    foundation.markPlateFailed("/failure.jpg");
    flushStagedWrites();

    expect([...foundation.failedPlateSources]).toStrictEqual(["/failure.jpg"]);

    foundation.markPlateFailed("/failure.jpg");
    flushStagedWrites();

    expect([...foundation.failedPlateSources]).toStrictEqual(["/failure.jpg"]);
    expect(paced.walking).toBe(false);

    let moves = 0;
    paced.requestRoomMove(() => {
      moves += 1;
    });
    flushStagedWrites();

    expect(moves).toBe(1);
    expect(paced.walking).toBe(true);

    vi.advanceTimersByTime(1000);
    flushStagedWrites();

    expect(paced.walking).toBe(false);

    paced.cancelRoomMove();
    rendered.unmount();
    vi.useRealTimers();
  });
});
