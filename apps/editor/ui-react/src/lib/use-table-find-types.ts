import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface FindBaseState {
  readonly currentId: number | undefined;
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly query: string;
  readonly setCurrentId: Dispatch<SetStateAction<number | undefined>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setQuery: Dispatch<SetStateAction<string>>;
}

interface FindIndices {
  readonly currentIndex: number;
  readonly currentMatchId: number | undefined;
}

interface FindMatchesState {
  readonly canSearchAll: boolean;
  readonly marksByNoteId: Readonly<
    Map<number, Readonly<Record<string, readonly string[]>>>
  >;
  readonly matches: readonly DomainTypes.Note[];
  readonly pending: boolean;
  readonly queryActive: boolean;
}

interface FindOptions {
  readonly hasActiveFilters?: boolean;
  readonly onCloseFocus?: (noteId: number | undefined) => void;
  readonly onSearchAll?: () => void;
}

interface UseTableFindOptions extends FindOptions {
  readonly allRows: readonly DomainTypes.Note[];
  readonly onRevealMatch?: (noteId: number) => void;
  readonly resetKey?: unknown;
  readonly rows: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
}

interface FindControlsScope<Options extends FindOptions = FindOptions> {
  readonly base: FindBaseState;
  readonly indices: FindIndices;
  readonly matches: readonly DomainTypes.Note[];
  readonly matchesState: FindMatchesState;
  readonly options: Options;
}

export default interface TableFindTypes<
  Options extends FindOptions = FindOptions,
> {
  readonly FindBarProperties: TableViewTypes.TableFindBarProperties;
  readonly FindBaseState: FindBaseState;
  readonly FindControlsScope: FindControlsScope<Options>;
  readonly FindIndices: FindIndices;
  readonly FindMatchesState: FindMatchesState;
  readonly FindOptions: FindOptions;
  readonly FindResult: TableViewTypes.TableFindController;
  readonly UseTableFindOptions: UseTableFindOptions;
}
