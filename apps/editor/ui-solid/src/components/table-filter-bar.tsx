/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Filter bar owns draft state, chip editing, tag suggestions, commit mode and its own key handling. */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from "solid-js";
import { type JSX, Portal } from "@solidjs/web";
import tableFilterChipsModule, {
  type FilterChipUnit,
} from "../lib/table-filter-chips";
import AnchoredPopover from "./anchored-popover";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import ChipRemoveButton from "./chip-remove-button";
import type DomainTypes from "../types/domain";
import FilterFieldMenu from "./filter-field-menu";
import HighlightMatch from "./highlight-match";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import ariaBoolean from "../lib/aria";
import decorativeSvgReference from "../lib/svg-a11y";
import domTypeGuards from "../lib/dom-guards";
import reactiveModule from "../lib/reactive";
import scrollIntoViewIfSupported from "../lib/scroll-into-view";
import tableColumnsModule from "../lib/table-columns";
import tableFiltersModule from "../lib/table-filters";
import tagsFieldHelpersModule from "./tags-field-helpers";

interface TableFilterBarHandle {
  readonly focus: () => void;
  readonly reset: () => void;
}

interface TableFilterBarProperties {
  readonly availableWidth?: number;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly handleReference?: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly hasRows: boolean;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onEscape?: () => void;
  readonly onFirstRow?: () => void;
  readonly popoverClassName?: string;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly tagNames: readonly string[];
}

