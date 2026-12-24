import archiveImportControlsModule from "./use-archive-import-controls";

const useArchiveImport = function useArchiveImport(
  options: Parameters<typeof archiveImportControlsModule.useArchiveImport>[0],
): ReturnType<typeof archiveImportControlsModule.useArchiveImport> {
  return archiveImportControlsModule.useArchiveImport(options);
};

export default useArchiveImport;
