import showcasePickerRowFocusModelModule from "./showcase-picker-row-focus-model";

const { useShowcasePickerRowFocusModel } = showcasePickerRowFocusModelModule,
  useShowcasePickerRowFocus = function useShowcasePickerRowFocus(
    options: Parameters<typeof useShowcasePickerRowFocusModel>[0],
  ): ReturnType<typeof useShowcasePickerRowFocusModel> {
    return useShowcasePickerRowFocusModel(options);
  };

export default useShowcasePickerRowFocus;
