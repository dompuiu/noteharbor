/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-picker-list-keys-model module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import resolveListboxMove from "./listbox-move";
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
    handleRowEnter: handleRowEnterSolid,
    /* jscpd:ignore-end */
    isRowCheckboxTarget: isRowCheckboxTargetSolid,
    moveBaseIndex: moveBaseIndexSolid,
    pageBaseIndex: pageBaseIndexSolid,
    pageSizeFor: pageSizeForSolid,
    stepDirection: stepDirectionSolid,
  } = showcasePickerListHelpersModule,
  selectableIndexSolid = function selectableIndexSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    fromSolid: number,
    directionSolid: number,
  ): number {
    let indexSolid = fromSolid;
    while (indexSolid >= 0 && indexSolid < optionsSolid.visible.length) {
      if (!optionsSolid.addedIds.has(optionsSolid.visible[indexSolid].id)) {
        return indexSolid;
      }
      indexSolid += directionSolid;
    }
    return -1;
  },
  focusVisibleRowAtSolid = function focusVisibleRowAtSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    indexSolid: number,
  ): void {
    if (indexSolid >= 0) {
      optionsSolid.focusRow(optionsSolid.visible[indexSolid].id);
    }
  },
  focusRowByOffsetSolid = function focusRowByOffsetSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    currentIndexSolid: number,
    offsetSolid: number,
  ): void {
    const nextIndexSolid = selectableIndexSolid(
      optionsSolid,
      moveBaseIndexSolid(currentIndexSolid, offsetSolid) + offsetSolid,
      stepDirectionSolid(offsetSolid),
    );
    focusVisibleRowAtSolid(optionsSolid, nextIndexSolid);
  },
  moveRowFocusSolid = function moveRowFocusSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    offsetSolid: number,
  ): void {
    if (optionsSolid.visible.length === 0) {
      return;
    }
    const currentIndexSolid = optionsSolid.visible.findIndex(
      (noteSolid) => noteSolid.id === optionsSolid.activeNoteIdRef.current,
    );
    // Up from the first row hands focus back to the filter, like the Table.
    if (offsetSolid < 0 && currentIndexSolid === 0) {
      optionsSolid.setActiveRow(undefined);
      optionsSolid.filterBarRef.current?.focus();
      return;
    }
    focusRowByOffsetSolid(optionsSolid, currentIndexSolid, offsetSolid);
  },
  pageTargetIndexSolid = function pageTargetIndexSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    directionSolid: number,
  ): number {
    const pageSizeSolid = pageSizeForSolid(optionsSolid.listRef.current),
      currentIndexSolid = optionsSolid.visible.findIndex(
        (noteSolid) => noteSolid.id === optionsSolid.activeNoteIdRef.current,
      ),
      pageTargetSolid = Math.max(
        pageBaseIndexSolid(currentIndexSolid) + directionSolid * pageSizeSolid,
        0,
      ),
      boundedTargetSolid = Math.min(
        pageTargetSolid,
        optionsSolid.visible.length - 1,
      );
    return selectableIndexSolid(
      optionsSolid,
      boundedTargetSolid,
      stepDirectionSolid(directionSolid),
    );
  },
  pageRowsSolid = function pageRowsSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    directionSolid: number,
  ): void {
    if (optionsSolid.visible.length === 0) {
      return;
    }
    focusVisibleRowAtSolid(
      optionsSolid,
      pageTargetIndexSolid(optionsSolid, directionSolid),
    );
  },
  focusEdgeRowSolid = function focusEdgeRowSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    isLastSolid: boolean,
  ): void {
    const selectableSolid = optionsSolid.visible.filter(
      (noteSolid) => !optionsSolid.addedIds.has(noteSolid.id),
    );
    if (selectableSolid.length === 0) {
      return;
    }
    let valueSolid = 0;
    if (isLastSolid) {
      valueSolid = selectableSolid.length - 1;
    }
    optionsSolid.focusRow(selectableSolid[valueSolid].id);
  },
  applyListboxMoveSolid = function applyListboxMoveSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    moveSolid: NonNullable<ReturnType<typeof resolveListboxMove>>,
  ): void {
    if (moveSolid.type === "step") {
      moveRowFocusSolid(optionsSolid, moveSolid.delta);
      return;
    }
    if (moveSolid.type === "page") {
      pageRowsSolid(optionsSolid, moveSolid.delta);
      return;
    }
    focusEdgeRowSolid(optionsSolid, moveSolid.edge === "end");
  },
  doesHandleRowMoveSolid = function doesHandleRowMoveSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
  ): boolean {
    const moveSolid = resolveListboxMove(eventSolid, { page: true });
    if (!moveSolid) {
      return false;
    }
    eventSolid.preventDefault();
    applyListboxMoveSolid(optionsSolid, moveSolid);
    return true;
  },
  createListKeyDownHandlerSolid = function createListKeyDownHandlerSolid(
    optionsSolid: UseShowcasePickerListKeysOptions,
  ): (eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>) => void {
    return function handleListKeyDownSolid(
      eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
    ): void {
      if (eventSolid.metaKey || eventSolid.ctrlKey || eventSolid.altKey) {
        return;
      }
      const { target: targetSolid } = eventSolid;
      if (
        !isRowCheckboxTargetSolid(targetSolid) ||
        doesHandleRowMoveSolid(optionsSolid, eventSolid)
      ) {
        return;
      }
      handleRowEnterSolid(eventSolid, targetSolid);
    };
  },
  showcasePickerListKeysModelModuleSolid = {
    createListKeyDownHandler: createListKeyDownHandlerSolid,
  };

export default showcasePickerListKeysModelModuleSolid;
