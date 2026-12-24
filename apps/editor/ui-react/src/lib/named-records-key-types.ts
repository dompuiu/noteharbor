import type { NamedRecord } from "./named-records";

interface NamedRecordsKeyContext<T extends NamedRecord> {
  readonly anchor: LockedHTMLElement | undefined;
  readonly clearCursor: () => void;
  readonly confirmOpen: boolean;
  readonly focusRow: (id: number) => void;
  readonly focusedId: number | undefined;
  readonly isAdding: boolean;
  readonly moveFocus: (offset: number) => void;
  readonly onAdd: () => void;
  readonly onDelete: (record: T) => void;
  readonly onEdit: (record: T) => void;
  readonly pageFocus: (direction: number) => void;
  readonly records: readonly T[];
  readonly rowFor: (id: number) => LockedHTMLTableRowElement | undefined;
}

export default interface NamedRecordsKeyTypes<T extends NamedRecord> {
  readonly NamedRecordsKeyContext: NamedRecordsKeyContext<T>;
}
