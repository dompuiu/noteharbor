"use no memo";

import type UseNoteEditorControllerModelTypes from "./use-note-editor-controller-model-types";
import noteEditorControllerModelModule from "./use-note-editor-controller-model";

type UseNoteEditorControllerOptions =
  UseNoteEditorControllerModelTypes["UseNoteEditorControllerOptions"];
type UseNoteEditorControllerResult =
  UseNoteEditorControllerModelTypes["UseNoteEditorControllerResult"];

const {
    createEditorControllerResult,
    useCloseEditorSync,
    useEditorControllerActions,
    useEditorControllerNavigation,
    useEditorControllerState,
    useEditorKeyHandler,
    useEditorOverlayScrollReset,
  } = noteEditorControllerModelModule,
  useNoteEditorController = function useNoteEditorController(
    options: UseNoteEditorControllerOptions,
  ): UseNoteEditorControllerResult {
    const state = useEditorControllerState(options),
      navigation = useEditorControllerNavigation(options, state),
      actions = useEditorControllerActions(options, state, navigation);
    useCloseEditorSync(state.closeEditorReference, navigation.closeEditor);
    useEditorKeyHandler({
      guardEditorExit: navigation.guardEditorExit,
      options,
      state,
    });
    useEditorOverlayScrollReset(
      state.editorOverlayOpen,
      options.editorOverlayRef,
    );
    return createEditorControllerResult({ actions, navigation, state });
  };

export default useNoteEditorController;
