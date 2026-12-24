import showcaseDialogStateModelModule from "./showcase-dialog-state-model";

const { useShowcaseDialogStateModel } = showcaseDialogStateModelModule,
  useShowcaseDialogState = function useShowcaseDialogState(
    onDeleteSuggestion: Parameters<typeof useShowcaseDialogStateModel>[0],
  ): ReturnType<typeof useShowcaseDialogStateModel> {
    return useShowcaseDialogStateModel(onDeleteSuggestion);
  },
  useShowcaseDialogStateModule = {
    useShowcaseDialogState,
  };

export default useShowcaseDialogStateModule;
