import type { NamedRecord } from "./named-records";
import type NamedRecordsDragTypes from "./named-records-drag-types";
import namedRecordsDragHelpersModule from "./use-named-records-drag-helpers";

type UseNamedRecordsDragOptions<T extends NamedRecord> =
  NamedRecordsDragTypes<T>["NamedRecordsDragOptions"];

type NamedRecordsDragController =
  NamedRecordsDragTypes<NamedRecord>["NamedRecordsDragController"];

const { useNamedRecordsDragController } = namedRecordsDragHelpersModule,
  useNamedRecordsDrag = function useNamedRecordsDrag<T extends NamedRecord>(
    options: UseNamedRecordsDragOptions<T>,
  ): NamedRecordsDragController {
    return useNamedRecordsDragController(options);
  };

export default useNamedRecordsDrag;
