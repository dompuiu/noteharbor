import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";

interface ConfirmOptions {
  readonly body?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseTableNoteDeletionOptions {
  readonly collectionId: number | undefined;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly landFocusAfterDelete: (focus: {
    readonly rowNoteId: number | undefined;
    readonly emptiesView: boolean;
  }) => void;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    | { readonly removedId: number; readonly landingId: number | undefined }
    | undefined
  >;
  readonly requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  readonly selectedIdSet: Readonly<Set<number>>;
  readonly selectedIds: readonly number[];
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly slideshowNotes: readonly DomainTypes.Note[];
}

export default interface TableNoteDeletionTypes {
  readonly confirmOptions: ConfirmOptions;
  readonly useTableNoteDeletionOptions: UseTableNoteDeletionOptions;
}
