/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/no-unused-expressions, eslint/no-unused-vars, eslint/one-var, eslint/sort-imports, eslint/sort-keys, import/no-named-as-default, typescript/no-non-null-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/no-null, unicorn/no-useless-undefined, unicorn/prefer-global-this, vitest/max-expects, vitest/no-conditional-in-test -- Slideshow panel, preview slot, and slide plate component tests drive topbar, metadata, thumbs, preview actions, and failure states. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import SlidePlate from "../src/components/slide-plate";
import SlideshowPanel, {
  type SlideshowModel,
  SlideshowPreviewSlot,
} from "../src/components/slideshow-parts";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

const { makeCondition, makeImage, makeNote, makeTag } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  flush = function flush(): void {
    flushStagedWrites();
  },
  makeModel = function makeModel(
    overrides: Readonly<{
      readonly previewKind?: string;
      readonly readOnly?: boolean;
      readonly previewItem?: Readonly<Record<string, unknown>> | undefined;
      readonly items?: readonly Readonly<Record<string, unknown>>[];
      readonly previousNote?: ReturnType<typeof makeNote> | undefined;
      readonly nextNote?: ReturnType<typeof makeNote> | null;
      readonly note?: ReturnType<typeof makeNote>;
      readonly filtered?: boolean;
    }> = {},
  ): {
    readonly model: SlideshowModel;
    readonly spies: {
      readonly handleCopy: ReturnType<typeof vi.fn>;
      readonly preload: ReturnType<typeof vi.fn>;
      readonly moveSlideshow: ReturnType<typeof vi.fn>;
      readonly leavePreview: ReturnType<typeof vi.fn>;
      readonly markPlateFailed: ReturnType<typeof vi.fn>;
      readonly cancelRoomMove: ReturnType<typeof vi.fn>;
      readonly cancelPreviewMove: ReturnType<typeof vi.fn>;
      readonly requestPreviewMove: ReturnType<typeof vi.fn>;
      readonly onChangeIndex: ReturnType<typeof vi.fn>;
      readonly onClose: ReturnType<typeof vi.fn>;
      readonly onAdd: ReturnType<typeof vi.fn>;
      readonly onEdit: ReturnType<typeof vi.fn>;
      readonly onJump: ReturnType<typeof vi.fn>;
      readonly onOpenPreview: ReturnType<typeof vi.fn>;
      readonly onClosePreview: ReturnType<typeof vi.fn>;
      readonly onJumpPreview: ReturnType<typeof vi.fn>;
      readonly onMovePreview: ReturnType<typeof vi.fn>;
      readonly onPreviewStart: ReturnType<typeof vi.fn>;
      readonly onPreviewEnd: ReturnType<typeof vi.fn>;
      readonly onCopy: ReturnType<typeof vi.fn>;
    };
  } {
    const note =
        overrides.note ??
        makeNote({
          catalog_number: "C1",
          denomination: "One Leu",
          grade: "VF 20",
          grading_company: "PMG",
          id: 1,
          issue_date: "1920",
          notes: "Detailed note text",
          serial: "S1",
          tags: [makeTag({ id: 1, name: "silver" })],
          watermark: "WM",
        }),
      nextNote =
        overrides.nextNote === undefined
          ? makeNote({ denomination: "Two Lei", id: 2 })
          : (overrides.nextNote ?? undefined),
      { previousNote } = overrides,
      items = overrides.items ?? [
        {
          alt: "One Leu, Front",
          kind: "front",
          label: "Front",
          slide: "/full.jpg",
          src: "/full.jpg",
          thumb: "/thumb.jpg",
        },
        {
          alt: "One Leu, Back",
          kind: "back",
          label: "Back",
          slide: undefined,
          src: undefined,
          thumb: "",
        },
      ],
      spies = {
        cancelPreviewMove: vi.fn(),
        cancelRoomMove: vi.fn(),
        handleCopy: vi.fn(async () => {
          /* empty */
        }),
        leavePreview: vi.fn(),
        markPlateFailed: vi.fn(),
        moveSlideshow: vi.fn(),
        onAdd: vi.fn(),
        onChangeIndex: vi.fn(),
        onClose: vi.fn(),
        onClosePreview: vi.fn(),
        onCopy: vi.fn(),
        onEdit: vi.fn(),
        onJump: vi.fn(),
        onJumpPreview: vi.fn(),
        onMovePreview: vi.fn(),
        onOpenPreview: vi.fn(),
        onPreviewEnd: vi.fn(() => true),
        onPreviewStart: vi.fn(() => false),
        preload: vi.fn(),
        requestPreviewMove: vi.fn((move: () => void): void => {
          move();
        }),
      },
      previewItem =
        overrides.previewItem === undefined
          ? undefined
          : (overrides.previewItem as never),
      properties = {
        collectionName: "Default",
        collectionNames: { 1: "Source" },
        currentIndex: 0,
        filterConditions: [
          makeCondition({ field: "grade", id: "f1", value: "VF" }),
          makeCondition({
            field: "denomination",
            id: "f2",
            negated: true,
            value: "true",
          }),
        ],
        notes: [note, nextNote],
        onAdd: spies.onAdd,
        onChangeIndex: spies.onChangeIndex,
        onClose: spies.onClose,
        onClosePreview: spies.onClosePreview,
        onCopy: spies.onCopy,
        onEdit: spies.onEdit,
        onJump: spies.onJump,
        onJumpPreview: spies.onJumpPreview,
        onMovePreview: spies.onMovePreview,
        onOpenPreview: spies.onOpenPreview,
        onPreviewEnd: spies.onPreviewEnd,
        onPreviewStart: spies.onPreviewStart,
        perNoteCollection: true,
        previewKind: overrides.previewKind,
        readOnly: overrides.readOnly ?? false,
      },
      model = {
        actions: {
          handleCopyNoteDetails: spies.handleCopy,
          leavePreview: spies.leavePreview,
          moveSlideshow: spies.moveSlideshow,
          preloadPreviewItem: spies.preload,
        },
        display: {
          announcement: "note 1 of 2, One Leu",
          progressPercent: 50,
          title: "One Leu",
          walkingCopy: "Collection · walking 2 notes",
        },
        foundation: {
          failedPlateSources: new Set<string>(),
          markPlateFailed: spies.markPlateFailed,
          previewTriggerRef: { current: undefined },
        },
        navigation: {
          nextNote,
          note,
          noteCollectionName: "Source",
          previousNote,
        },
        paced: {
          cancelPreviewMove: spies.cancelPreviewMove,
          cancelRoomMove: spies.cancelRoomMove,
          requestPreviewMove: spies.requestPreviewMove,
          walking: false,
        },
        previewData: {
          displayState: {
            previewSequenceIndex: 0,
            resolvedAriaModal: undefined,
          },
          index: 0,
          item: previewItem,
          items: items as never,
          sequence: [],
          total: items.length,
        },
        properties,
      } as unknown as SlideshowModel;
    return { model, spies };
  };

