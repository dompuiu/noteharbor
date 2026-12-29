/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The showcase-picker-row-focus-model module keeps the ported React structure and co-located handlers. */
import { createEffect } from "solid-js";
import type DomainTypes from "../types/domain";
import type { ScrollToOptions } from "@tanstack/virtual-core";

interface PickerRowVirtualizer {
  readonly scrollToIndex: (
    indexSolid: number,
    optionsSolid?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffsetSolid: number,
    optionsSolid?: Readonly<ScrollToOptions>,
  ) => void;
}

interface UseShowcasePickerRowFocusOptions {
  readonly activeNoteIdRef: { readonly current: number | undefined };
  readonly addedIds: Readonly<Set<number>>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly resetKey: string;
  readonly rowVirtualizer: PickerRowVirtualizer;
  readonly visible: readonly DomainTypes.Note[];
}

interface RowElementMap {
  readonly delete: (noteIdSolid: number) => boolean;
  readonly get: (noteIdSolid: number) => LockedHTMLDivElement | undefined;
  readonly set: (
    noteIdSolid: number,
    elementSolid: LockedHTMLDivElement,
  ) => unknown;
}

interface PickerRowFocusReferences {
  readonly pendingFocusReference: LockedReferenceObject<number | undefined>;
  readonly rowElementsReference: LockedReferenceObject<RowElementMap>;
}

interface PickerRowFocusContext extends PickerRowFocusReferences {
  readonly activeNoteIdRef: { readonly current: number | undefined };
  readonly addedIds: Readonly<Set<number>>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly rowVirtualizer: PickerRowVirtualizer;
  readonly visible: readonly DomainTypes.Note[];
}

interface ShowcasePickerRowFocusResult {
  readonly focusFirstRow: () => void;
  readonly focusRow: (noteIdSolid: number) => void;
  readonly registerRowElement: (
    noteIdSolid: number,
    elementSolid?: LockedHTMLDivElement | null,
  ) => void;
  readonly setActiveRow: (noteIdSolid: number | undefined) => void;
}

