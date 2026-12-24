import type {
  PreviewItem,
  PreviewSequenceItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import type slideshowDisplayModule from "./slideshow-display";

interface SlideshowPacedMoves {
  readonly cancelPreviewMove: () => void;
  readonly cancelRoomMove: () => void;
  readonly requestPreviewMove: (move: () => void) => void;
  readonly requestRoomMove: (move: () => void) => void;
  readonly walking: boolean;
}
type SlideshowActions = ReturnType<
  typeof slideshowDisplayModule.createSlideshowActions
>;
type SlideshowDisplayState = ReturnType<
  typeof slideshowDisplayModule.buildSlideshowDisplayState
>;

interface SlideshowFoundation {
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly markPlateFailed: (source: string) => void;
  readonly previewOpenRef: LockedReferenceObject<boolean>;
  readonly previewTriggerRef: LockedReferenceObject<
    LockedHTMLButtonElement | undefined
  >;
  readonly screenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly shellToastRef:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface SlideshowProperties {
  readonly collectionName?: string;
  readonly collectionNames?: Readonly<Record<number, string>>;
  readonly currentIndex: number;
  readonly filterConditions?: readonly DomainTypes.FilterCondition[];
  readonly keyboardDisabled?: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd?: (noteId: number) => void;
  readonly onChangeIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onClose: () => void;
  readonly onCopy?: (message: string) => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJump?: (position: number) => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onClosePreview?: (noteId: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onOpenPreview?: (noteId: number, kind: string) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly perNoteCollection?: boolean;
  readonly previewKind?: string;
  readonly readOnly?: boolean;
}

interface SlideshowNavigation {
  readonly nextNote: DomainTypes.Note | undefined;
  readonly note: DomainTypes.Note;
  readonly noteCollectionName: string;
  readonly previousNote: DomainTypes.Note | undefined;
}

interface SlideshowDisplay {
  readonly announcement: string;
  readonly progressPercent: number;
  readonly title: string;
  readonly walkingCopy: string;
}

interface SlideshowPreviewData {
  readonly displayState: SlideshowDisplayState;
  readonly index: number;
  readonly item: PreviewSequenceItem | undefined;
  readonly items: readonly PreviewItem[];
  readonly sequence: readonly PreviewSequenceItem[];
  readonly total: number;
}

interface SlideshowModel {
  readonly actions: SlideshowActions;
  readonly display: SlideshowDisplay;
  readonly foundation: SlideshowFoundation;
  readonly navigation: SlideshowNavigation;
  readonly paced: SlideshowPacedMoves;
  readonly previewData: SlideshowPreviewData;
  readonly properties: SlideshowProperties;
}

export default interface SlideshowTypes {
  readonly SlideshowProperties: SlideshowProperties;
  readonly SlideshowFoundation: SlideshowFoundation;
  readonly SlideshowPacedMoves: SlideshowPacedMoves;
  readonly SlideshowActions: SlideshowActions;
  readonly SlideshowNavigation: SlideshowNavigation;
  readonly SlideshowDisplay: SlideshowDisplay;
  readonly SlideshowPreviewData: SlideshowPreviewData;
  readonly SlideshowModel: SlideshowModel;
}