describe("slideshow panel", () => {
  test("renders metadata, filters, thumbs, topbar actions, turns, and jump editing", () => {
    expect.hasAssertions();

    const { model, spies } = makeModel(),
      { unmount } = render(() => <SlideshowPanel model={model} />);
    flush();

    expect(screen.getByText("PMG")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "One Leu" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Detailed note text")).toBeInTheDocument();
    expect(screen.getByText("silver")).toBeInTheDocument();
    expect(screen.getByText("1920")).toBeInTheDocument();
    expect(screen.getByText("WM")).toBeInTheDocument();
    expect(document.querySelector(".slide-grade")).toHaveTextContent("VF 20");
    expect(screen.getByText("Source")).toBeInTheDocument();

    const negated = screen.getByTitle("Filter Denomination not true");

    expect(negated).toHaveClass("table-filter-chip--negated");
    expect(screen.getByTitle("Filter Grade VF")).toBeInTheDocument();
    expect(document.querySelector(".slideshow-progress-fill")).toHaveStyle({
      width: "50%",
    });

    const front = screen.getByRole("button", { name: "Enlarge front image" });
    fireEvent.click(front);

    expect(spies.cancelRoomMove).toHaveBeenCalled();
    expect(model.foundation.previewTriggerRef.current).toBe(front);
    expect(spies.onOpenPreview).toHaveBeenCalledWith(1, "front");

    fireEvent.focus(front);
    fireEvent.mouseEnter(front);

    expect(spies.preload).toHaveBeenCalledWith(model.previewData.items[0]);

    fireEvent.error(within(front).getByRole("img", { hidden: true }));

    expect(spies.markPlateFailed).toHaveBeenCalledWith("/thumb.jpg");

    const back = screen.getByRole("button", { name: "Enlarge back image" });

    expect(within(back).getByText("No scraped image yet")).toBeInTheDocument();

    fireEvent.click(back);

    expect(spies.onOpenPreview).toHaveBeenLastCalledWith(1, "back");

    fireEvent.click(screen.getByRole("button", { name: "Copy fields" }));

    expect(spies.handleCopy).toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Add before this note" }),
    );

    expect(spies.onAdd).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));

    expect(spies.onEdit).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: "Close slideshow" }));

    expect(spies.onClose).toHaveBeenCalled();

    const previous = screen.getByRole("button", {
      name: "Previous note: Start of set",
    });

    expect(previous).toBeDisabled();

    fireEvent.click(previous);

    expect(spies.moveSlideshow).not.toHaveBeenCalled();

    const nextTurn = screen.getByRole("button", { name: "Next note: Two Lei" });
    fireEvent.click(nextTurn);

    expect(spies.moveSlideshow).toHaveBeenCalledWith(1);

    const counter = screen.getByRole("textbox", { name: "Note position" });
    fireEvent.click(counter);
    flush();
    const input = screen.getByRole("textbox", { name: "Note position" });
    fireEvent.input(input, { target: { value: "2" } });
    flush();
    fireEvent.keyDown(input, { key: "Enter" });
    flush();

    expect(spies.onJump).toHaveBeenCalledWith(2);

    unmount();
  });

  test("keeps a slide plate mounted and keys its full image state by note", () => {
    expect.hasAssertions();

    const first = makeModel(),
      second = makeModel({
        items: [
          {
            alt: "Two Lei, Front",
            kind: "front",
            label: "Front",
            slide: "/full.jpg",
            src: "/full.jpg",
            thumb: "/thumb-2.jpg",
          },
        ],
        note: makeNote({ denomination: "Two Lei", id: 2 }),
      }),
      [model, setModel] = createSignal(first.model),
      { unmount } = render(() => <SlideshowPanel model={model()} />);
    flush();

    const frontBefore = screen.getByRole("button", {
      name: "Enlarge front image",
    });
    const thumbBefore =
      frontBefore.querySelector<HTMLImageElement>(".slide-plate-thumb");
    const fullBefore =
      frontBefore.querySelector<HTMLImageElement>(".slide-plate-full");

    if (fullBefore) {
      fireEvent.load(fullBefore);
    }
    flush();

    expect(fullBefore).toHaveClass("slide-plate-full--loaded");
    expect(frontBefore.querySelector(".image-loading-spinner")).toBeNull();

    setModel(second.model);
    flush();

    const frontAfter = screen.getByRole("button", {
      name: "Enlarge front image",
    });
    const thumbAfter =
      frontAfter.querySelector<HTMLImageElement>(".slide-plate-thumb");
    const fullAfter =
      frontAfter.querySelector<HTMLImageElement>(".slide-plate-full");

    expect(frontAfter).toBe(frontBefore);
    expect(thumbAfter).toBe(thumbBefore);
    expect(thumbAfter?.getAttribute("src")).toBe("/thumb-2.jpg");
    expect(fullAfter).not.toBe(fullBefore);
    expect(fullAfter?.getAttribute("src")).toBe("/full.jpg");
    expect(
      frontAfter.querySelector(".image-loading-spinner"),
    ).toBeInTheDocument();

    unmount();
  });

  test("marks failed thumbnails unavailable and keeps them from opening", () => {
    expect.hasAssertions();

    const { model, spies } = makeModel(),
      [failedSources, setFailedSources] = createSignal<ReadonlySet<string>>(
        new Set(),
      ),
      reactiveModel = {
        ...model,
        foundation: {
          ...model.foundation,
          get failedPlateSources(): ReadonlySet<string> {
            return failedSources();
          },
        },
      } as unknown as SlideshowModel,
      { unmount } = render(() => <SlideshowPanel model={reactiveModel} />);
    flush();

    const front = screen.getByRole("button", {
      name: "Enlarge front image",
    });

    expect(front).toBeEnabled();
    expect(front).toHaveAttribute("title", "Click to enlarge");

    setFailedSources(new Set(["/thumb.jpg"]));
    flush();

    const failed = screen.getByRole("button", {
      name: "Front image unavailable: thumb.jpg",
    });

    expect(failed).toBeDisabled();
    expect(failed).toHaveAttribute("title", "Image unavailable");
    expect(within(failed).getByText("Image unavailable")).toBeInTheDocument();
    expect(within(failed).getByText("thumb.jpg")).toBeInTheDocument();

    fireEvent.click(failed);

    expect(spies.onOpenPreview).not.toHaveBeenCalled();

    unmount();
  });

  test("handles edge turns, read-only mode, preview inert, and previous navigation", () => {
    expect.hasAssertions();

    const { model, spies } = makeModel({
        items: [],
        nextNote: null,
        note: makeNote({ id: 1, denomination: "One Leu" }),
        previewItem: {
          alt: "",
          kind: "front",
          label: "Front",
          slide: undefined,
          src: undefined,
          thumb: undefined,
        },
        previousNote: makeNote({ id: 0, denomination: "Previous note" }),
        readOnly: true,
      }),
      previewModel = makeModel({
        items: [],
        note: makeNote({ denomination: "One Leu", id: 1 }),
        previewItem: {
          alt: "",
          kind: "front",
          label: "Front",
          slide: undefined,
          src: undefined,
          thumb: undefined,
        },
        readOnly: true,
      }).model,
      { unmount } = render(() => <SlideshowPanel model={previewModel} />);
    flush();

    expect(document.querySelector(".slideshow-panel")).toHaveAttribute("inert");
    expect(
      screen.queryByRole("button", { name: "Add before this note" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();
    expect(screen.getByText("This note has no images.")).toBeInTheDocument();

    unmount();

    const { model: edgeModel, spies: edgeSpies } = makeModel({
        nextNote: null,
        previousNote: makeNote({ denomination: "Previous note", id: 9 }),
      }),
      edge = render(() => <SlideshowPanel model={edgeModel} />);
    flush();

    expect(
      screen.getByRole("button", { name: "Next note: End of set" }),
    ).toBeDisabled();

    fireEvent.click(
      screen.getByRole("button", { name: "Previous note: Previous note" }),
    );

    expect(edgeSpies.moveSlideshow).toHaveBeenCalledWith(-1);

    edge.unmount();
    model;
    spies;
  });
});

describe("slideshow preview slot", () => {
  test("wires popover actions, side paging, jumps, preview ends, and edit flow", () => {
    expect.hasAssertions();

    const first = makeModel({
      items: [
        {
          alt: "One Leu, Front",
          kind: "front",
          label: "Front",
          slide: "/full.jpg",
          src: "/full.jpg",
          thumb: "/thumb.jpg",
        },
        {
          alt: "One Leu, Back",
          kind: "back",
          label: "Back",
          slide: "/back.jpg",
          src: "/back.jpg",
          thumb: "/back-thumb.jpg",
        },
      ],
      previewItem: {
        alt: "One Leu, Front",
        kind: "front",
        label: "Front",
        slide: "/full.jpg",
        src: "/full.jpg",
        thumb: "/thumb.jpg",
      },
      previewKind: "front",
    });
    class CompleteImage extends EventTarget {
      public complete = true;
      public decoding = "";
      public fetchPriority = "";
      public naturalWidth = 10;
      public src = "";
      public decode = vi.fn(async () => {
        /* empty */
      });
    }
    const originalImage = Image;
    vi.stubGlobal("Image", CompleteImage);
    const firstRender = render(() => {
      return <SlideshowPreviewSlot model={first.model} />;
    });
    flush();
    const dialog = screen.getByRole("dialog", { name: /One Leu/ });

    expect(within(dialog).getByText("Source")).toBeInTheDocument();

    const sideGroup = within(dialog).getByRole("group", { name: "Image side" });
    fireEvent.click(within(sideGroup).getByRole("button", { name: "Back" }));

    expect(first.model.paced.requestPreviewMove).toHaveBeenCalled();
    expect(first.spies.onMovePreview).toHaveBeenCalledWith(1);

    fireEvent.click(within(sideGroup).getByRole("button", { name: "Front" }));

    expect(first.spies.onMovePreview).toHaveBeenCalledTimes(1);

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Show next image" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Show previous image" }),
    );

    expect(first.spies.onMovePreview).toHaveBeenCalledWith(1);
    expect(first.spies.onMovePreview).toHaveBeenCalledWith(-1);

    const counter = within(dialog).getByRole("spinbutton", {
      name: "Image position",
    });
    fireEvent.click(counter);
    flush();
    const input = within(dialog).getByRole("textbox", {
      name: "Image position",
    });
    fireEvent.input(input, { target: { value: "2" } });
    flush();
    fireEvent.keyDown(input, { key: "Enter" });
    flush();

    expect(first.spies.cancelPreviewMove).toHaveBeenCalled();
    expect(first.spies.onJumpPreview).toHaveBeenCalledWith(2);

    fireEvent.keyDown(window, { key: "Home" });

    expect(first.spies.onPreviewStart).toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "End" });

    expect(first.spies.onPreviewEnd).toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Close preview" }),
    );

    expect(first.spies.leavePreview).toHaveBeenCalled();

    firstRender.unmount();

    const second = makeModel({
        items: [
          {
            alt: "One Leu, Front",
            kind: "front",
            label: "Front",
            slide: "/full.jpg",
            src: "/full.jpg",
            thumb: "/thumb.jpg",
          },
          {
            alt: "One Leu, Back",
            kind: "back",
            label: "Back",
            slide: "/back.jpg",
            src: "/back.jpg",
            thumb: "/back-thumb.jpg",
          },
        ],
        previewItem: {
          alt: "",
          kind: "back",
          label: "Back",
          slide: undefined,
          src: undefined,
          thumb: undefined,
        },
        previewKind: "back",
      }),
      secondRender = render(() => {
        return <SlideshowPreviewSlot model={second.model} />;
      });
    flush();
    const secondDialog = screen.getByRole("dialog", { name: /One Leu/ });

    expect(
      within(secondDialog).getByText(
        "No scraped back image exists for this note yet.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(
      within(secondDialog).getByRole("button", { name: "Edit note" }),
    );

    expect(second.spies.leavePreview).toHaveBeenCalled();
    expect(second.spies.onEdit).toHaveBeenCalledWith(1);

    fireEvent.click(
      within(secondDialog).getByRole("button", { name: "Front" }),
    );

    expect(second.spies.onMovePreview).toHaveBeenCalledWith(-1);

    secondRender.unmount();

    const readOnly = makeModel({
        previewItem: {
          alt: "",
          kind: "back",
          label: "Back",
          slide: undefined,
          src: undefined,
          thumb: undefined,
        },
        previewKind: "back",
        readOnly: true,
      }),
      readOnlyRender = render(() => {
        return <SlideshowPreviewSlot model={readOnly.model} />;
      });
    flush();

    expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();

    readOnlyRender.unmount();

    const noItem = makeModel({ previewItem: undefined }),
      noItemRender = render(() => {
        return <SlideshowPreviewSlot model={noItem.model} />;
      });
    flush();

    expect(screen.queryByRole("dialog")).toBeNull();

    noItemRender.unmount();
    vi.stubGlobal("Image", originalImage);
  });
});

