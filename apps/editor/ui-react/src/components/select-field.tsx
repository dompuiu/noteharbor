"use no memo";

import type { JSX } from "react";
import SelectFieldView from "./select-field-view";
import selectFieldControllerModule from "./select-field-controller";
import selectFieldInteractionsModule from "./select-field-interactions";

type SelectFieldProperties = Parameters<
  typeof selectFieldControllerModule.useSelectFieldCore
>[0];
type SelectOption = NonNullable<SelectFieldProperties["options"]>[number];

const { useSelectFieldCore } = selectFieldControllerModule,
  { useSelectFieldInteractions } = selectFieldInteractionsModule,
  SelectField = function SelectField(
    properties: SelectFieldProperties,
  ): JSX.Element {
    const core = useSelectFieldCore(properties),
      interactions = useSelectFieldInteractions(properties, core),
      context = { ...properties, ...core, ...interactions };
    return <SelectFieldView context={context} />;
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { SelectOption };

export default SelectField;
