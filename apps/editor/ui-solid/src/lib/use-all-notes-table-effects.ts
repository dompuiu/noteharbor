/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Effects subscribe to document focus and restore slideshow cursor using locked references. */
import { type Accessor, createEffect, onSettled } from "solid-js";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface SlideshowRestoreState {
  readonly active: boolean;
  readonly notes: readonly DomainTypes.Note[];
}

interface StaleCursorOptions {
  readonly conditions: Accessor<readonly DomainTypes.FilterCondition[]>;
  readonly cursor: TableViewTypes.TableCursor;
  readonly sortDirection: Accessor<DomainTypes.SortDirection>;
  readonly sortKey: Accessor<string | undefined>;
  readonly visibleColumnKeys: Accessor<readonly string[]>;
}

interface SlideshowRestoreOptions {
  readonly cursor: TableViewTypes.TableCursor;
  readonly notes: Accessor<readonly DomainTypes.Note[]>;
  readonly previousSlideshowActiveRef: LockedReferenceObject<boolean>;
  readonly slideshowActive: Accessor<boolean>;
}

const shouldIgnoreDocumentFocus = function shouldIgnoreDocumentFocus(
    event: FocusEvent,
  ): boolean {
    const { target } = event;
    if (!(target instanceof Element)) {
      return true;
    }
    return (
      target.closest("tr.table-row-link") !== null ||
      target.closest(".table-find-bar") !== null ||
      target.closest("#app-sidebar") !== null ||
      target.closest(".table-rail") !== null ||
      target === document.body
    );
  },
  createDocumentFocusHandler = function createDocumentFocusHandler(
    cursor: TableViewTypes.TableCursor,
  ): (event: FocusEvent) => void {
    return (event: FocusEvent): void => {
      if (shouldIgnoreDocumentFocus(event)) {
        return;
      }
      cursor.clearRowCursor();
    };
  },
  shouldRestoreSlideshowFocus = function shouldRestoreSlideshowFocus(
    wasActive: boolean,
    state: Readonly<SlideshowRestoreState>,
    noteId: number | undefined,
  ): noteId is number {
    if (!wasActive || state.active || noteId === undefined) {
      return false;
    }
    return state.notes.some((note) => note.id === noteId);
  },
  scheduleSlideshowFocus = function scheduleSlideshowFocus(
    cursor: TableViewTypes.TableCursor,
    noteId: number,
  ): () => void {
    const frame = requestAnimationFrame(() => {
      cursor.focusRowByNoteId(noteId);
    });
    return (): void => {
      cancelAnimationFrame(frame);
    };
  },
  useAllNotesStaleCursor = function useAllNotesStaleCursor(
    options: Readonly<StaleCursorOptions>,
  ): void {
    createEffect(
      () => {
        const input = {
          conditions: options.conditions(),
          sortDirection: options.sortDirection(),
          sortKey: options.sortKey(),
          visibleColumnKeys: options.visibleColumnKeys(),
        };
        return input;
      },
      () => {
        options.cursor.cancelPendingFocus();
        options.cursor.clearRowCursor();
      },
    );
  },
  useAllNotesDocumentFocus = function useAllNotesDocumentFocus(
    cursor: TableViewTypes.TableCursor,
  ): void {
    onSettled((): (() => void) => {
      const handleFocusIn = createDocumentFocusHandler(cursor);
      document.addEventListener("focusin", handleFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleFocusIn);
      };
    });
  },
  useAllNotesSlideshowRestore = function useAllNotesSlideshowRestore(
    options: Readonly<SlideshowRestoreOptions>,
  ): void {
    let wasActive = options.previousSlideshowActiveRef.current;
    createEffect(
      () => {
        const state: SlideshowRestoreState = {
          active: options.slideshowActive(),
          notes: options.notes(),
        };
        return state;
      },
      (state) => {
        options.previousSlideshowActiveRef.current = state.active;
        const noteId = options.cursor.lastActiveNoteIdRef.current;
        if (!shouldRestoreSlideshowFocus(wasActive, state, noteId)) {
          wasActive = state.active;
          return (): void => undefined;
        }
        wasActive = state.active;
        return scheduleSlideshowFocus(options.cursor, noteId);
      },
    );
  },
  allNotesTableEffectsModule = {
    shouldIgnoreDocumentFocus,
    useAllNotesDocumentFocus,
    useAllNotesSlideshowRestore,
    useAllNotesStaleCursor,
  };

export default allNotesTableEffectsModule;
