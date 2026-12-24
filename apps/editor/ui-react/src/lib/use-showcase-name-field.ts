import showcaseNameFieldModelModule from "./showcase-name-field-model";

const { useShowcaseNameFieldModel } = showcaseNameFieldModelModule,
  useShowcaseNameField = function useShowcaseNameField(
    options: Parameters<typeof useShowcaseNameFieldModel>[0],
  ): ReturnType<typeof useShowcaseNameFieldModel> {
    return useShowcaseNameFieldModel(options);
  };

export default useShowcaseNameField;
