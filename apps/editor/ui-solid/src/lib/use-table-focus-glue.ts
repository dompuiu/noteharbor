/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Focus glue owns selection, order, scroll and deferral effects plus effect guards around one table cursor. */
import { type Accessor, createEffect, onSettled } from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface TableFocusGlueOptions {
  readonly allVisibleSelected: Accessor<boolean>;
  readonly clearPendingHighlightNoteIds: () => void;
  readonly clearRowCursor: () => void;
  readonly cursor: TableViewTypes.TableCursor;
  readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorOverlayOpen: Accessor<boolean>;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly focusRestoreNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    request?: { readonly pinToTop?: boolean },
  ) => void;
  readonly focusTableAnchor: () => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly loading: Accessor<boolean>;
  readonly orderKey: Accessor<string>;
  readonly orderedNotes: Accessor<readonly DomainTypes.Note[]>;
  readonly pendingHighlightNoteIds: Accessor<readonly number[] | undefined>;
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    | {
        readonly landingId: number | undefined;
        readonly removedId: number;
      }
    | undefined
  >;
  readonly resetColumnScroll: (scroller?: LockedHTMLDivElement | null) => void;
  readonly scrollResetKey: Accessor<string>;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly slideshowActive: Accessor<boolean>;
  readonly someVisibleSelected: Accessor<boolean>;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const shouldKeepRowCursor = function shouldKeepRowCursor(
    event: FocusEvent,
    target: LockedHTMLElement,
  ): boolean {
    return (
      target.closest("tr.table-row-link") !== null ||
      document.activeElement === document.body ||
      event.target === document.body
    );
  },
  selectionStateFor = function selectionStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): { readonly all: boolean; readonly some: boolean } {
    return {
      all: options.allVisibleSelected(),
      some: options.someVisibleSelected(),
    };
  },
  focusStateFor = function focusStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): {
    readonly loading: boolean;
    readonly notes: readonly DomainTypes.Note[];
  } {
    return {
      loading: options.loading(),
      notes: options.orderedNotes(),
    };
  },
  scrollResetStateFor = function scrollResetStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): {
    readonly key: string;
    readonly loading: boolean;
    readonly scroller: LockedHTMLDivElement | null;
  } {
    return {
      key: options.scrollResetKey(),
      loading: options.loading(),
      scroller: options.tableScrollRef.current,
    };
  },
  slideshowStateFor = function slideshowStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): {
    readonly active: boolean;
    readonly notes: readonly DomainTypes.Note[];
  } {
    return {
      active: options.slideshowActive(),
      notes: options.orderedNotes(),
    };
  },
  pendingHighlightStateFor = function pendingHighlightStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): {
    readonly loading: boolean;
    readonly notes: readonly DomainTypes.Note[];
    readonly pendingIds: readonly number[] | undefined;
  } {
    return {
      loading: options.loading(),
      notes: options.orderedNotes(),
      pendingIds: options.pendingHighlightNoteIds(),
    };
  },
  editorCloseStateFor = function editorCloseStateFor(
    options: Readonly<TableFocusGlueOptions>,
  ): {
    readonly editorOverlayOpen: boolean;
    readonly slideshowActive: boolean;
  } {
    return {
      editorOverlayOpen: options.editorOverlayOpen(),
      slideshowActive: options.slideshowActive(),
    };
  },
  scheduleFocusRow = function scheduleFocusRow(
    noteId: number,
    focusRowByNoteId: (
      noteId: number | undefined,
      request?: { readonly pinToTop?: boolean },
    ) => void,
    options?: { readonly pinToTop?: boolean },
  ): () => void {
    const frame = requestAnimationFrame(() => {
      focusRowByNoteId(noteId, options);
    });
    return (): void => {
      cancelAnimationFrame(frame);
    };
  },
  restoreSlideshowFocus = function restoreSlideshowFocus(
    options: Readonly<TableFocusGlueOptions>,
    cursor: TableViewTypes.TableCursor,
    notes: readonly DomainTypes.Note[],
  ): (() => void) | undefined {
    const noteId = cursor.lastActiveNoteIdRef.current;
    if (noteId === undefined || notes.every((note) => note.id !== noteId)) {
      return undefined;
    }
    return scheduleFocusRow(noteId, (id) => {
      options.focusRowByNoteId(id);
    });
  },
  useTableFocusGlue = function useTableFocusGlue(
    options: Readonly<TableFocusGlueOptions>,
  ): void {
    const {
        cursor,
        deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef,
        escapeResumeNoteIdRef,
        lastRowFocusNoteIdRef,
        tableFocusAnchorRef,
      } = options,
      clearOrderFocus = function clearOrderFocus(): void {
        cursor.cancelPendingFocus();
        Reflect.set(deferredRowFocusNoteIdRef, "current", undefined);
        Reflect.set(deferredAnchorFocusRef, "current", false);
        Reflect.set(options.pendingSlideshowLandingRef, "current", undefined);
        Reflect.set(options.editorCloseFocusRef, "current", undefined);
        Reflect.set(lastRowFocusNoteIdRef, "current", undefined);
        options.clearRowCursor();
      },
      applyDeferredRowFocus = function applyDeferredRowFocus(
        noteId: number,
        notes: readonly DomainTypes.Note[],
      ): void {
        Reflect.set(deferredRowFocusNoteIdRef, "current", undefined);
        if (notes.some((note) => note.id === noteId)) {
          options.focusRowByNoteId(noteId);
          return;
        }
        if (notes.length === 0) {
          options.focusTableAnchor();
        }
      },
      applyDeferredFocus = function applyDeferredFocus(state: {
        readonly loading: boolean;
        readonly notes: readonly DomainTypes.Note[];
      }): void {
        if (state.loading) {
          return;
        }
        const noteId = deferredRowFocusNoteIdRef.current;
        if (noteId !== undefined) {
          applyDeferredRowFocus(noteId, state.notes);
          return;
        }
        if (!deferredAnchorFocusRef.current) {
          return;
        }
        Reflect.set(deferredAnchorFocusRef, "current", false);
        options.focusTableAnchor();
      },
      handleFocusIn = function handleFocusIn(event: FocusEvent): void {
        const { target } = event;
        if (
          !(target instanceof HTMLElement) ||
          target.closest(".table-bulk-bar") !== null ||
          target.closest("#app-sidebar") !== null
        ) {
          return;
        }
        Reflect.set(options.selectionTabArmedRef, "current", false);
        if (target !== tableFocusAnchorRef.current) {
          Reflect.set(escapeResumeNoteIdRef, "current", undefined);
        }
        if (shouldKeepRowCursor(event, target)) {
          return;
        }
        options.clearRowCursor();
      };

    createEffect(
      () => selectionStateFor(options),
      (selection) => {
        const element = options.selectAllRef.current;
        if (element) {
          Reflect.set(
            element,
            "indeterminate",
            selection.some && !selection.all,
          );
        }
      },
    );

    let hasOrderKey = false,
      previousOrderKey = "";
    createEffect(
      () => options.orderKey(),
      (key) => {
        if (!hasOrderKey) {
          hasOrderKey = true;
          previousOrderKey = key;
          return;
        }
        if (key === previousOrderKey) {
          return;
        }
        previousOrderKey = key;
        clearOrderFocus();
        cursor.rowVirtualizer.scrollToOffset(0);
      },
    );

    let hasResetScroll = false;
    createEffect(
      () => scrollResetStateFor(options),
      (state) => {
        if (state.loading) {
          return;
        }
        if (!hasResetScroll) {
          hasResetScroll = true;
          return;
        }
        options.resetColumnScroll(state.scroller);
        if (state.scroller) {
          Reflect.set(state.scroller, "scrollTop", 0);
        }
        cursor.rowVirtualizer.scrollToOffset(0);
      },
    );

    createEffect(
      () => focusStateFor(options),
      (state) => {
        applyDeferredFocus(state);
      },
    );

    createEffect(
      () => pendingHighlightStateFor(options),
      (state) => {
        if (state.loading || state.pendingIds === undefined) {
          return (): void => undefined;
        }
        const presentIds = state.pendingIds.filter((noteId) =>
          state.notes.some((note) => note.id === noteId),
        );
        if (presentIds.length === 0) {
          options.clearPendingHighlightNoteIds();
          return (): void => undefined;
        }
        const frame = requestAnimationFrame(() => {
          options.clearPendingHighlightNoteIds();
          options.focusRowByNoteId(presentIds[0], { pinToTop: true });
        });
        return (): void => {
          cancelAnimationFrame(frame);
        };
      },
    );

    createEffect(
      () => editorCloseStateFor(options),
      (state) => {
        if (state.editorOverlayOpen || state.slideshowActive) {
          return;
        }
        const request = options.editorCloseFocusRef.current;
        if (request === undefined) {
          return;
        }
        Reflect.set(options.editorCloseFocusRef, "current", undefined);
        if (request.noteId === undefined) {
          options.focusTableAnchor();
          return;
        }
        options.focusRowByNoteId(request.noteId);
      },
    );

    let wasSlideshowActive = false;
    createEffect(
      () => slideshowStateFor(options),
      (state) => {
        const wasActive = wasSlideshowActive,
          restoreNoteId = options.focusRestoreNoteIdRef.current;
        wasSlideshowActive = state.active;
        if (!wasActive || state.active) {
          return (): void => undefined;
        }
        if (restoreNoteId !== undefined) {
          Reflect.set(options.focusRestoreNoteIdRef, "current", undefined);
          options.focusRowByNoteId(restoreNoteId);
          return (): void => undefined;
        }
        return restoreSlideshowFocus(options, cursor, state.notes);
      },
    );

    onSettled((): (() => void) => {
      document.addEventListener("focusin", handleFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleFocusIn);
      };
    });
  };

export default useTableFocusGlue;
