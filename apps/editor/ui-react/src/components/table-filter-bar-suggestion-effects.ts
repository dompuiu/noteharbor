import { useEffect, useEffectEvent } from "react";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import domTypeGuards from "../lib/dom-guards";
import tableColumnsModule from "../lib/table-columns";

type FilterBarState = TableFilterBarTypes["filterBarState"];

interface UseTagSuggestionPositionOptions {
  readonly filterField: DomainTypes.FilterField;
  readonly searchInputRef: FilterBarState["searchInputRef"];
  readonly setTagSuggestionPosition: FilterBarState["setTagSuggestionPosition"];
  readonly tagSuggestionOpen: boolean;
}

interface UseOutsideTagSuggestionCloseOptions {
  readonly fieldRef: FilterBarState["fieldRef"];
  readonly isTagListVisible: boolean;
  readonly setTagSuggestionIndex: FilterBarState["setTagSuggestionIndex"];
  readonly setTagSuggestionOpen: FilterBarState["setTagSuggestionOpen"];
  readonly tagSuggestionListRef: FilterBarState["tagSuggestionListRef"];
}

const { tagsColumnKey } = tableColumnsModule,
  // Keep portalled tag suggestions anchored without layout reads in listeners.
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
  tagPositionOptions = function tagPositionOptions(
    state: FilterBarState,
  ): UseTagSuggestionPositionOptions {
    return {
      filterField: state.filterField,
      searchInputRef: state.searchInputRef,
      setTagSuggestionPosition: state.setTagSuggestionPosition,
      tagSuggestionOpen: state.tagSuggestionOpen,
    };
  },
  tagPositionInput = function tagPositionInput(
    options: UseTagSuggestionPositionOptions,
  ): LockedHTMLElement | undefined {
    if (options.filterField !== tagsColumnKey || !options.tagSuggestionOpen) {
      return undefined;
    }
    return options.searchInputRef.current ?? undefined;
  },
  createTagPositionUpdater = function createTagPositionUpdater(
    input: LockedHTMLElement | undefined,
    setPosition: FilterBarState["setTagSuggestionPosition"],
  ): (() => void) | undefined {
    if (!input) {
      return undefined;
    }
    return (): void => {
      const bounds = input.getBoundingClientRect();
      setPosition({
        left: bounds.left,
        top: bounds.bottom + TAG_SUGGESTION_GAP,
        width: Math.max(bounds.width, TAG_SUGGESTION_MIN_WIDTH),
      });
    };
  },
  syncTagSuggestionPosition = function syncTagSuggestionPosition(
    options: UseTagSuggestionPositionOptions,
  ): (() => void) | undefined {
    const input = tagPositionInput(options),
      updatePosition = createTagPositionUpdater(
        input,
        options.setTagSuggestionPosition,
      );
    if (!input || !updatePosition) {
      return undefined;
    }
    updatePosition();
    return createTagSuggestionObservers(input, updatePosition);
  },
  useTagSuggestionPosition = function useTagSuggestionPosition(
    options: UseTagSuggestionPositionOptions,
  ): void {
    const syncPosition = useEffectEvent(() =>
      syncTagSuggestionPosition(options),
    );
    useEffect(
      () => syncPosition(),
      [
        options.filterField,
        options.searchInputRef,
        options.setTagSuggestionPosition,
        options.tagSuggestionOpen,
      ],
    );
  },
  outsideCloseOptions = function outsideCloseOptions(
    state: FilterBarState,
    isTagListVisible: boolean,
  ): UseOutsideTagSuggestionCloseOptions {
    return {
      fieldRef: state.fieldRef,
      isTagListVisible,
      setTagSuggestionIndex: state.setTagSuggestionIndex,
      setTagSuggestionOpen: state.setTagSuggestionOpen,
      tagSuggestionListRef: state.tagSuggestionListRef,
    };
  },
  isOutsidePress = function isOutsidePress(
    options: UseOutsideTagSuggestionCloseOptions,
    event: LockedDOMMouseEvent,
  ): boolean {
    return (
      event.target instanceof Node &&
      options.fieldRef.current?.contains(event.target) !== true &&
      options.tagSuggestionListRef.current?.contains(event.target) !== true
    );
  },
  createOutsidePressHandler = function createOutsidePressHandler(
    options: UseOutsideTagSuggestionCloseOptions,
  ): (event: LockedDOMMouseEvent) => void {
    return (event): void => {
      if (!isOutsidePress(options, event)) {
        return;
      }
      options.setTagSuggestionOpen(false);
      options.setTagSuggestionIndex(-1);
    };
  },
  registerOutsideTagSuggestionClose =
    function registerOutsideTagSuggestionClose(
      options: UseOutsideTagSuggestionCloseOptions,
    ): undefined | (() => void) {
      if (!options.isTagListVisible) {
        return undefined;
      }
      const closeOnOutsidePress = createOutsidePressHandler(options);
      document.addEventListener("mousedown", closeOnOutsidePress);
      return (): void => {
        document.removeEventListener("mousedown", closeOnOutsidePress);
      };
    },
  useOutsideTagSuggestionClose = function useOutsideTagSuggestionClose(
    options: UseOutsideTagSuggestionCloseOptions,
  ): void {
    const registerOutsidePress = useEffectEvent(() =>
      registerOutsideTagSuggestionClose(options),
    );
    useEffect(
      () => registerOutsidePress(),
      [
        options.fieldRef,
        options.setTagSuggestionIndex,
        options.setTagSuggestionOpen,
        options.tagSuggestionListRef,
        options.isTagListVisible,
      ],
    );
  },
  useTagSuggestionEffects = function useTagSuggestionEffects(
    state: FilterBarState,
    isTagListVisible: boolean,
  ): void {
    useTagSuggestionPosition(tagPositionOptions(state));
    useOutsideTagSuggestionClose(outsideCloseOptions(state, isTagListVisible));
  },
  tableFilterBarSuggestionEffectsModule = {
    useTagSuggestionEffects,
  };

export default tableFilterBarSuggestionEffectsModule;
