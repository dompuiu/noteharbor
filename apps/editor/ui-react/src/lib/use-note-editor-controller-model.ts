"use no memo";

import { useEffect, useEffectEvent } from "react";
import type UseNoteEditorControllerModelTypes from "./use-note-editor-controller-model-types";
import editorActionsModule from "./use-note-editor-controller-actions";
import editorControllerStateModule from "./use-note-editor-controller-state";
import editorEscapeModule from "./use-note-editor-controller-escape";
import editorNavigationModule from "./use-note-editor-controller-navigation";

type UseNoteEditorControllerOptions =
  UseNoteEditorControllerModelTypes["UseNoteEditorControllerOptions"];
type UseNoteEditorControllerResult =
  UseNoteEditorControllerModelTypes["UseNoteEditorControllerResult"];
type EditorControllerState =
  UseNoteEditorControllerModelTypes["EditorControllerState"];
type EditorControllerStateView =
  UseNoteEditorControllerModelTypes["EditorControllerStateView"];
type EditorKeyHandlerOptions =
  UseNoteEditorControllerModelTypes["EditorKeyHandlerOptions"];
type EditorControllerNavigation =
  UseNoteEditorControllerModelTypes["EditorControllerNavigation"];
type EditorControllerActions =
  UseNoteEditorControllerModelTypes["EditorControllerActions"];
type EditorNavigationOptionData =
  UseNoteEditorControllerModelTypes["EditorNavigationOptionData"];
type EditorNavigationOptionState =
  UseNoteEditorControllerModelTypes["EditorNavigationOptionState"];
type EditorActionOptionData =
  UseNoteEditorControllerModelTypes["EditorActionOptionData"];
type EditorActionOptionNavigation =
  UseNoteEditorControllerModelTypes["EditorActionOptionNavigation"];
type EditorControllerResultGroups =
  UseNoteEditorControllerModelTypes["EditorControllerResultGroups"];

