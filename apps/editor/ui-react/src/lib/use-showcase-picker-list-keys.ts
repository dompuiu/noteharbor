import resolveListboxMove, { type ListboxMove } from "./listbox-move";
import type DomainTypes from "../types/domain";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";

const {
    handleRowEnter,
    isRowCheckboxTarget,
    moveBaseIndex,
    pageBaseIndex,
    pageSizeFor,
    stepDirection,
  } = showcasePickerListHelpersModule,
  // One key handler for the whole list: rows hold the checkbox, so every
  // Navigation key arrives here by bubbling.
  useShowcasePickerListKeys = function useShowcasePickerListKeys({
    activeNoteIdRef,
    addedIds,
    filterBarRef,
    focusRow,
    listRef,
    setActiveRow,
    visible,
  }: {
    readonly activeNoteIdRef: { readonly current: number | undefined };
    readonly addedIds: Readonly<Set<number>>;
    readonly filterBarRef: LockedReferenceObject<{
      readonly focus: () => void;
    } | null>;
    readonly focusRow: (noteId: number) => void;
    readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly setActiveRow: (noteId: number | undefined) => void;
    readonly visible: readonly DomainTypes.Note[];
  }): {
    handleListKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ) => void;
  } {
    const selectableIndex = function selectableIndex(
        from: number,
        direction: number,
      ): number {
        let index = from;

        while (index >= 0 && index < visible.length) {
          if (!addedIds.has(visible[index].id)) {
            return index;
          }

          index += direction;
        }

        return -1;
      },
      focusVisibleRowAt = function focusVisibleRowAt(index: number): void {
        if (index >= 0) {
          focusRow(visible[index].id);
        }
      },
      focusRowByOffset = function focusRowByOffset(
        currentIndex: number,
        offset: number,
      ): void {
        const nextIndex = selectableIndex(
          moveBaseIndex(currentIndex, offset) + offset,
          stepDirection(offset),
        );
        focusVisibleRowAt(nextIndex);
      },
      moveRowFocus = function moveRowFocus(offset: number): void {
        if (visible.length === 0) {
          return;
        }

        const currentIndex = visible.findIndex(
          (note) => note.id === activeNoteIdRef.current,
        );

        // Up from the first row hands focus back to the filter, like the Table.
        if (offset < 0 && currentIndex === 0) {
          setActiveRow(undefined);
          filterBarRef.current?.focus();
          return;
        }

        focusRowByOffset(currentIndex, offset);
      },
      pageRows = function pageRows(direction: number): void {
        if (visible.length === 0) {
          return;
        }

        const pageSize = pageSizeFor(listRef.current),
          currentIndex = visible.findIndex(
            (note) => note.id === activeNoteIdRef.current,
          ),
          pageTarget = Math.max(
            pageBaseIndex(currentIndex) + direction * pageSize,
            0,
          ),
          boundedTarget = Math.min(pageTarget, visible.length - 1),
          nextIndex = selectableIndex(boundedTarget, stepDirection(direction));

        focusVisibleRowAt(nextIndex);
      },
      focusEdgeRow = function focusEdgeRow(isLast: boolean): void {
        const selectable = visible.filter((note) => !addedIds.has(note.id));

        if (selectable.length === 0) {
          return;
        }

        let value = 0;
        if (isLast) {
          value = selectable.length - 1;
        }
        focusRow(selectable[value].id);
      },
      applyListboxMove = function applyListboxMove(move: ListboxMove): void {
        if (move.type === "step") {
          moveRowFocus(move.delta);
          return;
        }

        if (move.type === "page") {
          pageRows(move.delta);
          return;
        }

        focusEdgeRow(move.edge === "end");
      },
      doesHandleRowMove = function doesHandleRowMove(
        event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      ): boolean {
        const move = resolveListboxMove(event, { page: true });

        if (!move) {
          return false;
        }

        event.preventDefault();
        applyListboxMove(move);
        return true;
      },
      handleListKeyDown = function handleListKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        if (event.metaKey || event.ctrlKey || event.altKey) {
          return;
        }

        const { target } = event;

        if (!isRowCheckboxTarget(target) || doesHandleRowMove(event)) {
          return;
        }

        handleRowEnter(event, target);
      };

    return { handleListKeyDown };
  };

export default useShowcasePickerListKeys;
