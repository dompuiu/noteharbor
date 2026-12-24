import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

interface FocusRequestOptions {
  readonly after?: () => void;
  readonly pinToTop?: boolean;
  readonly selector?: string;
}

interface PendingFocus {
  readonly after?: () => void;
  readonly noteId: number;
  readonly pinToTop: boolean;
  readonly selector: string | undefined;
}

interface TableCursorFocusContext {
  readonly focusedRowIdReference: LockedReferenceObject<number | undefined>;
  readonly lastActiveNoteIdReference: LockedReferenceObject<number | undefined>;
  readonly navigationRows: readonly DomainTypes.Note[];
  readonly pendingFocusReference: LockedReferenceObject<
    PendingFocus | undefined
  >;
  readonly rowElementMapReference: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly rowVirtualizer: {
    readonly scrollToIndex: (
      index: number,
      options?: Readonly<{ readonly align: "start" | "auto" }>,
    ) => void;
  };
  readonly scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
}

export default interface TableCursorFocusTypes {
  readonly FocusRequestOptions: FocusRequestOptions;
  readonly TableCursorFocusContext: TableCursorFocusContext;
}
