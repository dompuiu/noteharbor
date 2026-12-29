/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-note-picker-body-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type { TableFilterBarHandle } from "./table-filter-bar";

interface PickerSelectionView {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly selectedIds: Readonly<Set<number>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

type PickerListMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

interface PickerListState {
  readonly focusFirstRow: () => void;
  readonly handleListKeyDown: (
    event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: {
    readonly measureElement: PickerListMeasureElement;
  };
  readonly scrollbarWidth: number;
  readonly setActiveRow: (noteId?: number) => void;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreview:
    | { readonly noteId: number; readonly offsetY: number }
    | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly {
    readonly index: number;
    readonly start: number;
  }[];
}

interface ShowcaseNotePickerBodyProperties {
  readonly add: (isCloseAfter: boolean) => Promise<void>;
  readonly addError: string;
  readonly addedIds: Readonly<Set<number>>;
  readonly availableNotes: readonly DomainTypes.Note[];
  readonly busy: boolean;
  readonly catalogFinder: boolean;
  readonly catalogRule: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly list: PickerListState;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly loadError: string;
  readonly loading: boolean;
  readonly mode: string;
  readonly notice: string;
  readonly notes: readonly DomainTypes.Note[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selection: PickerSelectionView;
  readonly singleSelect: boolean;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string;
  readonly tagNames: readonly string[];
  readonly visible: readonly DomainTypes.Note[];
  readonly onClose: () => void;
  readonly onConditionsChange: Setter<readonly DomainTypes.FilterCondition[]>;
  /* jscpd:ignore-end */
  readonly onModeChange?: (mode: string) => void;
  readonly onToggleSort: (key: string) => void;
}

export default interface ShowcaseNotePickerBodyTypes {
  readonly PickerSelectionView: PickerSelectionView;
  readonly PickerListState: PickerListState;
  readonly ShowcaseNotePickerBodyProperties: ShowcaseNotePickerBodyProperties;
}
