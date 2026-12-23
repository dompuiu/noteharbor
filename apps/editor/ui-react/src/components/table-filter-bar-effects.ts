import { useEffect, useImperativeHandle, useState } from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import domTypeGuards from "../lib/dom-guards";
import tableColumnsModule from "../lib/table-columns";

type FilterBarState = TableFilterBarTypes["filterBarState"];
type TableFilterBarHandle = TableFilterBarTypes["tableFilterBarHandle"];

interface FilterBarEffectsOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly ref: LockedForwardedReference<TableFilterBarHandle>;
  readonly state: FilterBarState;
  readonly tagListVisible: boolean;
}

interface GuardVisibleFilterFieldOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly state: FilterBarState;
}

interface UseFilterBarReferenceHandleOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly ref: LockedForwardedReference<TableFilterBarHandle>;
  readonly state: FilterBarState;
}

interface UseTagSuggestionPositionOptions {
  readonly filterField: DomainTypes.FilterField;
  readonly searchInputRef: FilterBarState["searchInputRef"];
  readonly setTagSuggestionPosition: FilterBarState["setTagSuggestionPosition"];
  readonly tagSuggestionOpen: boolean;
}

interface UseOutsideTagSuggestionCloseOptions {
  readonly fieldRef: FilterBarState["fieldRef"];
  readonly setTagSuggestionIndex: FilterBarState["setTagSuggestionIndex"];
  readonly setTagSuggestionOpen: FilterBarState["setTagSuggestionOpen"];
  readonly tagListVisible: boolean;
  readonly tagSuggestionListRef: FilterBarState["tagSuggestionListRef"];
}

interface UseResetTagSuggestionsOptions {
  readonly filterField: DomainTypes.FilterField;
  readonly setTagSuggestionIndex: FilterBarState["setTagSuggestionIndex"];
  readonly setTagSuggestionOpen: FilterBarState["setTagSuggestionOpen"];
}

