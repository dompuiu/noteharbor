import showcasePickerListKeysModelModule from "./showcase-picker-list-keys-model";

const { createListKeyDownHandler } = showcasePickerListKeysModelModule,
  useShowcasePickerListKeys = function useShowcasePickerListKeys(
    options: Parameters<typeof createListKeyDownHandler>[0],
  ): {
    readonly handleListKeyDown: ReturnType<typeof createListKeyDownHandler>;
  } {
    return { handleListKeyDown: createListKeyDownHandler(options) };
  };

export default useShowcasePickerListKeys;
