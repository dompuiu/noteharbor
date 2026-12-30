/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, vitest/max-expects, eslint/sort-imports, eslint/capitalized-comments, unicorn/no-null, vitest/padding-around-all, vitest/no-conditional-in-test, eslint/sort-keys, unicorn/no-useless-undefined, unicorn-js/consistent-arrow-return-style, typescript/no-confusing-void-expression, typescript/strict-void-return -- Focused component branch tests share fixtures and drivers. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { Errored, createSignal } from "solid-js";
import BulkTagPanel from "../src/components/bulk-tag-panel";
import NoteCounter from "../src/components/note-counter";
import NoteRow from "../src/components/note-row";
import Slideshow from "../src/components/slideshow";
import SlideshowPanel, {
  type SlideshowModel,
} from "../src/components/slideshow-parts";
import TagsCell from "../src/components/tags-cell";
import toastModule from "../src/components/toast";
import fixturesModule from "./support/fixtures";
import tableColumnsModule from "../src/lib/table-columns";
import solidHarness from "./support/solid-harness";

const { ToastProvider } = toastModule,
  { makeNote, makeTag } = fixturesModule,
  { tableColumns } = tableColumnsModule,
  { flushStagedWrites } = solidHarness,
  noop = function noop(): void {
    return;
  },
  makeHandlers = function makeHandlers(): TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers {
    return {
      onActionsRef: noop,
      onApplyTagFilter: noop,
      onCopyNote: noop,
      onDeleteNote: noop,
      onDragEnd: noop,
      onDragStart: noop,
      onEditNote: noop,
      onInsertNoteAfter: noop,
      onMoveNote: noop,
      onOpenNote: noop,
      onReorderNote: noop,
      onRowBlur: noop,
      onRowClick: noop,
      onRowDragLeave: noop,
      onRowDragOver: noop,
      onRowDrop: noop,
      onRowElement: noop,
      onRowElementRelease: noop,
      onRowFocus: noop,
      onRowKeyDown: noop,
      onRowMouseDown: noop,
      onRowMouseUp: noop,
      onThumbElement: noop,
      onThumbElementRelease: noop,
      onThumbEnter: noop,
      onThumbLeave: noop,
      onToggleSelection: noop,
    };
  },
  makeSlideshowModel = function makeSlideshowModel(
    failedSources: Readonly<Set<string>>,
  ): SlideshowModel {
    const note = makeNote({
      catalog_number: "C1",
      denomination: "One Leu",
      id: 1,
      tags: [makeTag({ id: 1, name: "silver" })],
    });
    return {
      actions: {
        handleCopyNoteDetails: async () => {
          /* empty */
        },
        leavePreview: noop,
        moveSlideshow: noop,
        preloadPreviewItem: noop,
      },
      display: {
        announcement: "note 1 of 1, One Leu",
        progressPercent: 100,
        title: "One Leu",
        walkingCopy: "Collection · walking 1 note",
      },
      foundation: {
        failedPlateSources: failedSources,
        markPlateFailed: noop,
        previewOpenRef: { current: false },
        previewTriggerRef: { current: undefined },
        screenRef: { current: null },
        shellToastRef: undefined,
      },
      navigation: {
        nextNote: undefined,
        note,
        noteCollectionName: "Default",
        previousNote: undefined,
      },
      paced: {
        cancelPreviewMove: noop,
        cancelRoomMove: noop,
        requestPreviewMove: (move: () => void): void => move(),
        requestRoomMove: (move: () => void): void => move(),
        walking: false,
      },
      previewData: {
        displayState: { previewSequenceIndex: 0, resolvedAriaModal: undefined },
        index: 0,
        item: undefined,
        items: [
          {
            alt: "One Leu, Front",
            kind: "front",
            label: "Front",
            slide: "/full.jpg",
            src: "/full.jpg",
            thumb: "/",
          },
        ],
        sequence: [],
        total: 1,
      },
      properties: {
        collectionName: "Default",
        currentIndex: 0,
        notes: [note],
        onChangeIndex: noop,
        onClose: noop,
        readOnly: false,
      },
    } as unknown as SlideshowModel;
  };

