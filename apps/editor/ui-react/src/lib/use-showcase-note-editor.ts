import showcaseNoteEditorModelModule from "./showcase-note-editor-model";

const { useShowcaseNoteEditorModel } = showcaseNoteEditorModelModule,
  useShowcaseNoteEditor = function useShowcaseNoteEditor(
    options: Parameters<typeof useShowcaseNoteEditorModel>[0],
  ): ReturnType<typeof useShowcaseNoteEditorModel> {
    return useShowcaseNoteEditorModel(options);
  };

export default useShowcaseNoteEditor;