interface TagSuggestionPosition {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

const { filterChipUnits, computeFilterChipPlan } = tableFilterChipsModule,
  { defaultFilterField, filterFieldLabel, filterPlaceholderFor } =
    tableFiltersModule,
  { rankTagSuggestions } = tagsFieldHelpersModule,
  { tagsColumnKey } = tableColumnsModule,
  { createDomId } = reactiveModule,
  MODE_KEY = "noteharbor.filterCommitMode",
  TAG_LIST_ID = "table-filter-tag-suggestions",
  TAG_DROPDOWN_GAP = 6,
  TAG_DROPDOWN_MIN_WIDTH = 220,
  filterFieldNames: readonly DomainTypes.FilterField[] = [
    "all",
    "collection_name",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ],
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return (filterFieldNames as readonly string[]).includes(value);
  },
  asField = function asField(value: string): DomainTypes.FilterField {
    if (isFilterField(value)) {
      return value;
    }
    return defaultFilterField;
  },
  storedMode = function storedMode(): string | undefined {
    return localStorage.getItem(MODE_KEY) ?? undefined;
  },
  readStoredMode = function readStoredMode(): string | undefined {
    try {
      return storedMode();
    } catch {
      return undefined;
    }
  },
  loadMode = function loadMode(): "replace" | "add" {
    let mode: "replace" | "add" = "replace";
    if (readStoredMode() === "add") {
      mode = "add";
    }
    return mode;
  },
  saveMode = function saveMode(mode: "replace" | "add"): void {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Storage is optional; the in-memory mode keeps working.
    }
  },
  nextMode = function nextMode(mode: "replace" | "add"): "replace" | "add" {
    if (mode === "add") {
      return "replace";
    }
    return "add";
  },
  modeLabel = function modeLabel(mode: "replace" | "add"): string {
    if (mode === "add") {
      return "Add";
    }
    return "Replace";
  },
  modeTitle = function modeTitle(mode: "replace" | "add"): string {
    const other = modeLabel(nextMode(mode)),
      current = modeLabel(mode);
    return `Click or Shift+Enter to switch to ${other} (currently ${current})`;
  },
  parseEdited = function parseEdited(raw: string): {
    negated: boolean;
    value: string;
  } {
    const trimmed = raw.trim();
    if (trimmed.startsWith("!")) {
      return { negated: true, value: trimmed.slice(1).trim() };
    }
    return { negated: false, value: trimmed };
  },
  applyCommitConditions = function applyCommitConditions(
    current: readonly DomainTypes.FilterCondition[],
    incoming: readonly DomainTypes.FilterCondition[],
    mode: "replace" | "add",
  ): readonly DomainTypes.FilterCondition[] {
    return tableFiltersModule.commitConditions(current, incoming, mode);
  },
  commitUpdater = function commitUpdater(
    conditions: readonly DomainTypes.FilterCondition[],
    mode: "replace" | "add",
  ): TableViewTypes.ConditionsUpdater {
    return (current) => applyCommitConditions(current, conditions, mode);
  },
  applyConditionEdit = function applyConditionEdit(
    conditions: readonly DomainTypes.FilterCondition[],
    id: string,
    raw: string,
  ): readonly DomainTypes.FilterCondition[] {
    if (raw.length === 0) {
      return conditions.filter((condition) => condition.id !== id);
    }
    const parsed = parseEdited(raw);
    return conditions.map((condition) => {
      if (condition.id !== id) {
        return condition;
      }
      return { ...condition, negated: parsed.negated, value: parsed.value };
    });
  },
  nextTagIndex = function nextTagIndex(
    key: string,
    current: number,
    length: number,
  ): number {
    if (key === "ArrowDown") {
      return (current + 1 + length) % length;
    }
    if (current <= 0) {
      return length - 1;
    }
    return current - 1;
  },
  isTagArrowKey = function isTagArrowKey(key: string): boolean {
    return key === "ArrowDown" || key === "ArrowUp";
  },
  fieldOption = function fieldOption(column: DomainTypes.TableColumn): {
    readonly key: string;
    readonly label: string;
  } {
    return { key: column.key, label: filterFieldLabel(asField(column.key)) };
  },
  pluralSuffix = function pluralSuffix(count: number): string {
    if (count === 1) {
      return "";
    }
    return "s";
  },
  negationMark = function negationMark(isNegated: boolean): string {
    if (isNegated) {
      return "!";
    }
    return "";
  },
  negationText = function negationText(isNegated: boolean): string {
    if (isNegated) {
      return "not ";
    }
    return "";
  },
  popoverClass = function popoverClass(base: string, extra: string): string {
    if (extra.length > 0) {
      return `${base} ${extra}`;
    }
    return base;
  },
  pixelValue = function pixelValue(value: number): string {
    return `${String(value)}px`;
  },
  tagSuggestionPosition = function tagSuggestionPosition(
    input: LockedHTMLInputElement,
  ): TagSuggestionPosition {
    const bounds = input.getBoundingClientRect();
    return {
      left: bounds.left,
      top: bounds.bottom + TAG_DROPDOWN_GAP,
      width: Math.max(bounds.width, TAG_DROPDOWN_MIN_WIDTH),
    };
  },
  createResizeObserver = function createResizeObserver(
    onMove: () => void,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    return new ResizeObserver(onMove);
  },
  createIntersectionObserver = function createIntersectionObserver(
    onMove: () => void,
  ): IntersectionObserver | undefined {
    if (typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    return new IntersectionObserver(onMove);
  },
  listAutocompleteFor = function listAutocompleteFor(
    field: DomainTypes.FilterField,
  ): "list" | undefined {
    if (field === tagsColumnKey) {
      return "list";
    }
    return undefined;
  },
  tagListControls = function tagListControls(
    isVisible: boolean,
  ): string | undefined {
    if (isVisible) {
      return TAG_LIST_ID;
    }
    return undefined;
  },
  SearchIcon = function SearchIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="table-search-icon"
        fill="none"
        ref={decorativeSvgReference}
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.9"
        viewBox="0 0 24 24"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  ModeIcon = function ModeIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="table-filter-mode-icon"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="1.6"
        viewBox="0 0 12 12"
      >
        <path d="M1 4h8.5L7.5 2M11 8H2.5L4.5 10" />
      </svg>
    );
  },
  FilterChip = function FilterChip(properties: {
    readonly condition: DomainTypes.FilterCondition;
    readonly editResetToken: number;
    readonly filterInputId: string;
    readonly groupIndex: number;
    readonly index: number;
    readonly label: string;
    readonly onCommitEdit: (id: string, raw: string) => void;
    readonly onRemove: (id: string) => void;
  }): JSX.Element {
    const [editing, setEditing] = createSignal(false),
      [draft, setDraft] = createSignal(""),
      finish = function finish(): void {
        const raw = draft().trim();
        setEditing(false);
        setDraft("");
        properties.onCommitEdit(properties.condition.id, raw);
      },
      start = function start(): void {
        const prefix = negationMark(properties.condition.negated);
        setDraft(`${prefix}${properties.condition.value}`);
        setEditing(true);
      },
      lead = (): JSX.Element => {
        if (properties.index > 0) {
          return <span class="table-filter-or">or</span>;
        }
        return <span class="table-filter-facet-label">{properties.label}</span>;
      };
    let previousResetToken = 0;
    createEffect(
      () => properties.editResetToken,
      (token) => {
        if (token === previousResetToken) {
          return;
        }
        previousResetToken = token;
        setEditing(false);
        setDraft("");
      },
    );
    return (
      <span class="table-filter-unit">
        <Show when={properties.groupIndex > 0 && properties.index === 0}>
          <span class="table-filter-and">and</span>
        </Show>
        {lead()}
        <span
          class={[
            "table-filter-chip",
            { "table-filter-chip--negated": properties.condition.negated },
          ]}
        >
          <Show
            when={editing()}
            fallback={
              <>
                <button
                  aria-label={`Edit ${properties.label} filter ${properties.condition.value}`}
                  class="table-filter-chip-value"
                  onClick={start}
                  title={`Edit ${properties.label} filter: ${properties.condition.value}`}
                  type="button"
                >
                  {negationMark(properties.condition.negated)}
                  {properties.condition.value}
                </button>
                <ChipRemoveButton
                  label={`Remove ${properties.label} ${negationText(properties.condition.negated)}${properties.condition.value}`}
                  onClick={(): void => {
                    properties.onRemove(properties.condition.id);
                  }}
                />
              </>
            }
          >
            <input
              aria-label={`Edit ${properties.label} filter`}
              autofocus
              class="table-filter-chip-input"
              id={`${properties.filterInputId}-value`}
              name="filter value"
              onBlur={finish}
              onFocus={(event): void => {
                event.currentTarget.select();
              }}
              onInput={(event): void => {
                setDraft(event.currentTarget.value);
              }}
              onKeyDown={(event): void => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  finish();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setEditing(false);
                  setDraft("");
                }
              }}
              type="text"
              value={draft()}
            />
          </Show>
        </span>
      </span>
    );
  },
  HiddenChipsButton = function HiddenChipsButton(properties: {
    readonly editResetToken: number;
    readonly filterInputId: string;
    readonly hidden: readonly FilterChipUnit[];
    readonly onCommitEdit: (id: string, raw: string) => void;
    readonly onRemove: (id: string) => void;
    readonly popoverClassName: string;
  }): JSX.Element {
    const count = (): number => properties.hidden.length,
      renderChip = function renderChip(chip: FilterChipUnit): JSX.Element {
        return (
          <FilterChip
            condition={chip.condition}
            editResetToken={properties.editResetToken}
            filterInputId={properties.filterInputId}
            groupIndex={chip.groupIndex}
            index={chip.index}
            label={chip.label}
            onCommitEdit={properties.onCommitEdit}
            onRemove={properties.onRemove}
          />
        );
      },
      renderTrigger = function renderTrigger(
        arguments_: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"],
      ): JSX.Element {
        return (
          <button
            {...arguments_.triggerProps}
            aria-label={`+${String(count())} more filter${pluralSuffix(count())}`}
            class={[
              "table-filter-more",
              { "table-filter-more--open": arguments_.open() },
            ]}
            title={`Show the other ${String(count())} filter${pluralSuffix(count())}`}
            type="button"
          >
            +{count()}
          </button>
        );
      };
    return (
      <AnchoredPopover
        initialFocus={(panel) =>
          panel.querySelector("button:not([disabled])") ?? undefined
        }
        panelClass={popoverClass(
          "table-filter-chips--popover",
          properties.popoverClassName,
        )}
        panelLabel="More filters"
        renderTrigger={renderTrigger}
      >
        {() => <For each={properties.hidden}>{(chip) => renderChip(chip)}</For>}
      </AnchoredPopover>
    );
  },
  TableFilterBar = function TableFilterBar(
    properties: TableFilterBarProperties,
  ): JSX.Element {
    const filterInputId = createDomId("filter"),
      fallbackField = properties.defaultField ?? defaultFilterField,
      [filterField, setFilterField] =
        createSignal<DomainTypes.FilterField>(fallbackField),
      [filterDraft, setFilterDraft] = createSignal(""),
      [rangeRefused, setRangeRefused] = createSignal(false),
      [commitMode, setCommitMode] = createSignal<"replace" | "add">(loadMode()),
      [modeAnnouncement, setModeAnnouncement] = createSignal(""),
      [tagOpen, setTagOpen] = createSignal(false),
      [tagIndex, setTagIndex] = createSignal(-1),
      [tagPosition, setTagPosition] = createSignal<
        TagSuggestionPosition | undefined
      >(),
      [editResetToken, setEditResetToken] = createSignal(0),
      searchInputReference: LockedReferenceObject<
        LockedHTMLInputElement | undefined
      > = {
        current: undefined,
      },
      fieldReference: LockedReferenceObject<LockedHTMLDivElement | undefined> =
        {
          current: undefined,
        },
      tagListReference: LockedReferenceObject<
        LockedHTMLDivElement | undefined
      > = {
        current: undefined,
      },
      tagMatches = createMemo<readonly string[]>(() => {
        if (filterField() !== tagsColumnKey) {
          return [];
        }
        return rankTagSuggestions({
          allTags: properties.tagNames,
          chosenKeys: new Set<string>(),
          rawQuery: filterDraft(),
        });
      }),
      isTagListVisible = function isTagListVisible(): boolean {
        return (
          filterField() === tagsColumnKey &&
          tagOpen() &&
          tagPosition() !== undefined
        );
      },
      closeTags = function closeTags(): void {
        setTagOpen(false);
        setTagIndex(-1);
      },
      selectField = function selectField(key: string): void {
        setFilterField(asField(key));
        closeTags();
        searchInputReference.current?.focus();
      },
      openTagsOnDown = function openTagsOnDown(
        key: string,
        matches: readonly string[],
      ): void {
        if (key !== "ArrowDown" || matches.length === 0) {
          return;
        }
        setTagOpen(true);
        setTagIndex(0);
      },
      moveTagSelection = function moveTagSelection(key: string): void {
        const matches = tagMatches();
        if (!tagOpen()) {
          openTagsOnDown(key, matches);
          return;
        }
        if (matches.length === 0) {
          closeTags();
          return;
        }
        setTagIndex(nextTagIndex(key, tagIndex(), matches.length));
      },
      doesHandleTagArrows = function doesHandleTagArrows(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (
          filterField() !== tagsColumnKey ||
          event.shiftKey ||
          !isTagArrowKey(event.key)
        ) {
          return false;
        }
        event.preventDefault();
        moveTagSelection(event.key);
        return true;
      },
      commitDraft = function commitDraft(raw = filterDraft()): void {
        const parsed = tableFiltersModule.parseFilterInput(filterField(), raw);
        if (parsed.tooWide) {
          setRangeRefused(true);
          return;
        }
        setRangeRefused(false);
        if (parsed.conditions.length === 0) {
          return;
        }
        properties.onConditionsChange(
          commitUpdater(parsed.conditions, commitMode()),
        );
        setFilterDraft("");
        closeTags();
      },
      toggleMode = function toggleMode(): void {
        const mode = nextMode(commitMode());
        setCommitMode(mode);
        saveMode(mode);
        setModeAnnouncement(`Commit mode: ${modeLabel(mode)}`);
        searchInputReference.current?.focus();
      },
      handOffRows = function handOffRows(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        event.preventDefault();
        if (properties.hasRows) {
          properties.onFirstRow?.();
          return;
        }
        searchInputReference.current?.blur();
      },
      commitEnteredTag = function commitEnteredTag(): void {
        if (filterField() === tagsColumnKey && tagOpen() && tagIndex() >= 0) {
          const picked = tagMatches()[tagIndex()];
          if (picked) {
            commitDraft(picked);
            searchInputReference.current?.focus();
            return;
          }
        }
        commitDraft();
      },
      doesHandleEnterKey = function doesHandleEnterKey(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (event.key !== "Enter") {
          return false;
        }
        event.preventDefault();
        if (event.shiftKey) {
          if (!event.repeat) {
            toggleMode();
          }
          return true;
        }
        commitEnteredTag();
        return true;
      },
      doesCloseTagsOnEscape = function doesCloseTagsOnEscape(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (!isTagListVisible() || tagMatches().length === 0) {
          return false;
        }
        event.stopPropagation();
        closeTags();
        return true;
      },
      handleEscapeCallback = function handleEscapeCallback(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        event.preventDefault();
        event.stopPropagation();
        properties.onEscape?.();
      },
      doesHandleEscapeKey = function doesHandleEscapeKey(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (event.key !== "Escape") {
          return false;
        }
        if (doesCloseTagsOnEscape(event)) {
          return true;
        }
        if (properties.onEscape !== undefined) {
          handleEscapeCallback(event);
          return true;
        }
        event.stopPropagation();
        handOffRows(event);
        return true;
      },
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (
          doesHandleTagArrows(event) ||
          doesHandleEnterKey(event) ||
          doesHandleEscapeKey(event)
        ) {
          return;
        }
        if (event.key === "ArrowDown" && !event.shiftKey) {
          handOffRows(event);
        }
      },
      removeCondition = function removeCondition(id: string): void {
        properties.onConditionsChange((current) =>
          current.filter((condition) => condition.id !== id),
        );
      },
      commitEdit = function commitEdit(id: string, raw: string): void {
        properties.onConditionsChange((current) =>
          applyConditionEdit(current, id, raw),
        );
      },
      reset = function reset(): void {
        setFilterDraft("");
        setRangeRefused(false);
        setEditResetToken((token) => token + 1);
        setFilterField(fallbackField);
        closeTags();
      },
      handle: TableFilterBarHandle = {
        focus: function focus(): void {
          searchInputReference.current?.focus();
        },
        reset,
      },
      chipUnits = createMemo(() => filterChipUnits(properties.conditions)),
      chipPlan = createMemo(() =>
        computeFilterChipPlan(chipUnits(), properties.availableWidth ?? 0),
      ),
      visibleUnits = createMemo(() => {
        const plan = chipPlan();
        return chipUnits().slice(0, plan.visibleCount);
      }),
      hiddenUnits = createMemo(() => {
        const plan = chipPlan();
        return chipUnits().slice(plan.visibleCount);
      }),
      fieldOptions = createMemo(() => {
        const options = [
          { key: "all", label: filterFieldLabel("all") },
          ...properties.searchColumns.map(fieldOption),
        ];
        return options;
      }),
      tagDropdownStyle = createMemo((): JSX.CSSProperties => {
        const position = tagPosition();
        if (position === undefined) {
          return {};
        }
        return {
          left: pixelValue(position.left),
          top: pixelValue(position.top),
          width: pixelValue(position.width),
        };
      }),
      outsideClick = function outsideClick(event: MouseEvent): void {
        const { target } = event;
        if (!(target instanceof Node)) {
          return;
        }
        if (
          fieldReference.current?.contains(target) !== true &&
          tagListReference.current?.contains(target) !== true
        ) {
          closeTags();
        }
      };

    createEffect(
      () => properties.handleReference,
      (handleReference) => {
        if (handleReference) {
          handleReference.current = handle;
        }
      },
    );

    createEffect(
      (): { readonly input: LockedHTMLInputElement } | undefined => {
        if (filterField() !== tagsColumnKey || !tagOpen()) {
          return undefined;
        }
        const input = searchInputReference.current;
        if (input === undefined) {
          return undefined;
        }
        return { input };
      },
      (target): (() => void) | undefined => {
        if (target === undefined) {
          setTagPosition(undefined);
          return undefined;
        }
        const update = function update(): void {
            setTagPosition(tagSuggestionPosition(target.input));
          },
          resizeObserver = createResizeObserver(update),
          intersectionObserver = createIntersectionObserver(update);
        update();
        resizeObserver?.observe(document.documentElement);
        intersectionObserver?.observe(
          domTypeGuards.requireElement(target.input),
        );
        return (): void => {
          resizeObserver?.disconnect();
          intersectionObserver?.disconnect();
        };
      },
    );

    onSettled((): (() => void) => {
      document.addEventListener("mousedown", outsideClick);
      return (): void => {
        document.removeEventListener("mousedown", outsideClick);
      };
    });

    createEffect(
      (): DomainTypes.FilterField | undefined => {
        const key = filterField();
        if (key === "all" || key === fallbackField) {
          return undefined;
        }
        if (properties.searchColumns.every((column) => column.key !== key)) {
          return fallbackField;
        }
        return undefined;
      },
      (nextField) => {
        if (nextField !== undefined) {
          setFilterField(nextField);
        }
      },
    );

    return (
      <>
        <div
          class="table-search table-search--scoped"
          ref={(element: LockedHTMLDivElement | null): void => {
            fieldReference.current = element ?? undefined;
          }}
        >
          <SearchIcon />
          <FilterFieldMenu
            onChange={selectField}
            options={fieldOptions()}
            popoverClassName={properties.popoverClassName}
            value={filterField()}
          />
          <span aria-hidden="true" class="table-search-divider" />
          <input
            aria-autocomplete={listAutocompleteFor(filterField())}
            aria-controls={tagListControls(isTagListVisible())}
            aria-label={`Filter ${filterFieldLabel(filterField())}`}
            autocomplete="off"
            class="table-search-input"
            id={filterInputId}
            name="filter"
            onBlur={(): void => {
              if (filterField() === tagsColumnKey) {
                closeTags();
              }
            }}
            onInput={(event): void => {
              setFilterDraft(event.currentTarget.value);
              setRangeRefused(false);
              if (filterField() !== tagsColumnKey) {
                return;
              }

              setTagOpen(true);
              setTagIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder={filterPlaceholderFor(filterField())}
            ref={(element: LockedHTMLInputElement | null): void => {
              searchInputReference.current = element ?? undefined;
            }}
            type="search"
            value={filterDraft()}
          />
          <Show when={filterField() === tagsColumnKey}>
            <TagSuggestionsToggle
              controlsId={TAG_LIST_ID}
              expanded={isTagListVisible()}
              extraClass="table-filter-tags-toggle"
              onClick={(): void => {
                if (tagOpen()) {
                  closeTags();
                } else {
                  setTagOpen(true);
                }
                searchInputReference.current?.focus();
              }}
              strokeWidth={2.4}
            />
          </Show>
          <Show
            when={!(rangeRefused() || !filterDraft().trim())}
            fallback={
              <Show
                when={rangeRefused()}
                fallback={
                  <>
                    <button
                      aria-label={`Switch commit mode to ${modeLabel(nextMode(commitMode()))} (currently ${modeLabel(commitMode())})`}
                      class="table-filter-mode"
                      onClick={toggleMode}
                      onMouseDown={(event): void => {
                        event.preventDefault();
                      }}
                      title={modeTitle(commitMode())}
                      type="button"
                    >
                      <ModeIcon />
                      {commitMode()}
                    </button>
                    <kbd class="table-search-hint">/</kbd>
                  </>
                }
              >
                <span class="table-filter-note" role="status">
                  Up to {String(tableFiltersModule.maxRangeValues)} values per
                  range
                </span>
              </Show>
            }
          >
            <span class="table-filter-enter">
              <kbd class="table-search-hint">⏎</kbd> {commitMode()}
              <span aria-hidden="true">·</span>
              <button
                aria-label={`Flip: switch commit mode to ${modeLabel(nextMode(commitMode()))} (currently ${modeLabel(commitMode())})`}
                class="table-filter-mode"
                onClick={toggleMode}
                onMouseDown={(event): void => {
                  event.preventDefault();
                }}
                title={modeTitle(commitMode())}
                type="button"
              >
                flip
              </button>
              <kbd class="table-search-hint">⇧⏎</kbd>
            </span>
          </Show>
        </div>
        <p
          aria-atomic="true"
          aria-live="polite"
          class="table-filter-mode-announcer"
        >
          {modeAnnouncement()}
        </p>
        <Show when={isTagListVisible()}>
          <Portal mount={document.body}>
            <div
              aria-label="Tag suggestions"
              class={popoverClass(
                "tags-filter-dropdown",
                properties.popoverClassName ?? "",
              )}
              id={TAG_LIST_ID}
              ref={(element: LockedHTMLDivElement | null): void => {
                tagListReference.current = element ?? undefined;
              }}
              role="listbox"
              style={tagDropdownStyle()}
            >
              <For each={tagMatches()}>
                {(tag, index) => {
                  const optionState: {
                      element?: LockedHTMLButtonElement;
                    } = {},
                    isHighlighted = (): boolean => index() === tagIndex(),
                    tagOption = (
                      <button
                        aria-selected={ariaBoolean(isHighlighted())}
                        class={[
                          "tags-filter-option",
                          { "is-highlighted": isHighlighted() },
                        ]}
                        onClick={(): void => {
                          commitDraft(tag);
                          searchInputReference.current?.focus();
                        }}
                        onMouseDown={(event): void => {
                          event.preventDefault();
                        }}
                        onMouseEnter={(): void => {
                          setTagIndex(index());
                        }}
                        ref={(
                          element: LockedHTMLButtonElement | null,
                        ): void => {
                          optionState.element = element ?? undefined;
                        }}
                        role="option"
                        type="button"
                      >
                        <HighlightMatch
                          query={filterDraft().trim()}
                          text={tag}
                        />
                      </button>
                    );
                  createEffect(isHighlighted, (highlighted) => {
                    if (highlighted) {
                      scrollIntoViewIfSupported(optionState.element, {
                        block: "nearest",
                      });
                    }
                  });
                  return tagOption;
                }}
              </For>
              <Show when={tagMatches().length === 0}>
                <div
                  class="muted"
                  style={{ "font-size": "0.82rem", padding: "6px 8px" }}
                >
                  No matching tags.
                </div>
              </Show>
            </div>
          </Portal>
        </Show>
        <Show
          when={chipUnits().length > 0}
          fallback={
            <p class="table-filter-hint">
              <Show
                when={commitMode() === "add"}
                fallback={<span>New values replace every filter</span>}
              >
                <span>
                  Pick a field, type, press <kbd>⏎</kbd>. Same field ORs,
                  different fields AND.
                </span>
              </Show>
            </p>
          }
        >
          <div class="table-filter-chips">
            <For each={visibleUnits()}>
              {(chip) => {
                const chipRow = (
                  <FilterChip
                    condition={chip.condition}
                    editResetToken={editResetToken()}
                    filterInputId={filterInputId}
                    groupIndex={chip.groupIndex}
                    index={chip.index}
                    label={chip.label}
                    onCommitEdit={commitEdit}
                    onRemove={removeCondition}
                  />
                );
                return chipRow;
              }}
            </For>
            <Show when={hiddenUnits().length > 0}>
              <HiddenChipsButton
                editResetToken={editResetToken()}
                filterInputId={filterInputId}
                hidden={hiddenUnits()}
                onCommitEdit={commitEdit}
                onRemove={removeCondition}
                popoverClassName={properties.popoverClassName ?? ""}
              />
            </Show>
            <button
              class="table-filter-clear-all"
              onClick={(): void => {
                properties.onConditionsChange([]);
              }}
              type="button"
            >
              Clear all
            </button>
          </div>
        </Show>
      </>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TableFilterBarHandle };
export default TableFilterBar;
