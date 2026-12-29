/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-note-picker-list-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type DomainTypes from "../types/domain";

type VirtualizerMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

interface VirtualRow {
  readonly index: number;
  readonly start: number;
}

interface PickerList {
  readonly handleListKeyDown: (
    /* jscpd:ignore-start */
    event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: {
    readonly measureElement: VirtualizerMeasureElement;
  };
  readonly thumbPreview:
    | { readonly noteId: number; readonly offsetY: number }
    | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly VirtualRow[];
}

interface ShowcaseNotePickerListProperties {
  readonly addedIds: Readonly<Set<number>>;
  readonly availableCount: number;
  readonly catalogFinder: boolean;
  readonly list: PickerList;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly loadError: string;
  readonly loading: boolean;
  readonly notesCount: number;
  readonly selectedIds: Readonly<Set<number>>;
  readonly visible: readonly DomainTypes.Note[];
  readonly onHidePreview: (noteId: number) => void;
  readonly onSetActiveRow: (noteId?: number) => void;
  readonly onShowPreview: (noteId: number) => void;
  readonly onToggle: (noteId: number) => void;
}

interface PickerRowsOptions {
  readonly list: PickerList;
  readonly row: (note: DomainTypes.Note) => ReadonlyContent;
  /* jscpd:ignore-end */
  readonly visible: readonly DomainTypes.Note[];
}

interface PickerEmptyOptions {
  readonly availableCount: number;
  readonly loadError: string;
  readonly loading: boolean;
  readonly notesCount: number;
  readonly visibleCount: number;
}

interface VirtualPickerRowProperties {
  readonly list: PickerList;
  readonly note: DomainTypes.Note;
  readonly row: (note: DomainTypes.Note) => ReadonlyContent;
  readonly virtualRow: VirtualRow;
}

interface PlainPickerRowProperties {
  readonly list: PickerList;
  readonly note: DomainTypes.Note;
  readonly row: (note: DomainTypes.Note) => ReadonlyContent;
}

interface NotePickerRowProperties {
  readonly note: DomainTypes.Note;
  readonly properties: ShowcaseNotePickerListProperties;
}

interface PickerListProperties {
  readonly properties: ShowcaseNotePickerListProperties;
}

export default interface ShowcaseNotePickerListTypes {
  readonly VirtualRow: VirtualRow;
  readonly PickerList: PickerList;
  readonly ShowcaseNotePickerListProperties: ShowcaseNotePickerListProperties;
  readonly PickerRowsOptions: PickerRowsOptions;
  readonly PickerEmptyOptions: PickerEmptyOptions;
  readonly VirtualPickerRowProperties: VirtualPickerRowProperties;
  readonly PlainPickerRowProperties: PlainPickerRowProperties;
  readonly NotePickerRowProperties: NotePickerRowProperties;
  readonly PickerListProperties: PickerListProperties;
}
