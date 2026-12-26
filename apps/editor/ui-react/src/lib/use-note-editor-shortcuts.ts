"use no memo";

import { useEffect, useRef } from "react";
import type { SaveIntent } from "./note-form";
import editableElementModule from "./editable-element";
import useWindowShortcuts from "./use-window-shortcuts";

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

interface SaveRequestReference {
  readonly current: (intent: SaveIntent) => void;
}

interface NoteNavigationShortcutContext {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly imagePreviewOpen: boolean;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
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
  blockImagePreviewArrow = function blockImagePreviewArrow(
    event: LockedDOMKeyboardEvent,
  ): void {
    // The Image popover is a layer of its own: while it is open the editor's
    // Note walk would swap the note behind the scan the reader is
    // Inspecting. The press still belongs to the WebView, so Alt+Left/Right
    // Stays blocked from history navigation the same way it is below.
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      event.preventDefault();
    }
  },
  runNavigationShortcut = function runNavigationShortcut(
    event: LockedDOMKeyboardEvent,
    canNavigate: boolean,
    onNavigate?: () => void,
  ): void {
    if (!canNavigate) {
      return;
    }

    event.preventDefault();
    onNavigate?.();
  },
  isAltArrowNavigation = function isAltArrowNavigation(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
  },
  handleArrowNavigation = function handleArrowNavigation(
    event: LockedDOMKeyboardEvent,
    context: NoteNavigationShortcutContext,
  ): void {
    if (event.key === "ArrowRight") {
      runNavigationShortcut(
        event,
        context.canNavigateNext,
        context.onNavigateNext,
      );
    } else if (event.key === "ArrowLeft") {
      runNavigationShortcut(
        event,
        context.canNavigatePrevious,
        context.onNavigatePrevious,
      );
    }
  },
  handleNoteNavigationShortcut = function handleNoteNavigationShortcut(
    event: LockedDOMKeyboardEvent,
    context: NoteNavigationShortcutContext,
  ): void {
    if (context.imagePreviewOpen) {
      blockImagePreviewArrow(event);
      return;
    }

    // Note navigation is Alt+Arrow only; preventDefault also blocks WebView
    // History navigation while the editor is open.
    if (!isAltArrowNavigation(event)) {
      return;
    }

    handleArrowNavigation(event, context);
  },
  resolveNonAddShortcutKey = function resolveNonAddShortcutKey(
    key: string,
  ): "d" | "s" | undefined {
    if (key === "d") {
      return "d";
    }
    if (key === "s") {
      return "s";
    }
    return undefined;
  },
  hasShortcutModifier = function hasShortcutModifier(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return !event.altKey && (event.ctrlKey || event.metaKey);
  },
  resolveAddShortcutKey = function resolveAddShortcutKey(
    event: LockedDOMKeyboardEvent,
  ): "a" | undefined {
    if (isEditableElement(event.target)) {
      return undefined;
    }
    return "a";
  },
  resolveEditorShortcutKey = function resolveEditorShortcutKey(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): "a" | "d" | "s" | undefined {
    if (
      context.scrapeConflictOpen ||
      context.imagePreviewOpen ||
      !hasShortcutModifier(event)
    ) {
      return undefined;
    }

    const key = event.key.toLowerCase();

    if (key === "a") {
      return resolveAddShortcutKey(event);
    }
    return resolveNonAddShortcutKey(key);
  },
  isEditorShortcutBlocked = function isEditorShortcutBlocked(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): boolean {
    return (
      event.repeat ||
      context.shortcutsDisabled ||
      context.loading ||
      context.saving
    );
  },
  applySaveShortcut = function applySaveShortcut(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): void {
    if (context.positionInvalid) {
      return;
    }

    let value: SaveIntent = "stay";
    if (event.shiftKey) {
      value = "return";
    }
    context.requestSave(value);
  },
  handleNonSaveShortcut = function handleNonSaveShortcut(
    key: "a" | "d",
    context: EditorShortcutContext,
  ): void {
    if (context.isCreateMode) {
      return;
    }

    if (key === "d") {
      context.onDelete?.();
      return;
    }

    context.onAddBefore?.();
  },
  applyResolvedShortcut = function applyResolvedShortcut(
    event: LockedDOMKeyboardEvent,
    key: "a" | "d" | "s",
    context: EditorShortcutContext,
  ): void {
    if (key === "s") {
      applySaveShortcut(event, context);
      return;
    }

    handleNonSaveShortcut(key, context);
  },
  handleEditorShortcut = function handleEditorShortcut(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): void {
    const key = resolveEditorShortcutKey(event, context);

    if (!key) {
      return;
    }

    event.preventDefault();

    if (isEditorShortcutBlocked(event, context)) {
      return;
    }

    applyResolvedShortcut(event, key, context);
  },
  navigationShortcutContext = function navigationShortcutContext(
    options: UseNoteEditorShortcutsOptions,
  ): NoteNavigationShortcutContext {
    return {
      canNavigateNext: options.canNavigateNext,
      canNavigatePrevious: options.canNavigatePrevious,
      imagePreviewOpen: options.imagePreviewOpen,
      onNavigateNext: options.onNavigateNext,
      onNavigatePrevious: options.onNavigatePrevious,
    };
  },
  createNavigationShortcutHandler = function createNavigationShortcutHandler(
    options: UseNoteEditorShortcutsOptions,
  ): (event: LockedDOMKeyboardEvent) => void {
    return (event): void => {
      handleNoteNavigationShortcut(event, navigationShortcutContext(options));
    };
  },
  useEditorShortcutContext = function useEditorShortcutContext(
    options: UseNoteEditorShortcutsOptions,
    saveRequestReference: SaveRequestReference,
  ): EditorShortcutContext {
    return {
      imagePreviewOpen: options.imagePreviewOpen,
      isCreateMode: options.isCreateMode,
      loading: options.loading,
      onAddBefore: options.onAddBefore,
      onDelete: options.onDelete,
      positionInvalid: options.positionInvalid,
      requestSave: (intent): void => {
        saveRequestReference.current(intent);
      },
      saving: options.saving,
      scrapeConflictOpen: options.scrapeConflictOpen,
      shortcutsDisabled: options.shortcutsDisabled,
    };
  },
  useEditorShortcutHandler = function useEditorShortcutHandler(
    options: UseNoteEditorShortcutsOptions,
    saveRequestReference: SaveRequestReference,
  ): (event: LockedDOMKeyboardEvent) => void {
    return (event): void => {
      handleEditorShortcut(
        event,
        useEditorShortcutContext(options, saveRequestReference),
      );
    };
  },
  useNoteEditorShortcuts = function useNoteEditorShortcuts(
    options: UseNoteEditorShortcutsOptions,
  ): void {
    const saveRequestReference = useRef(options.onSaveRequest);

    useEffect(() => {
      saveRequestReference.current = options.onSaveRequest;
    }, [options.onSaveRequest]);

    useWindowShortcuts([
      createNavigationShortcutHandler(options),
      useEditorShortcutHandler(options, saveRequestReference),
    ]);
  };

export default useNoteEditorShortcuts;
