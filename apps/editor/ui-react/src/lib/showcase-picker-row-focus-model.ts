"use no memo";

import { useEffect, useEffectEvent, useRef } from "react";
import type DomainTypes from "../types/domain";
import type { ScrollToOptions } from "@tanstack/react-virtual";

interface PickerRowVirtualizer {
  readonly scrollToIndex: (
    index: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffset: number,
    options?: Readonly<ScrollToOptions>,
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
  readonly delete: (noteId: number) => boolean;
  readonly get: (noteId: number) => LockedHTMLDivElement | undefined;
  readonly set: (noteId: number, element: LockedHTMLDivElement) => unknown;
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
  readonly focusRow: (noteId: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly setActiveRow: (noteId: number | undefined) => void;
}

const useRowFocusReferences =
    function useRowFocusReferences(): PickerRowFocusReferences {
      const rowElementsReference = useRef<Map<number, LockedHTMLDivElement>>(
          new Map(),
        ),
        pendingFocusReference = useRef<number | undefined>(undefined);
      return { pendingFocusReference, rowElementsReference };
    },
  setActiveRowFor = function setActiveRowFor(
    context: PickerRowFocusContext,
    noteId: number | undefined,
  ): void {
    Reflect.set(context.activeNoteIdRef, "current", noteId);
  },
  adjustedScrollTop = function adjustedScrollTop(
    shell: LockedHTMLDivElement,
    shellBounds: LockedDOMRect,
    rowBounds: LockedDOMRect,
  ): number | undefined {
    if (rowBounds.top < shellBounds.top) {
      return shell.scrollTop - (shellBounds.top - rowBounds.top);
    }
    if (rowBounds.bottom > shellBounds.bottom) {
      return shell.scrollTop + (rowBounds.bottom - shellBounds.bottom);
    }
    return undefined;
  },
  ensureRowVisible = function ensureRowVisible(
    context: PickerRowFocusContext,
    element: LockedHTMLElement,
  ): void {
    if (!context.listRef.current) {
      return;
    }
    {
      const shell = context.listRef.current,
        shellBounds = shell.getBoundingClientRect(),
        rowBounds = element.getBoundingClientRect(),
        nextScrollTop = adjustedScrollTop(shell, shellBounds, rowBounds);
      if (nextScrollTop !== undefined) {
        Reflect.set(shell, "scrollTop", nextScrollTop);
      }
    }
  },
  doesActivateRow = function doesActivateRow(
    context: PickerRowFocusContext,
    noteId: number,
    element: LockedHTMLDivElement,
  ): boolean {
    const checkbox = element.querySelector<HTMLInputElement>(
      'input[type="checkbox"]:not(:disabled)',
    );
    if (!checkbox) {
      return false;
    }
    checkbox.focus({ preventScroll: true });
    setActiveRowFor(context, noteId);
    ensureRowVisible(context, element);
    return true;
  },
  markPendingRow = function markPendingRow(
    context: PickerRowFocusContext,
    noteId: number,
    index: number,
  ): void {
    Reflect.set(context.pendingFocusReference, "current", noteId);
    setActiveRowFor(context, noteId);
    context.rowVirtualizer.scrollToIndex(index, { align: "auto" });
  },
  // The focused row is the cursor. Moving it scrolls the row into the list
  // Viewport; a row that the virtualizer has not mounted yet is remembered and
  // Focused by its ref callback once it mounts.
  focusRow = function focusRow(
    context: PickerRowFocusContext,
    noteId: number,
  ): void {
    const index = context.visible.findIndex((note) => note.id === noteId);
    if (index === -1) {
      return;
    }
    {
      const element = context.rowElementsReference.current.get(noteId);
      if (!element) {
        markPendingRow(context, noteId, index);
        return;
      }
      doesActivateRow(context, noteId, element);
    }
  },
  registerRowElement = function registerRowElement(
    context: PickerRowFocusContext,
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ): void {
    if (!element) {
      context.rowElementsReference.current.delete(noteId);
      return;
    }
    context.rowElementsReference.current.set(noteId, element);
    if (context.pendingFocusReference.current !== noteId) {
      return;
    }
    Reflect.set(context.pendingFocusReference, "current", undefined);
    doesActivateRow(context, noteId, element);
  },
  firstSelectableNote = function firstSelectableNote(
    context: PickerRowFocusContext,
  ): DomainTypes.Note | undefined {
    return context.visible.find((note) => !context.addedIds.has(note.id));
  },
  focusFirstRow = function focusFirstRow(context: PickerRowFocusContext): void {
    const first = firstSelectableNote(context);
    if (first) {
      focusRow(context, first.id);
    }
  },
  // A new filter or sort is a new list: jump back to the top so the window
  // Never opens mid-list on stale scroll, and drop the old row cursor.
  usePickerResetEffect = function usePickerResetEffect(
    resetKey: string,
    context: PickerRowFocusContext,
  ): void {
    const resetPickerScroll = useEffectEvent(() => {
      context.rowVirtualizer.scrollToOffset(0);
      Reflect.set(context.pendingFocusReference, "current", undefined);
      Reflect.set(context.activeNoteIdRef, "current", undefined);
    });
    useEffect(() => {
      resetPickerScroll();
    }, [resetKey]);
  },
  createRowFocusResult = function createRowFocusResult(
    context: PickerRowFocusContext,
  ): ShowcasePickerRowFocusResult {
    return {
      focusFirstRow: focusFirstRow.bind(undefined, context),
      focusRow: focusRow.bind(undefined, context),
      registerRowElement: registerRowElement.bind(undefined, context),
      setActiveRow: setActiveRowFor.bind(undefined, context),
    };
  },
  useShowcasePickerRowFocusModel = function useShowcasePickerRowFocusModel(
    options: UseShowcasePickerRowFocusOptions,
  ): ShowcasePickerRowFocusResult {
    const references = useRowFocusReferences(),
      context: PickerRowFocusContext = {
        activeNoteIdRef: options.activeNoteIdRef,
        addedIds: options.addedIds,
        listRef: options.listRef,
        pendingFocusReference: references.pendingFocusReference,
        rowElementsReference: references.rowElementsReference,
        rowVirtualizer: options.rowVirtualizer,
        visible: options.visible,
      };
    usePickerResetEffect(options.resetKey, context);
    return createRowFocusResult(context);
  },
  showcasePickerRowFocusModelModule = {
    useShowcasePickerRowFocusModel,
  };

export default showcasePickerRowFocusModelModule;
