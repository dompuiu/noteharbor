import createSelectFieldController, {
  type SelectFieldProperties,
} from "./select-field-controller";
import type { JSX } from "@solidjs/web";
import SelectFieldView from "./select-field-view";

const SelectField = function SelectField(
  properties: SelectFieldProperties,
): JSX.Element {
  const controller = createSelectFieldController(properties);
  return <SelectFieldView controller={controller} field={properties} />;
};

// eslint-disable-next-line import/no-named-export -- Named type export rides beside the module default.
export type { SelectOption } from "./select-field-controller";
export default SelectField;
