import showcasePickerListModelModule from "./showcase-picker-list-model";

const { useShowcasePickerListModel } = showcasePickerListModelModule,
  useShowcasePickerList = function useShowcasePickerList(
    options: Parameters<typeof useShowcasePickerListModel>[0],
  ): ReturnType<typeof useShowcasePickerListModel> {
    return useShowcasePickerListModel(options);
  };

export default useShowcasePickerList;
