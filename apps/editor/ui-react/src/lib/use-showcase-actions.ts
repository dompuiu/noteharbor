import useShowcaseActionsModelModule from "./showcase-actions-model";

const { useShowcaseActionsModel } = useShowcaseActionsModelModule,
  useShowcaseActions = function useShowcaseActions(
    options: Parameters<typeof useShowcaseActionsModel>[0],
  ): ReturnType<typeof useShowcaseActionsModel> {
    return useShowcaseActionsModel(options);
  };

export default useShowcaseActions;
