import { type ComponentProps, type JSX, useId } from "react";
import tableFindBarActionsModule from "./table-find-bar-actions";

interface TableFindBarProperties {
  readonly canSearchAll: boolean;
  readonly currentIndex: number;
  readonly filtersActive: boolean;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly matchCount: number;
  readonly onClose: () => void;
  readonly onQueryChange: (query: string) => void;
  readonly onSearchAll: () => void;
  readonly onStep: (direction: number) => void;
  readonly pending: boolean;
  readonly query: string;
}

interface FindActionsProperties {
  readonly model: FindBarModel;
  readonly properties: TableFindBarProperties;
}

interface FindInputProperties {
  readonly model: FindBarModel;
  readonly properties: TableFindBarProperties;
}

interface FindCountOptions {
  readonly currentIndex: number;
  readonly filtersActive: boolean;
  readonly matchCount: number;
  readonly pending: boolean;
  readonly trimmedQuery: string;
}

interface FindCountLabelProperties {
  readonly model: FindBarModel;
}

interface FindSearchAllProperties {
  readonly model: FindBarModel;
  readonly properties: TableFindBarProperties;
}

interface FindBarModel {
  readonly countId: string;
  readonly countText: string;
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly singleMatch: boolean;
  readonly trimmedQuery: string;
}

type FindInputAttributes = Omit<
  ComponentProps<"input">,
  "children" | "className"
>;

// The Table screen's transient find bar. It floats over the current view so
// Opening it never reflows the rows, and it only ever moves a cursor over the
// List — filters, sort, selection and the URL stay exactly where they were.
const { TableFindActions } = tableFindBarActionsModule,
  stepDirection = function stepDirection(isShiftKey: boolean): 1 | -1 {
    if (isShiftKey) {
      return -1;
    }
    return 1;
  },
  createFindKeyDownHandler = function createFindKeyDownHandler(
    properties: TableFindBarProperties,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      if (event.key === "Enter") {
        event.preventDefault();
        properties.onStep(stepDirection(event.shiftKey));
        return;
      }
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      properties.onClose();
    };
  },
  findCountText = function findCountText(options: FindCountOptions): string {
    if (!options.trimmedQuery) {
      return "Type to find";
    }
    if (options.pending) {
      return "Searching…";
    }
    if (options.matchCount > 0) {
      return `${options.currentIndex + 1} of ${options.matchCount}`;
    }
    if (options.filtersActive) {
      return "No matches in this view";
    }
    return "No notes match";
  },
  createQueryChangeHandler = function createQueryChangeHandler(
    onQueryChange: (query: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      onQueryChange(event.target.value);
    };
  },
  createInputReferenceSetter = function createInputReferenceSetter(
    inputReference: TableFindBarProperties["inputRef"],
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      Reflect.set(inputReference, "current", element);
    };
  },
  findInputAttributes = function findInputAttributes(
    properties: FindInputProperties,
  ): FindInputAttributes {
    return {
      "aria-describedby": properties.model.countId,
      "aria-label": "Find notes in this view",
      autoComplete: "off",
      onChange: createQueryChangeHandler(properties.properties.onQueryChange),
      onKeyDown: properties.model.handleKeyDown,
      placeholder: "Find in this view…",
      ref: createInputReferenceSetter(properties.properties.inputRef),
      type: "search",
      value: properties.properties.query,
    };
  },
  FindInput = function FindInput(properties: FindInputProperties): JSX.Element {
    return (
      <input
        {...findInputAttributes(properties)}
        className="table-find-input"
      />
    );
  },
  FindSearchIcon = function FindSearchIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="table-find-icon"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  FindCountLabel = function FindCountLabel({
    model,
  }: FindCountLabelProperties): JSX.Element {
    return (
      <span className="table-find-count" id={model.countId}>
        {model.countText}
      </span>
    );
  },
  isSearchAllVisible = function isSearchAllVisible(
    properties: TableFindBarProperties,
    trimmedQuery: string,
  ): boolean {
    return (
      Boolean(trimmedQuery) &&
      !properties.pending &&
      properties.matchCount === 0 &&
      properties.canSearchAll
    );
  },
  FindSearchAllButton = function FindSearchAllButton({
    model,
    properties,
  }: FindSearchAllProperties): JSX.Element | undefined {
    if (!isSearchAllVisible(properties, model.trimmedQuery)) {
      return undefined;
    }
    return (
      <button
        className="table-find-all"
        onClick={properties.onSearchAll}
        title="Clear the filters and search every note"
        type="button"
      >
        Search all notes
      </button>
    );
  },
  FindActions = function FindActions({
    model,
    properties,
  }: FindActionsProperties): JSX.Element {
    return (
      <TableFindActions
        onClose={properties.onClose}
        onStep={properties.onStep}
        singleMatch={model.singleMatch}
      />
    );
  },
  useFindBarModel = function useFindBarModel(
    properties: TableFindBarProperties,
  ): FindBarModel {
    const countId = useId(),
      trimmedQuery = properties.query.trim();
    return {
      countId,
      countText: findCountText({
        currentIndex: properties.currentIndex,
        filtersActive: properties.filtersActive,
        matchCount: properties.matchCount,
        pending: properties.pending,
        trimmedQuery,
      }),
      handleKeyDown: createFindKeyDownHandler(properties),
      singleMatch: properties.pending || properties.matchCount < 2,
      trimmedQuery,
    };
  },
  TableFindBar = function TableFindBar(
    properties: TableFindBarProperties,
  ): JSX.Element {
    const model = useFindBarModel(properties);
    return (
      <div
        aria-label="Find in this view"
        className="table-find-bar"
        role="search"
      >
        <FindSearchIcon />
        <FindInput model={model} properties={properties} />
        <FindCountLabel model={model} />
        <FindSearchAllButton model={model} properties={properties} />
        <FindActions model={model} properties={properties} />
      </div>
    );
  };

export default TableFindBar;