const setActiveRowForSolid = function setActiveRowForSolid(
    contextSolid: PickerRowFocusContext,
    noteIdSolid: number | undefined,
  ): void {
    Reflect.set(contextSolid.activeNoteIdRef, "current", noteIdSolid);
  },
  adjustedScrollTopSolid = function adjustedScrollTopSolid(
    shellSolid: LockedHTMLDivElement,
    shellBoundsSolid: LockedDOMRect,
    rowBoundsSolid: LockedDOMRect,
  ): number | undefined {
    if (rowBoundsSolid.top < shellBoundsSolid.top) {
      return shellSolid.scrollTop - (shellBoundsSolid.top - rowBoundsSolid.top);
    }
    if (rowBoundsSolid.bottom > shellBoundsSolid.bottom) {
      return (
        shellSolid.scrollTop + (rowBoundsSolid.bottom - shellBoundsSolid.bottom)
      );
    }
    return undefined;
  },
  ensureRowVisibleSolid = function ensureRowVisibleSolid(
    contextSolid: PickerRowFocusContext,
    elementSolid: LockedHTMLElement,
  ): void {
    if (!contextSolid.listRef.current) {
      return;
    }
    {
      const shellSolid = contextSolid.listRef.current,
        shellBoundsSolid = shellSolid.getBoundingClientRect(),
        rowBoundsSolid = elementSolid.getBoundingClientRect(),
        nextScrollTopSolid = adjustedScrollTopSolid(
          shellSolid,
          shellBoundsSolid,
          rowBoundsSolid,
        );
      if (nextScrollTopSolid !== undefined) {
        Reflect.set(shellSolid, "scrollTop", nextScrollTopSolid);
      }
    }
  },
  doesActivateRowSolid = function doesActivateRowSolid(
    contextSolid: PickerRowFocusContext,
    noteIdSolid: number,
    elementSolid: LockedHTMLDivElement,
  ): boolean {
    const checkboxSolid = elementSolid.querySelector<HTMLInputElement>(
      'input[type="checkbox"]:not(:disabled)',
    );
    if (!checkboxSolid) {
      return false;
    }
    checkboxSolid.focus({ preventScroll: true });
    setActiveRowForSolid(contextSolid, noteIdSolid);
    ensureRowVisibleSolid(contextSolid, elementSolid);
    return true;
  },
  markPendingRowSolid = function markPendingRowSolid(
    contextSolid: PickerRowFocusContext,
    noteIdSolid: number,
    indexSolid: number,
  ): void {
    Reflect.set(contextSolid.pendingFocusReference, "current", noteIdSolid);
    setActiveRowForSolid(contextSolid, noteIdSolid);
    contextSolid.rowVirtualizer.scrollToIndex(indexSolid, { align: "auto" });
  },
  // The focused row is the cursor. Moving it scrolls the row into the list
  // Viewport; a row that the virtualizer has not mounted yet is remembered and
  // Focused by its ref callback once it mounts.
  focusRowSolid = function focusRowSolid(
    contextSolid: PickerRowFocusContext,
    noteIdSolid: number,
  ): void {
    const visibleSolid = contextSolid.visible,
      indexSolid = visibleSolid.findIndex(
        (noteSolid) => noteSolid.id === noteIdSolid,
      );
    if (indexSolid === -1) {
      return;
    }
    {
      const elementSolid =
        contextSolid.rowElementsReference.current.get(noteIdSolid);
      if (!elementSolid) {
        markPendingRowSolid(contextSolid, noteIdSolid, indexSolid);
        return;
      }
      doesActivateRowSolid(contextSolid, noteIdSolid, elementSolid);
    }
  },
  registerRowElementSolid = function registerRowElementSolid(
    contextSolid: PickerRowFocusContext,
    noteIdSolid: number,
    elementSolid?: LockedHTMLDivElement | null,
  ): void {
    if (!elementSolid) {
      contextSolid.rowElementsReference.current.delete(noteIdSolid);
      return;
    }
    contextSolid.rowElementsReference.current.set(noteIdSolid, elementSolid);
    if (contextSolid.pendingFocusReference.current !== noteIdSolid) {
      return;
    }
    Reflect.set(contextSolid.pendingFocusReference, "current", undefined);
    doesActivateRowSolid(contextSolid, noteIdSolid, elementSolid);
  },
  firstSelectableNoteSolid = function firstSelectableNoteSolid(
    contextSolid: PickerRowFocusContext,
  ): DomainTypes.Note | undefined {
    const addedIdsSolid = contextSolid.addedIds;
    return contextSolid.visible.find(
      (noteSolid) => !addedIdsSolid.has(noteSolid.id),
    );
  },
  focusFirstRowSolid = function focusFirstRowSolid(
    contextSolid: PickerRowFocusContext,
  ): void {
    const firstSolid = firstSelectableNoteSolid(contextSolid);
    if (firstSolid) {
      focusRowSolid(contextSolid, firstSolid.id);
    }
  },
  // A new filter or sort is a new list: jump back to the top so the window
  // Never opens mid-list on stale scroll, and drop the old row cursor.
  usePickerResetEffectSolid = function usePickerResetEffectSolid(
    readResetKeySolid: () => string,
    contextSolid: PickerRowFocusContext,
  ): void {
    createEffect(readResetKeySolid, () => {
      contextSolid.rowVirtualizer.scrollToOffset(0);
      Reflect.set(contextSolid.pendingFocusReference, "current", undefined);
      Reflect.set(contextSolid.activeNoteIdRef, "current", undefined);
    });
  },
  createRowFocusResultSolid = function createRowFocusResultSolid(
    contextSolid: PickerRowFocusContext,
  ): ShowcasePickerRowFocusResult {
    return {
      focusFirstRow: focusFirstRowSolid.bind(undefined, contextSolid),
      focusRow: focusRowSolid.bind(undefined, contextSolid),
      registerRowElement: registerRowElementSolid.bind(undefined, contextSolid),
      setActiveRow: setActiveRowForSolid.bind(undefined, contextSolid),
    };
  },
  useShowcasePickerRowFocusModelSolid =
    function useShowcasePickerRowFocusModelSolid(
      optionsSolid: UseShowcasePickerRowFocusOptions,
    ): ShowcasePickerRowFocusResult {
      const rowElementsReference: LockedReferenceObject<RowElementMap> = {
          current: new Map<number, LockedHTMLDivElement>(),
        },
        pendingFocusReference: LockedReferenceObject<number | undefined> = {
          current: undefined,
        },
        contextSolid: PickerRowFocusContext = {
          activeNoteIdRef: optionsSolid.activeNoteIdRef,
          get addedIds(): Readonly<Set<number>> {
            return optionsSolid.addedIds;
          },
          listRef: optionsSolid.listRef,
          pendingFocusReference,
          rowElementsReference,
          rowVirtualizer: optionsSolid.rowVirtualizer,
          get visible(): readonly DomainTypes.Note[] {
            return optionsSolid.visible;
          },
        };
      usePickerResetEffectSolid(
        (): string => optionsSolid.resetKey,
        contextSolid,
      );
      return createRowFocusResultSolid(contextSolid);
    };

export default useShowcasePickerRowFocusModelSolid;