describe("tags cell branches", () => {
  test("updates hidden popover tags and falls back to tag names for keys", () => {
    expect.hasAssertions();
    const [plan, setPlan] = createSignal<{
      readonly hiddenTags: readonly ReturnType<typeof makeTag>[];
      readonly visibleTags: readonly ReturnType<typeof makeTag>[];
    }>({
      hiddenTags: [makeTag({ id: 0, name: "hidden-one" })],
      visibleTags: [],
    });
    render(() => <TagsCell onApplyFilter={noop} tagPlan={plan()} tags={[]} />);
    flushStagedWrites();
    const trigger = screen.getByRole("button", { name: "1 more tags" });
    trigger.focus();
    flushStagedWrites();
    expect(
      screen.getByRole("button", { name: "hidden-one" }),
    ).toBeInTheDocument();

    // A popover without any button leaves Tab on the trigger.
    const popover = document.querySelector(".tag-popover");
    if (!popover) {
      throw new Error("Expected an open tag popover");
    }
    popover.replaceChildren();
    const tabEvent = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Tab",
    });
    trigger.dispatchEvent(tabEvent);
    flushStagedWrites();
    expect(tabEvent.defaultPrevented).toBe(false);
    expect(trigger).toHaveFocus();

    // Update hidden tags so the keyed list reconciles with the fallback key.
    setPlan({
      hiddenTags: [makeTag({ id: 0, name: "hidden-two" })],
      visibleTags: [makeTag({ id: 0, name: "visible-one" })],
    });
    flushStagedWrites();
    expect(
      screen.getByRole("button", { name: "visible-one" }),
    ).toBeInTheDocument();
  });
});

describe("note counter and row branches", () => {
  test("invokes the next-note handler from the next arrow", () => {
    expect.hasAssertions();
    const onNext = vi.fn();
    render(() => (
      <NoteCounter canGoNext onNext={onNext} position={1} total={3} />
    ));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Edit next note" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test("surfaces a missing row model through the error boundary", () => {
    expect.hasAssertions();
    const note = makeNote({ id: 5, denomination: "One Leu" });
    render(() => (
      <Errored fallback={(error) => <span>{String(error())}</span>}>
        <table>
          <tbody>
            <NoteRow
              canMove={false}
              canMoveDown={false}
              canMoveUp={false}
              canReorder={false}
              columns={tableColumns}
              dropPlacement={() => undefined}
              findMarks={() => undefined}
              handlers={makeHandlers()}
              index={0}
              isActive={() => false}
              isDragging={() => false}
              isFindCurrent={() => false}
              isSelected={() => false}
              model={() => undefined}
              note={note}
              reorderRail={false}
              showGutter={false}
              totalColumnCount={tableColumns.length}
            />
          </tbody>
        </table>
      </Errored>
    ));
    flushStagedWrites();
    expect(
      screen.getByText("Error: Missing row model for note 5"),
    ).toBeInTheDocument();
  });
});

describe("bulk tag and slideshow branches", () => {
  test("ignores an apply while the panel has no staged tag changes", () => {
    expect.hasAssertions();
    const onApply = vi.fn();
    render(() => (
      <BulkTagPanel
        anchor={undefined}
        notes={[
          makeNote({ id: 1, tags: [makeTag({ id: 1, name: "silver" })] }),
        ]}
        onApply={onApply}
        onClearAll={noop}
        onClose={noop}
      />
    ));
    flushStagedWrites();
    const apply = within(
      screen.getByRole("dialog", { name: "Tags" }),
    ).getByRole("button", { name: "Apply to 1 note" });
    expect(apply).toBeDisabled();
    apply.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
    flushStagedWrites();
    expect(onApply).not.toHaveBeenCalled();
  });

  test("renders an image-file fallback for a failed slideshow thumb without a filename", () => {
    expect.hasAssertions();
    const model = makeSlideshowModel(new Set(["/"]));
    render(() => <SlideshowPanel model={model} />);
    flushStagedWrites();
    expect(screen.getByText("Image file")).toBeInTheDocument();
  });

  test("creates no actions when the slideshow index points past the notes", () => {
    expect.hasAssertions();
    render(() => (
      <ToastProvider>
        <Slideshow
          currentIndex={0}
          notes={[]}
          onChangeIndex={noop}
          onClose={noop}
        />
      </ToastProvider>
    ));
    flushStagedWrites();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
