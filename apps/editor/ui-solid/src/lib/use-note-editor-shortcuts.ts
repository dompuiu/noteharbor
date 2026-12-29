/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping -- Note editor keyboard shortcuts read reactive state through one window listener. */
import { onSettled } from "solid-js";
import type { SaveIntent } from "./note-form";
import editableElementModule from "./editable-element";

interface UseNoteEditorShortcutsOptions {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly imagePreviewOpen: boolean;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly onAddBefore?: () => void;
  readonly onDelete?: () => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onSaveRequest: (intent: SaveIntent) => void;
  readonly positionInvalid: boolean;
  readonly saving: boolean;
  readonly scrapeConflictOpen: boolean;
  readonly shortcutsDisabled: boolean;
}
interface EditorShortcutContext {
  readonly imagePreviewOpen: boolean;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly onAddBefore?: () => void;
  readonly onDelete?: () => void;
  readonly positionInvalid: boolean;
  readonly requestSave: (intent: SaveIntent) => void;
  readonly saving: boolean;
  readonly scrapeConflictOpen: boolean;
  readonly shortcutsDisabled: boolean;
}

const { isEditableElement } = editableElementModule,
  blockImagePreviewArrowSolid = function blockImagePreviewArrowSolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): void {
    if (
      eventSolid.altKey &&
      !eventSolid.ctrlKey &&
      !eventSolid.metaKey &&
      !eventSolid.shiftKey &&
      (eventSolid.key === "ArrowLeft" || eventSolid.key === "ArrowRight")
    ) {
      eventSolid.preventDefault();
    }
  },
  runNavigationShortcutSolid = function runNavigationShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
    canNavigateSolid: boolean,
    onNavigateSolid?: () => void,
  ): void {
    if (!canNavigateSolid) {
      return;
    }
    eventSolid.preventDefault();
    onNavigateSolid?.();
  },
  isAltArrowNavigationSolid = function isAltArrowNavigationSolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      eventSolid.altKey &&
      !eventSolid.ctrlKey &&
      !eventSolid.metaKey &&
      !eventSolid.shiftKey
    );
  },
  handleArrowNavigationSolid = function handleArrowNavigationSolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: UseNoteEditorShortcutsOptions,
  ): void {
    if (eventSolid.key === "ArrowRight") {
      runNavigationShortcutSolid(
        eventSolid,
        contextSolid.canNavigateNext,
        contextSolid.onNavigateNext,
      );
    } else if (eventSolid.key === "ArrowLeft") {
      runNavigationShortcutSolid(
        eventSolid,
        contextSolid.canNavigatePrevious,
        contextSolid.onNavigatePrevious,
      );
    }
  },
  handleNoteNavigationShortcutSolid =
    function handleNoteNavigationShortcutSolid(
      eventSolid: LockedDOMKeyboardEvent,
      contextSolid: UseNoteEditorShortcutsOptions,
    ): void {
      if (contextSolid.imagePreviewOpen) {
        blockImagePreviewArrowSolid(eventSolid);
        return;
      }
      if (!isAltArrowNavigationSolid(eventSolid)) {
        return;
      }
      handleArrowNavigationSolid(eventSolid, contextSolid);
    },
  resolveNonAddShortcutKeySolid = function resolveNonAddShortcutKeySolid(
    keySolid: string,
  ): "d" | "s" | undefined {
    if (keySolid === "d") {
      return "d";
    }
    if (keySolid === "s") {
      return "s";
    }
    return undefined;
  },
  hasShortcutModifierSolid = function hasShortcutModifierSolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): boolean {
    return !eventSolid.altKey && (eventSolid.ctrlKey || eventSolid.metaKey);
  },
  resolveAddShortcutKeySolid = function resolveAddShortcutKeySolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): "a" | undefined {
    if (isEditableElement(eventSolid.target)) {
      return undefined;
    }
    return "a";
  },
  resolveEditorShortcutKeySolid = function resolveEditorShortcutKeySolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: EditorShortcutContext,
  ): "a" | "d" | "s" | undefined {
    if (
      contextSolid.scrapeConflictOpen ||
      contextSolid.imagePreviewOpen ||
      !hasShortcutModifierSolid(eventSolid)
    ) {
      return undefined;
    }
    const keySolid = eventSolid.key.toLowerCase();
    if (keySolid === "a") {
      return resolveAddShortcutKeySolid(eventSolid);
    }
    return resolveNonAddShortcutKeySolid(keySolid);
  },
  isEditorShortcutBlockedSolid = function isEditorShortcutBlockedSolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: EditorShortcutContext,
  ): boolean {
    return (
      eventSolid.repeat ||
      contextSolid.shortcutsDisabled ||
      contextSolid.loading ||
      contextSolid.saving
    );
  },
  applySaveShortcutSolid = function applySaveShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: EditorShortcutContext,
  ): void {
    if (contextSolid.positionInvalid) {
      return;
    }
    let valueSolid: SaveIntent = "stay";
    if (eventSolid.shiftKey) {
      valueSolid = "return";
    }
    contextSolid.requestSave(valueSolid);
  },
  handleNonSaveShortcutSolid = function handleNonSaveShortcutSolid(
    keySolid: "a" | "d",
    contextSolid: EditorShortcutContext,
  ): void {
    if (contextSolid.isCreateMode) {
      return;
    }
    if (keySolid === "d") {
      contextSolid.onDelete?.();
      return;
    }
    contextSolid.onAddBefore?.();
  },
  applyResolvedShortcutSolid = function applyResolvedShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
    keySolid: "a" | "d" | "s",
    contextSolid: EditorShortcutContext,
  ): void {
    if (keySolid === "s") {
      applySaveShortcutSolid(eventSolid, contextSolid);
      return;
    }
    handleNonSaveShortcutSolid(keySolid, contextSolid);
  },
  handleEditorShortcutSolid = function handleEditorShortcutSolid(
    eventSolid: LockedDOMKeyboardEvent,
    contextSolid: EditorShortcutContext,
  ): void {
    const keySolid = resolveEditorShortcutKeySolid(eventSolid, contextSolid);
    if (!keySolid) {
      return;
    }
    eventSolid.preventDefault();
    if (isEditorShortcutBlockedSolid(eventSolid, contextSolid)) {
      return;
    }
    applyResolvedShortcutSolid(eventSolid, keySolid, contextSolid);
  },
  useNoteEditorShortcutsSolid = function useNoteEditorShortcutsSolid(
    getOptionsSolid: () => UseNoteEditorShortcutsOptions,
  ): void {
    onSettled((): (() => void) => {
      const onKeyDownSolid = function onKeyDownSolid(
        eventSolid: LockedDOMKeyboardEvent,
      ): void {
        const optionsSolid = getOptionsSolid();
        handleNoteNavigationShortcutSolid(eventSolid, optionsSolid);
        handleEditorShortcutSolid(eventSolid, {
          imagePreviewOpen: optionsSolid.imagePreviewOpen,
          isCreateMode: optionsSolid.isCreateMode,
          loading: optionsSolid.loading,
          onAddBefore: optionsSolid.onAddBefore,
          onDelete: optionsSolid.onDelete,
          positionInvalid: optionsSolid.positionInvalid,
          requestSave: (intentSolid): void => {
            optionsSolid.onSaveRequest(intentSolid);
          },
          saving: optionsSolid.saving,
          scrapeConflictOpen: optionsSolid.scrapeConflictOpen,
          shortcutsDisabled: optionsSolid.shortcutsDisabled,
        });
      };
      addEventListener("keydown", onKeyDownSolid);
      return (): void => {
        removeEventListener("keydown", onKeyDownSolid);
      };
    });
  };

export type { UseNoteEditorShortcutsOptions };
export default useNoteEditorShortcutsSolid;
