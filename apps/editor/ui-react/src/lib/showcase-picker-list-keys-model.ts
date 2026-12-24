import resolveListboxMove, { type ListboxMove } from "./listbox-move";
import type DomainTypes from "../types/domain";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";

interface UseShowcasePickerListKeysOptions {
  readonly activeNoteIdRef: { readonly current: number | undefined };
  readonly addedIds: Readonly<Set<number>>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly focusRow: (noteId: number) => void;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setActiveRow: (noteId: number | undefined) => void;
  readonly visible: readonly DomainTypes.Note[];
}

const {
    handleRowEnter,
    isRowCheckboxTarget,
    moveBaseIndex,
    pageBaseIndex,
    pageSizeFor,
    stepDirection,
  } = showcasePickerListHelpersModule,
  selectableIndex = function selectableIndex(
    options: UseShowcasePickerListKeysOptions,
    from: number,
    direction: number,
  ): number {
    let index = from;
    while (index >= 0 && index < options.visible.length) {
      if (!options.addedIds.has(options.visible[index].id)) {
        return index;
      }
      index += direction;
    }
    return -1;
  },
  focusVisibleRowAt = function focusVisibleRowAt(
    options: UseShowcasePickerListKeysOptions,
    index: number,
  ): void {
    if (index >= 0) {
      options.focusRow(options.visible[index].id);
    }
  },
  focusRowByOffset = function focusRowByOffset(
    options: UseShowcasePickerListKeysOptions,
    currentIndex: number,
    offset: number,
  ): void {
    const nextIndex = selectableIndex(
      options,
      moveBaseIndex(currentIndex, offset) + offset,
      stepDirection(offset),
    );
    focusVisibleRowAt(options, nextIndex);
  },
  moveRowFocus = function moveRowFocus(
    options: UseShowcasePickerListKeysOptions,
    offset: number,
  ): void {
    if (options.visible.length === 0) {
      return;
    }
    const currentIndex = options.visible.findIndex(
      (note) => note.id === options.activeNoteIdRef.current,
    );
    // Up from the first row hands focus back to the filter, like the Table.
    if (offset < 0 && currentIndex === 0) {
      options.setActiveRow(undefined);
      options.filterBarRef.current?.focus();
      return;
    }
    focusRowByOffset(options, currentIndex, offset);
  },
  pageTargetIndex = function pageTargetIndex(
    options: UseShowcasePickerListKeysOptions,
    direction: number,
  ): number {
    const pageSize = pageSizeFor(options.listRef.current),
      currentIndex = options.visible.findIndex(
        (note) => note.id === options.activeNoteIdRef.current,
      ),
      pageTarget = Math.max(
        pageBaseIndex(currentIndex) + direction * pageSize,
        0,
      ),
      boundedTarget = Math.min(pageTarget, options.visible.length - 1);
    return selectableIndex(options, boundedTarget, stepDirection(direction));
  },
  pageRows = function pageRows(
    options: UseShowcasePickerListKeysOptions,
    direction: number,
  ): void {
    if (options.visible.length === 0) {
      return;
    }
    focusVisibleRowAt(options, pageTargetIndex(options, direction));
  },
  focusEdgeRow = function focusEdgeRow(
    options: UseShowcasePickerListKeysOptions,
    isLast: boolean,
  ): void {
    const selectable = options.visible.filter(
      (note) => !options.addedIds.has(note.id),
    );
    if (selectable.length === 0) {
      return;
    }
    let value = 0;
    if (isLast) {
      value = selectable.length - 1;
    }
    options.focusRow(selectable[value].id);
  },
  applyListboxMove = function applyListboxMove(
    options: UseShowcasePickerListKeysOptions,
    move: ListboxMove,
  ): void {
    if (move.type === "step") {
      moveRowFocus(options, move.delta);
      return;
    }
    if (move.type === "page") {
      pageRows(options, move.delta);
      return;
    }
    focusEdgeRow(options, move.edge === "end");
  },
  doesHandleRowMove = function doesHandleRowMove(
    options: UseShowcasePickerListKeysOptions,
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ): boolean {
    const move = resolveListboxMove(event, { page: true });
    if (!move) {
      return false;
    }
    event.preventDefault();
    applyListboxMove(options, move);
    return true;
  },
  createListKeyDownHandler = function createListKeyDownHandler(
    options: UseShowcasePickerListKeysOptions,
  ): (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void {
    return function handleListKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ): void {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const { target } = event;
      if (!isRowCheckboxTarget(target) || doesHandleRowMove(options, event)) {
        return;
      }
      handleRowEnter(event, target);
    };
  },
  showcasePickerListKeysModelModule = {
    createListKeyDownHandler,
  };

export default showcasePickerListKeysModelModule;
