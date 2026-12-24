import bulkNoteEditingControlsModule from "./use-bulk-note-editing-controls";

const useBulkNoteEditing = function useBulkNoteEditing(
  options: Parameters<
    typeof bulkNoteEditingControlsModule.useBulkNoteEditing
  >[0],
): ReturnType<typeof bulkNoteEditingControlsModule.useBulkNoteEditing> {
  return bulkNoteEditingControlsModule.useBulkNoteEditing(options);
};

export default useBulkNoteEditing;