const { useEditorActions } = editorActionsModule,
  { handleEditorEscape } = editorEscapeModule,
  { useEditorNavigation } = editorNavigationModule,
  { useEditorState } = editorControllerStateModule,
  useEditorControllerState = function useEditorControllerState(
    options: UseNoteEditorControllerOptions,
  ): EditorControllerState {
    return useEditorState({
      currentRoute: options.currentRoute,
      notes: options.notes,
      orderedNotes: options.orderedNotes,
      slideshowNotes: options.slideshowNotes,
      slideshowRouteActive: options.slideshowRouteActive,
    });
  },
  createNavigationOptionData = function createNavigationOptionData(
    options: UseNoteEditorControllerOptions,
  ): EditorNavigationOptionData {
    return {
      confirmOpenRef: options.confirmOpenRef,
      currentRoute: options.currentRoute,
      editorCloseFocusRef: options.editorCloseFocusRef,
      editorOverlayRef: options.editorOverlayRef,
      isNewCollection: options.isNewCollection,
      lastRowFocusNoteIdRef: options.lastRowFocusNoteIdRef,
      navigateToTableRoute: options.navigateToTableRoute,
      requestConfirmation: options.requestConfirmation,
      setActionError: options.setActionError,
      slideshowRoute: options.slideshowRoute,
      slideshowRouteActive: options.slideshowRouteActive,
    };
  },
  createNavigationOptionState = function createNavigationOptionState(
    options: UseNoteEditorControllerOptions,
    state: EditorControllerStateView,
  ): EditorNavigationOptionState {
    return {
      editingNoteId: state.editingNoteId,
      editorDirtyReference: state.editorDirtyReference,
      editorImagePreviewOpenReference: state.editorImagePreviewOpenReference,
      editorList: state.editorList,
      orderedNotes: options.orderedNotes,
    };
  },
  useEditorControllerNavigation = function useEditorControllerNavigation(
    options: UseNoteEditorControllerOptions,
    state: EditorControllerStateView,
  ): EditorControllerNavigation {
    return useEditorNavigation({
      ...createNavigationOptionData(options),
      ...createNavigationOptionState(options, state),
    });
  },
  createActionOptionData = function createActionOptionData(
    options: UseNoteEditorControllerOptions,
    state: EditorControllerStateView,
  ): EditorActionOptionData {
    return {
      currentRoute: options.currentRoute,
      deferredRowFocusNoteIdRef: options.deferredRowFocusNoteIdRef,
      editingNoteId: state.editingNoteId,
      editorDirtyReference: state.editorDirtyReference,
      handleDeleteNote: options.handleDeleteNote,
      navigateToTableRoute: options.navigateToTableRoute,
      setNotes: options.setNotes,
      setSelectedIds: options.setSelectedIds,
      showToast: options.showToast,
      slideshowRoute: options.slideshowRoute,
      slideshowRouteActive: options.slideshowRouteActive,
    };
  },
  createActionOptionNavigation = function createActionOptionNavigation(
    navigation: EditorControllerNavigation,
  ): EditorActionOptionNavigation {
    return {
      guardEditorExit: navigation.guardEditorExit,
      openCreateNoteBefore: navigation.openCreateNoteBefore,
      openCreateNoteOverSlideshow: navigation.openCreateNoteOverSlideshow,
    };
  },
  useEditorControllerActions = function useEditorControllerActions(
    options: UseNoteEditorControllerOptions,
    state: EditorControllerStateView,
    navigation: EditorControllerNavigation,
  ): EditorControllerActions {
    return useEditorActions({
      ...createActionOptionData(options, state),
      ...createActionOptionNavigation(navigation),
    });
  },
  useCloseEditorSync = function useCloseEditorSync(
    closeEditorReference: LockedReferenceObject<(() => void) | undefined>,
    closeEditor: () => void,
  ): void {
    useEffect(() => {
      Reflect.set(closeEditorReference, "current", closeEditor);
    });
  },
  createEditorEscapeContext = function createEditorEscapeContext(
    context: EditorKeyHandlerOptions,
  ): Parameters<typeof handleEditorEscape>[1] {
    return {
      closeEditorRef: context.state.closeEditorReference,
      confirmOpenRef: context.options.confirmOpenRef,
      editorImagePreviewOpenRef: context.state.editorImagePreviewOpenReference,
      editorOverlayRef: context.options.editorOverlayRef,
      guardEditorExit: context.guardEditorExit,
    };
  },
  useEditorKeyHandler = function useEditorKeyHandler(
    context: EditorKeyHandlerOptions,
  ): void {
    const escapeContext = createEditorEscapeContext(context),
      handleEditorKeyDown = useEffectEvent(
        (event: LockedDOMKeyboardEvent): void => {
          handleEditorEscape(event, escapeContext);
        },
      );
    useEffect((): (() => void) | undefined => {
      if (!context.state.editorOverlayOpen) {
        return undefined;
      }
      addEventListener("keydown", handleEditorKeyDown);
      return (): void => {
        removeEventListener("keydown", handleEditorKeyDown);
      };
    }, [context.state.editorOverlayOpen]);
  },
  useEditorOverlayScrollReset = function useEditorOverlayScrollReset(
    isEditorOverlayOpen: boolean,
    editorOverlayReference: UseNoteEditorControllerOptions["editorOverlayRef"],
  ): void {
    useEffect((): (() => void) | undefined => {
      if (!isEditorOverlayOpen) {
        return undefined;
      }
      const frameId = requestAnimationFrame(() => {
        if (editorOverlayReference.current) {
          Reflect.set(editorOverlayReference.current, "scrollTop", 0);
        }
      });
      return (): void => {
        cancelAnimationFrame(frameId);
      };
    }, [isEditorOverlayOpen, editorOverlayReference]);
  },
  createControllerStateResult = function createControllerStateResult(
    state: EditorControllerStateView,
  ): UseNoteEditorControllerModelTypes["EditorControllerStateResult"] {
    return {
      closeEditorRef: state.closeEditorReference,
      createPositionMode: state.createPositionMode,
      createPositionReferenceId: state.createPositionReferenceId,
      creatingNote: state.creatingNote,
      currentEditingNotePosition: state.currentEditingNotePosition,
      editingNoteId: state.editingNoteId,
      editorOverlayOpen: state.editorOverlayOpen,
      nextEditingNoteId: state.nextEditingNoteId,
      previousEditingNoteId: state.previousEditingNoteId,
      totalNotesInEditorList: state.totalNotesInEditorList,
    };
  },
  createControllerNavigationResult = function createControllerNavigationResult(
    navigation: EditorControllerNavigation,
  ): UseNoteEditorControllerModelTypes["EditorControllerNavigationResult"] {
    return {
      closeEditor: navigation.closeEditor,
      guardEditorExit: navigation.guardEditorExit,
      handleEditorDirtyChange: navigation.handleEditorDirtyChange,
      handleEditorImagePreviewChange: navigation.handleEditorImagePreviewChange,
      jumpEditorToPosition: navigation.jumpEditorToPosition,
      navigateToAdjacentEdit: navigation.navigateToAdjacentEdit,
      openCreateNote: navigation.openCreateNote,
      openCreateNoteAfter: navigation.openCreateNoteAfter,
      openCreateNoteBefore: navigation.openCreateNoteBefore,
      openCreateNoteOverSlideshow: navigation.openCreateNoteOverSlideshow,
      openEditor: navigation.openEditor,
      resetEditorOverlayScroll: navigation.resetEditorOverlayScroll,
    };
  },
  createControllerActionResult = function createControllerActionResult(
    actions: EditorControllerActions,
  ): UseNoteEditorControllerModelTypes["EditorControllerActionResult"] {
    return {
      handleAddBeforeEditingNote: actions.handleAddBeforeEditingNote,
      handleDeleteEditingNote: actions.handleDeleteEditingNote,
      handleSaveEditedNote: actions.handleSaveEditedNote,
    };
  },
  createEditorControllerResult = function createEditorControllerResult(
    groups: EditorControllerResultGroups,
  ): UseNoteEditorControllerResult {
    const { actions, navigation, state } = groups;
    return {
      ...createControllerStateResult(state),
      ...createControllerNavigationResult(navigation),
      ...createControllerActionResult(actions),
    };
  },
  noteEditorControllerModelModule = {
    createEditorControllerResult,
    useCloseEditorSync,
    useEditorControllerActions,
    useEditorControllerNavigation,
    useEditorControllerState,
    useEditorKeyHandler,
    useEditorOverlayScrollReset,
  };

export default noteEditorControllerModelModule;
