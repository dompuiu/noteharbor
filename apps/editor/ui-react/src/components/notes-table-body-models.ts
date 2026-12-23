export default interface NotesTableBodyModels {
  readonly bulk: {
    readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly canMove: boolean;
    readonly canMoveSelectionDown: boolean;
    readonly canMoveSelectionUp: boolean;
    readonly canReorder: boolean;
    readonly onClear: () => void;
    readonly onDelete: (reportWorkStarted?: () => void) => void | Promise<void>;
    readonly onLeaveBackward: () => void;
    readonly onLeaveForward: () => void;
    readonly onMove: () => void;
    readonly onMoveSelectionDown: () => void;
    readonly onMoveSelectionUp: () => void;
    readonly onOwnership: () => void;
    readonly onTags: () => void;
    readonly ownershipOpen: boolean;
    readonly ownershipSaving: boolean;
    readonly reorderLoading: boolean;
    readonly selectedCount: number;
    readonly selectionContiguous: boolean;
    readonly tagsOpen: boolean;
    readonly tagsSaving: boolean;
  };
  readonly move: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly currentCollectionId: number | undefined;
    readonly noteIds: readonly number[];
    readonly onClose: () => void;
    readonly onMoved: (destinationId: number, movedCount: number) => void;
    readonly onStayed: (
      message: LockedReactNode | undefined,
      movedIds?: readonly number[],
    ) => void;
  };
  readonly panels: {
    readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly ownershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly onApplyOwnership: (isOwned: boolean) => void | Promise<void>;
    readonly onApplyTags: (change: {
      readonly add: readonly string[];
      readonly remove: readonly string[];
    }) => void | Promise<void>;
    readonly onClearAllTags: (
      tagNames: readonly string[],
    ) => void | Promise<void>;
    readonly onCloseOwnership: () => void;
    readonly onCloseTags: () => void;
    readonly ownershipError: string;
    readonly ownershipOpen: boolean;
    readonly ownershipSaving: boolean;
    readonly selectedNotes: readonly DomainTypes.Note[];
    readonly tagVocabulary: readonly string[];
    readonly tagVocabularyError: string;
    readonly tagVocabularyLoading: boolean;
    readonly tagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly tagsError: string;
    readonly tagsOpen: boolean;
    readonly tagsSaving: boolean;
  };
}
