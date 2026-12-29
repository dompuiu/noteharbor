/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-screen-overlays-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type {
  EditingNote,
  PresentationNote,
  ShowcasePreviewItem,
} from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import type { SaveSuccessHandler } from "../lib/note-form";

interface ShowcaseScreenOverlaysProperties {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly collectionNames: Readonly<Record<number, string>>;
  readonly collections?: readonly DomainTypes.Collection[];
  /* jscpd:ignore-start */
  readonly confirmDialog: ReadonlyContent;
  readonly confirmOpen: boolean;
  readonly editingNote: EditingNote | undefined;
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly presentationNotes: readonly PresentationNote[];
  readonly presentIndex: number | undefined;
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
  readonly showcaseName: string;
  readonly showcaseNoteIds: readonly number[];
  readonly showShortcutsHelp: boolean;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  readonly onBrowseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  readonly onCloseNoteEditor: () => void;
  readonly onClosePresentation: () => void;
  readonly onCloseSiblingTray: () => void;
  readonly onGuardNoteEditorExit: (action: () => void) => void;
  readonly onJumpPreview: (position: number) => boolean;
  readonly onMovePreview: (offset: number) => void;
  readonly onNoteDirtyChange: (isDirty: boolean) => void;
  readonly onNoteSaved: SaveSuccessHandler;
  readonly onOpenCurrentImage: (node: DomainTypes.ShowcaseNode) => void;
  readonly onPreviewEnd: () => boolean;
  readonly onPreviewStart: () => boolean;
  readonly onReplaceSibling: (note: DomainTypes.Note) => Promise<void> | void;
  readonly onSelectPreviewSide: (kind: string) => void;
  readonly onSetPresentIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onShowShortcutsHelp: (isShow: boolean) => void;
  readonly onClosePreview: () => void;
}

export default interface ShowcaseScreenOverlaysTypes {
  readonly ShowcaseScreenOverlaysProperties: ShowcaseScreenOverlaysProperties;
}
/* jscpd:ignore-end */
