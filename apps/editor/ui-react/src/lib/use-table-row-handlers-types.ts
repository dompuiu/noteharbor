import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

interface RowHandlerOptions {
  readonly applyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
  readonly handleRowReorder: (noteId: number, direction: number) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openMoveForNote: (noteId: number) => void;
  readonly openSlideshow: (noteId?: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null,
  ) => void;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
  readonly showThumbPreview: (noteId: number) => void;
  readonly toggleNote: (noteId: number) => void;
}

interface UseTableRowHandlersOptions extends RowHandlerOptions {
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
}

export default interface TableRowHandlerTypes {
  readonly RowHandlerOptions: RowHandlerOptions;
  readonly UseTableRowHandlersOptions: UseTableRowHandlersOptions;
}
