/* oxlint-disable typescript/prefer-readonly-parameter-types -- The use-showcase-picker-list-keys module keeps the ported React structure and co-located handlers. */
import showcasePickerListKeysModelModule from "./showcase-picker-list-keys-model";

const { createListKeyDownHandler: createListKeyDownHandlerSolid } =
    showcasePickerListKeysModelModule,
  useShowcasePickerListKeysSolid = function useShowcasePickerListKeysSolid(
    optionsSolid: Parameters<typeof createListKeyDownHandlerSolid>[0],
  ): {
    readonly handleListKeyDown: ReturnType<
      typeof createListKeyDownHandlerSolid
    >;
  } {
    return { handleListKeyDown: createListKeyDownHandlerSolid(optionsSolid) };
  };

export default useShowcasePickerListKeysSolid;
