import type UseNoteEditorControllerNavigationTypes from "./use-note-editor-controller-navigation-types";
import editorNavigationHelpersModule from "./use-note-editor-controller-navigation-helpers";

type EditorNavigationContext =
  UseNoteEditorControllerNavigationTypes["EditorNavigationContext"];
type EditorNavigationHandlers =
  UseNoteEditorControllerNavigationTypes["EditorNavigationHandlers"];

const { createEditorNavigationHandlers } = editorNavigationHelpersModule,
  useEditorNavigation = function useEditorNavigation(
    context: EditorNavigationContext,
  ): EditorNavigationHandlers {
    return createEditorNavigationHandlers(context);
  },
  editorNavigationModule = {
    useEditorNavigation,
  };

export default editorNavigationModule;
