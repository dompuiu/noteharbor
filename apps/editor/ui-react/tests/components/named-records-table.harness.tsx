import {
  type Dispatch,
  type JSX,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import NamedRecordsTable from "../../src/components/named-records-table";
import { vi } from "vitest";

interface NamedRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
}

interface HarnessProperties {
  readonly initialRecords?: readonly NamedRecord[];
  readonly onCreate?: (name: string) => void | Promise<void>;
  readonly onDelete?: (id: number) => void | Promise<void>;
  readonly onReorder?: (ids: readonly number[]) => void | Promise<void>;
  readonly onSetDefault?: (id: number) => void | Promise<void>;
  readonly onUpdate?: (id: number, name: string) => void | Promise<void>;
}

type RecordSetter = Dispatch<SetStateAction<readonly NamedRecord[]>>;

interface HarnessCallbacks {
  readonly onCreate: (name: string) => Promise<NamedRecord>;
  readonly onDelete: (id: number) => Promise<void>;
  readonly onReorder: HarnessProperties["onReorder"];
  readonly onSetDefault: (id: number) => Promise<void>;
  readonly onUpdate: (id: number, name: string) => Promise<void>;
}

interface HarnessState {
  readonly callbacks: HarnessCallbacks;
  readonly records: readonly NamedRecord[];
}

const INITIAL_CREATED_RECORD_ID = 100,
  baseRecords: NamedRecord[] = [
    { id: 1, isDefault: true, name: "Alpha" },
    { id: 2, isDefault: false, name: "Beta" },
    { id: 3, isDefault: false, name: "Gamma" },
  ],
  addHarnessRecord = function addHarnessRecord(
    records: readonly NamedRecord[],
    record: NamedRecord,
  ): NamedRecord[] {
    return [...records, record];
  },
  removeHarnessRecord = function removeHarnessRecord(
    records: readonly NamedRecord[],
    id: number,
  ): NamedRecord[] {
    return records.filter((record) => record.id !== id);
  },
  setDefaultHarnessRecord = function setDefaultHarnessRecord(
    records: readonly NamedRecord[],
    id: number,
  ): NamedRecord[] {
    const returnValue = records.map((record) => {
      const mappedRecord = { ...record, isDefault: record.id === id };
      return mappedRecord;
    });
    return returnValue;
  },
  renameHarnessRecord = function renameHarnessRecord(
    records: readonly NamedRecord[],
    id: number,
    name: string,
  ): NamedRecord[] {
    return records.map((record) => {
      if (record.id === id) {
        return { ...record, name };
      }
      return record;
    });
  },
  reorderHarnessRecords = function reorderHarnessRecords(
    records: readonly NamedRecord[],
    ids: readonly number[],
  ): NamedRecord[] {
    const returnValue = ids
      .map((id) => records.find((record) => record.id === id))
      .filter((record): record is NamedRecord => record !== undefined);
    return returnValue;
  },
  resolveHarnessReorder = function resolveHarnessReorder(
    onReorder: HarnessProperties["onReorder"],
    setRecords: RecordSetter,
  ): HarnessProperties["onReorder"] {
    if (!onReorder) {
      return undefined;
    }
    return async (ids: readonly number[]): Promise<void> => {
      await onReorder(ids);
      setRecords((current) => reorderHarnessRecords(current, ids));
    };
  },
  makeCreateHandler = function makeCreateHandler(
    onCreate: NonNullable<HarnessProperties["onCreate"]>,
    setRecords: RecordSetter,
    allocateId: () => number,
  ): (name: string) => Promise<NamedRecord> {
    return async (name: string): Promise<NamedRecord> => {
      const created = { id: allocateId(), isDefault: false, name };
      await onCreate(name);
      setRecords((current) => addHarnessRecord(current, created));
      return created;
    };
  },
  makeDeleteHandler = function makeDeleteHandler(
    onDelete: NonNullable<HarnessProperties["onDelete"]>,
    setRecords: RecordSetter,
  ): (id: number) => Promise<void> {
    return async (id: number): Promise<void> => {
      await onDelete(id);
      setRecords((current) => removeHarnessRecord(current, id));
    };
  },
  makeSetDefaultHandler = function makeSetDefaultHandler(
    onSetDefault: NonNullable<HarnessProperties["onSetDefault"]>,
    setRecords: RecordSetter,
  ): (id: number) => Promise<void> {
    return async (id: number): Promise<void> => {
      await onSetDefault(id);
      setRecords((current) => setDefaultHarnessRecord(current, id));
    };
  },
  makeUpdateHandler = function makeUpdateHandler(
    onUpdate: NonNullable<HarnessProperties["onUpdate"]>,
    setRecords: RecordSetter,
  ): (id: number, name: string) => Promise<void> {
    return async (id: number, name: string): Promise<void> => {
      await onUpdate(id, name);
      setRecords((current) => renameHarnessRecord(current, id, name));
    };
  },
  useHarnessCallbacks = function useHarnessCallbacks(
    properties: HarnessProperties,
    setRecords: RecordSetter,
    allocateId: () => number,
  ): HarnessCallbacks {
    return {
      onCreate: makeCreateHandler(
        properties.onCreate ?? vi.fn(),
        setRecords,
        allocateId,
      ),
      onDelete: makeDeleteHandler(properties.onDelete ?? vi.fn(), setRecords),
      onReorder: resolveHarnessReorder(properties.onReorder, setRecords),
      onSetDefault: makeSetDefaultHandler(
        properties.onSetDefault ?? vi.fn(),
        setRecords,
      ),
      onUpdate: makeUpdateHandler(properties.onUpdate ?? vi.fn(), setRecords),
    };
  },
  useHarness = function useHarness(
    properties: HarnessProperties,
  ): HarnessState {
    const [records, setRecords] = useState<readonly NamedRecord[]>(
        properties.initialRecords ?? baseRecords,
      ),
      nextId = useRef(INITIAL_CREATED_RECORD_ID),
      allocateId = function allocateId(): number {
        nextId.current += 1;
        return nextId.current;
      },
      callbacks = useHarnessCallbacks(properties, setRecords, allocateId);

    return { callbacks, records };
  },
  // A controlled parent: the table is stateless, so CRUD tests need a host that
  // Applies each callback to the record list and feeds it back in.
  Harness = function Harness(properties: HarnessProperties): JSX.Element {
    const { callbacks, records } = useHarness(properties);

    return (
      <NamedRecordsTable
        ariaLabel="Collections"
        emptyText="No collections yet."
        itemLabel="collection"
        {...callbacks}
        records={records}
      />
    );
  },
  namedRecordsHarnessModule = {
    Harness,
    baseRecords,
  };

export default namedRecordsHarnessModule;