describe("slide plate", () => {
  test("renders unavailable, deferred full image loading, loaded, failed, and error states", () => {
    expect.hasAssertions();

    const unavailable = render(() => {
      return (
        <SlidePlate
          alt="Front"
          failed
          fileName="front.jpg"
          noteId={1}
          onError={() => undefined}
          src="/full.jpg"
          thumb="/thumb.jpg"
        />
      );
    });
    flush();

    expect(screen.getByText("Image unavailable")).toBeInTheDocument();
    expect(screen.getByText("front.jpg")).toBeInTheDocument();

    unavailable.unmount();

    const onError = vi.fn(),
      [holdFull, setHoldFull] = createSignal(true),
      [source, setSource] = createSignal<string | undefined>("/full.jpg"),
      [thumb, setThumb] = createSignal<string | undefined>("/thumb.jpg");
    const Harness = function Harness(): JSX.Element {
        return (
          <SlidePlate
            alt="Front"
            fileName="front.jpg"
            holdFull={holdFull()}
            noteId={1}
            onError={onError}
            src={source()}
            thumb={thumb()}
          />
        );
      },
      { unmount } = render(() => <Harness />);
    flush();
    const thumbImage =
      document.querySelector<HTMLImageElement>(".slide-plate-thumb");

    expect(thumbImage?.getAttribute("src")).toBe("/thumb.jpg");
    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelector(".slide-plate--unavailable")).toBeNull();

    if (thumbImage) {
      fireEvent.error(thumbImage);
    }

    expect(onError).toHaveBeenCalledTimes(1);

    fireEvent.load(thumbImage!);

    expect(onError).toHaveBeenCalledTimes(1);

    setHoldFull(false);
    flush();
    let full = document.querySelector<HTMLImageElement>(".slide-plate-full");

    expect(full?.getAttribute("src")).toBe("/full.jpg");
    expect(full).toHaveClass("slide-plate-full");
    expect(
      document.querySelector(".image-loading-spinner"),
    ).toBeInTheDocument();

    if (full) {
      fireEvent.load(full);
    }
    flush();

    expect(full).toHaveClass("slide-plate-full--loaded");
    expect(document.querySelector(".image-loading-spinner")).toBeNull();

    setSource("/broken.jpg");
    flush();
    full = document.querySelector<HTMLImageElement>(".slide-plate-full");
    if (full) {
      fireEvent.error(full);
    }
    flush();

    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).toBeNull();

    setSource("/same.jpg");
    setThumb("/same.jpg");
    flush();

    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelectorAll("img.slide-plate-thumb")).toHaveLength(1);

    setThumb(undefined);
    setSource(undefined);
    flush();

    expect(
      document.querySelector(".slide-plate-thumb")?.getAttribute("src"),
    ).toBeNull();

    unmount();
  });
});
