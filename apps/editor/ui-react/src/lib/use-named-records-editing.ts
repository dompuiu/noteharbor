import type { NamedRecord } from "./named-records";
import type NamedRecordsEditingTypes from "./named-records-editing-types";
import namedRecordsEditingHelpersModule from "./use-named-records-editing-helpers";

type UseNamedRecordsEditingOptions<T extends NamedRecord> =
  NamedRecordsEditingTypes<T>["NamedRecordsEditingOptions"];
type NamedRecordsEditingController<T extends NamedRecord> =
  NamedRecordsEditingTypes<T>["NamedRecordsEditingController"];

const { useNamedRecordsEditingController } = namedRecordsEditingHelpersModule,
  useNamedRecordsEditing = function useNamedRecordsEditing<
    T extends NamedRecord,
  >(
    options: UseNamedRecordsEditingOptions<T>,
  ): NamedRecordsEditingController<T> {
    return useNamedRecordsEditingController(options);
  };

export default useNamedRecordsEditing;