const { tagsColumnKey } = tableColumnsModule,
  // Keep the portalled tag suggestions anchored to the input as the viewport
  // Or a scrolling pane moves it, without layout reads inside scroll/resize
  // Event listeners.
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
  createTagSuggestionObservers = function createTagSuggestionObservers(
    input: LockedHTMLElement,
    updatePosition: () => void,
  ): () => void {
    const resizeObserver = createResizeObserver(updatePosition),
      intersectionObserver = createIntersectionObserver(updatePosition);
    resizeObserver?.observe(document.documentElement);
    intersectionObserver?.observe(domTypeGuards.requireElement(input));

    return () => {
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  },
  TAG_SUGGESTION_GAP = 6,
  TAG_SUGGESTION_MIN_WIDTH = 220,
  useFilterBarReferenceHandle = function useFilterBarReferenceHandle({
    defaultField,
    ref,
    state,
  }: UseFilterBarReferenceHandleOptions): void {
    const {
      setConditionDraft,
      setEditingConditionId,
      setFilterDraft,
      setFilterField,
      setRangeRefused,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
    } = state;

    useImperativeHandle(ref, () => {
      const returnValue = {
        focus(): void {
          state.searchInputRef.current?.focus();
        },
        reset(): void {
          setFilterDraft("");
          setRangeRefused(false);
          setEditingConditionId(undefined);
          setConditionDraft("");
          setFilterField(defaultField);
          setTagSuggestionOpen(false);
          setTagSuggestionIndex(-1);
        },
      };
      return returnValue;
    });
  },
  useTagSuggestionPosition = function useTagSuggestionPosition({
    filterField,
    searchInputRef,
    setTagSuggestionPosition,
    tagSuggestionOpen,
  }: UseTagSuggestionPositionOptions): void {
    useEffect((): undefined | (() => void) => {
      if (filterField !== tagsColumnKey || !tagSuggestionOpen) {
        return undefined;
      }

      const input = searchInputRef.current;

      if (!input) {
        return undefined;
      }

      {
        const updatePosition = (): void => {
          const bounds = input.getBoundingClientRect();
          setTagSuggestionPosition({
            left: bounds.left,
            top: bounds.bottom + TAG_SUGGESTION_GAP,
            width: Math.max(bounds.width, TAG_SUGGESTION_MIN_WIDTH),
          });
        };

        updatePosition();
        return createTagSuggestionObservers(input, updatePosition);
      }
    }, [
      filterField,
      searchInputRef,
      setTagSuggestionPosition,
      tagSuggestionOpen,
    ]);
  },
  useOutsideTagSuggestionClose = function useOutsideTagSuggestionClose({
    fieldRef,
    setTagSuggestionIndex,
    setTagSuggestionOpen,
    tagListVisible,
    tagSuggestionListRef,
  }: UseOutsideTagSuggestionCloseOptions): void {
    useEffect((): undefined | (() => void) => {
      if (!tagListVisible) {
        return undefined;
      }

      const closeOnOutsidePress = (event: LockedDOMMouseEvent): void => {
        if (
          !(event.target instanceof Node) ||
          fieldRef.current?.contains(event.target) === true ||
          tagSuggestionListRef.current?.contains(event.target) === true
        ) {
          return;
        }

        setTagSuggestionOpen(false);
        setTagSuggestionIndex(-1);
      };

      document.addEventListener("mousedown", closeOnOutsidePress);
      return (): void => {
        document.removeEventListener("mousedown", closeOnOutsidePress);
      };
    }, [
      fieldRef,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      tagSuggestionListRef,
      tagListVisible,
    ]);
  },
  useResetTagSuggestionsOnFieldChange =
    function useResetTagSuggestionsOnFieldChange({
      filterField,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
    }: UseResetTagSuggestionsOptions): void {
      const [previousFilterField, setPreviousFilterField] =
        useState(filterField);
      if (previousFilterField === filterField) {
        return;
      }

      setPreviousFilterField(filterField);
      if (filterField === tagsColumnKey) {
        return;
      }

      setTagSuggestionOpen(false);
      setTagSuggestionIndex(-1);
    },
  useFilterBarEffects = function useFilterBarEffects({
    defaultField,
    ref,
    state,
    tagListVisible,
  }: FilterBarEffectsOptions): void {
    useFilterBarReferenceHandle({ defaultField, ref, state });
    useTagSuggestionPosition({
      filterField: state.filterField,
      searchInputRef: state.searchInputRef,
      setTagSuggestionPosition: state.setTagSuggestionPosition,
      tagSuggestionOpen: state.tagSuggestionOpen,
    });
    useOutsideTagSuggestionClose({
      fieldRef: state.fieldRef,
      setTagSuggestionIndex: state.setTagSuggestionIndex,
      setTagSuggestionOpen: state.setTagSuggestionOpen,
      tagListVisible,
      tagSuggestionListRef: state.tagSuggestionListRef,
    });
    useResetTagSuggestionsOnFieldChange({
      filterField: state.filterField,
      setTagSuggestionIndex: state.setTagSuggestionIndex,
      setTagSuggestionOpen: state.setTagSuggestionOpen,
    });
  },
  guardVisibleFilterField = function guardVisibleFilterField({
    defaultField,
    searchColumns,
    state,
  }: GuardVisibleFilterFieldOptions): void {
    // A hidden column must not keep filtering: the table drops its chips, and
    // The field picker falls back to the default field.
    const visibleFieldKeys = searchColumns
      .map((column) => column.key)
      .join(",");

    if (
      state.filterField !== "all" &&
      state.filterField !== defaultField &&
      !visibleFieldKeys.split(",").includes(state.filterField)
    ) {
      state.setFilterField(defaultField);
    }
  },
  tableFilterBarEffectsModule = {
    guardVisibleFilterField,
    useFilterBarEffects,
  };

export default tableFilterBarEffectsModule;
