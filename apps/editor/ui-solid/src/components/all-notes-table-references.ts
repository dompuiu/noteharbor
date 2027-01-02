import { type Accessor, createSignal } from "solid-js";
import NullableReference from "../lib/nullable-reference";
import type { TableFilterBarHandle } from "./table-filter-bar";
import type TableViewTypes from "../types/table-view";

interface AllNotesTableReferences {
  readonly dragStateReference: Readonly<
    LockedReferenceObject<TableViewTypes.DragState>
  >;
  readonly filterBarReference: Readonly<
    LockedReferenceObject<TableFilterBarHandle | null>
  >;
  readonly focusAnchorReference: Readonly<
    LockedReferenceObject<LockedHTMLElement | null>
  >;
  readonly lastRowFocusNoteIdReference: Readonly<
    LockedReferenceObject<number | undefined>
  >;
  readonly mouseFocusSuppressReference: Readonly<
    LockedReferenceObject<boolean>
  >;
  readonly previousSlideshowActiveReference: Readonly<
    LockedReferenceObject<boolean>
  >;
  readonly selectAllReference: Readonly<
    LockedReferenceObject<LockedHTMLInputElement | null>
  >;
  readonly shellReference: Readonly<
    LockedReferenceObject<LockedHTMLDivElement | null>
  >;
}

interface ShortcutsHelpState {
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
  readonly showShortcutsHelp: Accessor<boolean>;
}

const createFilterReferences = function createFilterReferences(): Pick<
    AllNotesTableReferences,
    | "filterBarReference"
    | "focusAnchorReference"
    | "selectAllReference"
    | "shellReference"
  > {
    const filterBarReference = new NullableReference<TableFilterBarHandle>(),
      focusAnchorReference = new NullableReference<LockedHTMLElement>(),
      selectAllReference = new NullableReference<LockedHTMLInputElement>(),
      shellReference = new NullableReference<LockedHTMLDivElement>();
    return {
      filterBarReference,
      focusAnchorReference,
      selectAllReference,
      shellReference,
    };
  },
  createStateReferences = function createStateReferences(
    wasSlideshowActive: boolean,
  ): Pick<
    AllNotesTableReferences,
    | "dragStateReference"
    | "lastRowFocusNoteIdReference"
    | "mouseFocusSuppressReference"
    | "previousSlideshowActiveReference"
  > {
    return {
      dragStateReference: {
        current: { draggedNoteId: undefined, dropTarget: undefined },
      },
      lastRowFocusNoteIdReference: { current: undefined },
      mouseFocusSuppressReference: { current: false },
      previousSlideshowActiveReference: { current: wasSlideshowActive },
    };
  },
  createAllNotesTableReferences = function createAllNotesTableReferences(
    wasSlideshowActive: boolean,
  ): AllNotesTableReferences {
    return {
      ...createFilterReferences(),
      ...createStateReferences(wasSlideshowActive),
    };
  },
  createShortcutsHelpState =
    function createShortcutsHelpState(): ShortcutsHelpState {
      const [showShortcutsHelp, setShowShortcutsHelpSignal] =
        createSignal(false);
      return {
        setShowShortcutsHelp: (isOpen): void => {
          setShowShortcutsHelpSignal(isOpen);
        },
        showShortcutsHelp,
      };
    },
  allNotesTableReferencesModule = {
    createAllNotesTableReferences,
    createShortcutsHelpState,
  };

export default allNotesTableReferencesModule;
