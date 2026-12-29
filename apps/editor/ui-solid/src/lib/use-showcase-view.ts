/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/prefer-smaller-scope -- The use-showcase-view module keeps the ported React structure and co-located handlers. */
import { createEffect, createMemo } from "solid-js";
import { useLocation, useNavigate } from "@solidjs/router";
import type DomainTypes from "../types/domain";
import type ShowcaseViewTypes from "./showcase-view-types";
import domTypeGuards from "./dom-guards";
import routesModule from "./routes";
import showcaseGridFocusModule from "./showcase-grid-focus";
import showcaseScreenModule from "./showcase-screen";
import showcaseViewHelpersModule from "./showcase-view-helpers";
import showcaseViewState from "./use-showcase-view-state";

type ShowcaseViewContext = ShowcaseViewTypes["ShowcaseViewContext"];
type ShowcaseViewDisplayFields = ShowcaseViewTypes["ShowcaseViewDisplayFields"];
type UseShowcaseViewOptions = ShowcaseViewTypes["UseShowcaseViewOptions"];
type UseShowcaseViewResult = ShowcaseViewTypes["UseShowcaseViewResult"];
type OptionValue<Value> = Value | (() => Value);

interface UseShowcaseViewOptionsSolid {
  readonly nodes: OptionValue<readonly DomainTypes.ShowcaseNode[]>;
  readonly loading: OptionValue<boolean>;
  readonly cardFilter: OptionValue<UseShowcaseViewOptions["cardFilter"]>;
  readonly showcaseId: OptionValue<number>;
  readonly showcaseName: OptionValue<string>;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setAnnouncement: (message: string) => void;
}

// What the URL and the filter make of the tree: the drilled level, its cards,
// The counts and meter, and the live-region sentence. The keyboard hand-off
// After a level jump lives here too, because both read the same path.
const { showcaseCardSelector: showcaseCardSelectorSolid } =
    showcaseScreenModule,
  { isShowcaseGridNodeRevealed: isShowcaseGridNodeRevealedSolid } =
    showcaseGridFocusModule,
  {
    SHOWCASE_ROUTES: SHOWCASE_ROUTESSolid,
    showcaseNodeSearch: showcaseNodeSearchSolid,
  } = routesModule,
  {
    resolveNavigateTargetId: resolveNavigateTargetIdSolid,
    searchWithoutNode: searchWithoutNodeSolid,
    showcaseAnnouncement: showcaseAnnouncementSolid,
  } = showcaseViewHelpersModule,
  {
    calculateOwnedPercent: calculateOwnedPercentSolid,
    isFilterEmptyState: isFilterEmptyStateSolid,
    resolveViewDerived: resolveViewDerivedSolid,
  } = showcaseViewState,
  readOptionSolid = function readOptionSolid<Value>(
    valueSolid: OptionValue<Value>,
  ): Value {
    if (typeof valueSolid === "function") {
      return (valueSolid as () => Value)();
    }
    return valueSolid;
  },
  hasFocusedExistingCardSolid = function hasFocusedExistingCardSolid(
    sectionSolid: LockedHTMLElement,
    selectorSolid: string,
  ): boolean {
    const cardSolid = sectionSolid.querySelector<HTMLElement>(selectorSolid);
    if (cardSolid) {
      cardSolid.focus();
      return true;
    }
    return false;
  },
  navigateWithSearchSolid = function navigateWithSearchSolid(
    contextSolid: Readonly<ShowcaseViewContext>,
    searchSolid: string,
  ): void {
    const locationSolid = contextSolid.location;
    contextSolid.navigate(
      `${locationSolid.pathname}${searchSolid}${locationSolid.hash}`,
    );
  },
  openShowcaseNodeSolid = function openShowcaseNodeSolid(
    contextSolid: Readonly<ShowcaseViewContext>,
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): void {
    if (!nodeSolid || nodeSolid.node_type === "category") {
      return;
    }
    Reflect.set(contextSolid.restoreFocusReference, "current", nodeSolid.id);
    navigateWithSearchSolid(
      contextSolid,
      showcaseNodeSearchSolid(nodeSolid.id),
    );
  },
  navigateToShowcaseIndexSolid = function navigateToShowcaseIndexSolid(
    contextSolid: Readonly<ShowcaseViewContext>,
    targetIndexSolid: number,
  ): void {
    Reflect.set(
      contextSolid.restoreFocusReference,
      "current",
      contextSolid.derived.drill.displayNode?.id ?? undefined,
    );
    const targetIdSolid = resolveNavigateTargetIdSolid(
      contextSolid.options.nodes,
      contextSolid.derived.drill.urlDrillIds,
      targetIndexSolid,
    );
    navigateWithSearchSolid(
      contextSolid,
      showcaseNodeSearchSolid(targetIdSolid),
    );
  },
  isStaleNodeEntrySolid = function isStaleNodeEntrySolid(
    contextSolid: Readonly<ShowcaseViewContext>,
  ): boolean {
    if (
      contextSolid.options.loading ||
      contextSolid.derived.entryNode === null ||
      contextSolid.derived.entryNode === ""
    ) {
      return false;
    }
    return !contextSolid.derived.entryNodeFound;
  },
  restoreShowcaseCardFocusSolid = function restoreShowcaseCardFocusSolid(
    sectionReferenceSolid: Readonly<
      LockedReferenceObject<LockedHTMLElement | null>
    >,
    nodeIdSolid: number,
  ): void {
    const sectionSolid = sectionReferenceSolid.current,
      selectorSolid = showcaseCardSelectorSolid(nodeIdSolid);
    if (
      !sectionSolid ||
      hasFocusedExistingCardSolid(sectionSolid, selectorSolid)
    ) {
      return;
    }
    isShowcaseGridNodeRevealedSolid(
      domTypeGuards.requireElement(sectionSolid),
      nodeIdSolid,
      selectorSolid,
    );
  },
  restorePendingCardFocusSolid = function restorePendingCardFocusSolid(
    restoreFocusReferenceSolid: LockedReferenceObject<number | undefined>,
    sectionReferenceSolid: Readonly<
      LockedReferenceObject<LockedHTMLElement | null>
    >,
  ): void {
    const nodeIdSolid = restoreFocusReferenceSolid.current;
    if (nodeIdSolid === undefined) {
      return;
    }
    Reflect.set(restoreFocusReferenceSolid, "current", undefined);
    restoreShowcaseCardFocusSolid(sectionReferenceSolid, nodeIdSolid);
  },
  useShowcaseViewSolid = function useShowcaseViewSolid(
    optionsSolid: Readonly<UseShowcaseViewOptionsSolid>,
  ): UseShowcaseViewResult {
    const locationSolid = useLocation(),
      navigateSolid = useNavigate(),
      restoreFocusReferenceSolid: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      normalizedOptionsSolid: Readonly<UseShowcaseViewOptions> = {
        get cardFilter(): UseShowcaseViewOptions["cardFilter"] {
          return readOptionSolid(optionsSolid.cardFilter);
        },
        get loading(): boolean {
          return readOptionSolid(optionsSolid.loading);
        },
        get nodes(): readonly DomainTypes.ShowcaseNode[] {
          return readOptionSolid(optionsSolid.nodes);
        },
        get sectionRef(): UseShowcaseViewOptions["sectionRef"] {
          return optionsSolid.sectionRef;
        },
        get setAnnouncement(): UseShowcaseViewOptions["setAnnouncement"] {
          return optionsSolid.setAnnouncement;
        },
        get showcaseId(): number {
          return readOptionSolid(optionsSolid.showcaseId);
        },
        get showcaseName(): string {
          return readOptionSolid(optionsSolid.showcaseName);
        },
      },
      derivedSolid = createMemo(() =>
        resolveViewDerivedSolid(
          {
            cardFilter: normalizedOptionsSolid.cardFilter,
            nodes: normalizedOptionsSolid.nodes,
          },
          { search: locationSolid.search },
        ),
      ),
      drillKeySolid = createMemo((): string =>
        derivedSolid().drill.urlDrillIds.join("/"),
      ),
      contextSolid: ShowcaseViewContext = {
        get derived() {
          return derivedSolid();
        },
        get drillKey(): string {
          return drillKeySolid();
        },
        get location() {
          return {
            hash: locationSolid.hash,
            pathname: locationSolid.pathname,
            search: locationSolid.search,
          };
        },
        navigate: navigateSolid,
        options: normalizedOptionsSolid,
        restoreFocusReference: restoreFocusReferenceSolid,
      };

    createEffect(
      () => ({
        navigate: contextSolid.navigate,
        showcaseId: contextSolid.options.showcaseId,
      }),
      (stateValueSolid): void => {
        if (
          !Number.isInteger(stateValueSolid.showcaseId) ||
          stateValueSolid.showcaseId <= 0
        ) {
          stateValueSolid.navigate(SHOWCASE_ROUTESSolid.showcases, {
            replace: true,
          });
        }
      },
    );

    // A `?node=` that no longer resolves falls back to the root, keeping the
    // Editor hash beside it.
    createEffect(
      () => {
        const locationValueSolid = contextSolid.location;
        return {
          hash: locationValueSolid.hash,
          isStale: isStaleNodeEntrySolid(contextSolid),
          navigate: contextSolid.navigate,
          pathname: locationValueSolid.pathname,
          search: locationValueSolid.search,
        };
      },
      (stateValueSolid): void => {
        if (!stateValueSolid.isStale) {
          return;
        }
        const searchValueSolid = searchWithoutNodeSolid(stateValueSolid.search);
        stateValueSolid.navigate(
          `${stateValueSolid.pathname}${searchValueSolid}${stateValueSolid.hash}`,
          { replace: true },
        );
      },
    );

    createEffect(
      () => {
        const derivedValueSolid = contextSolid.derived;
        return {
          activeFilter: derivedValueSolid.filter.activeFilter,
          announcedCount: derivedValueSolid.metrics.announcedCount,
          cardFilter: contextSolid.options.cardFilter,
          displayNode: derivedValueSolid.drill.displayNode,
          loading: contextSolid.options.loading,
          setAnnouncement: contextSolid.options.setAnnouncement,
          showcaseName: contextSolid.options.showcaseName,
        };
      },
      (stateValueSolid): void => {
        if (!stateValueSolid.loading) {
          stateValueSolid.setAnnouncement(
            showcaseAnnouncementSolid({
              activeFilter: stateValueSolid.activeFilter,
              announcedCount: stateValueSolid.announcedCount,
              cardFilter: stateValueSolid.cardFilter,
              displayNode: stateValueSolid.displayNode,
              showcaseName: stateValueSolid.showcaseName,
            }),
          );
        }
      },
    );

    createEffect(
      () => ({
        drillKey: contextSolid.drillKey,
        loading: contextSolid.options.loading,
        sectionRef: contextSolid.options.sectionRef,
      }),
      (stateValueSolid): void => {
        if (!stateValueSolid.loading) {
          restorePendingCardFocusSolid(
            restoreFocusReferenceSolid,
            stateValueSolid.sectionRef,
          );
        }
      },
    );

    const buildDisplayResultSolid =
        function buildDisplayResultSolid(): ShowcaseViewDisplayFields {
          const derivedValueSolid = contextSolid.derived,
            displayChildrenSolid =
              derivedValueSolid.drill.displayNode?.children ??
              contextSolid.options.nodes,
            filterValueSolid = derivedValueSolid.filter;
          return {
            activeFilter: filterValueSolid.activeFilter,
            announcedCount: derivedValueSolid.metrics.announcedCount,
            displayNode: derivedValueSolid.drill.displayNode,
            displayPath: derivedValueSolid.drill.displayPath,
            filterActive: filterValueSolid.isFilterActive,
            filterEmpty: isFilterEmptyStateSolid(
              displayChildrenSolid,
              filterValueSolid.filteredDisplayChildren,
              filterValueSolid.isFilterActive,
            ),
            filteredDisplayChildren: filterValueSolid.filteredDisplayChildren,
            isRootExpanded: derivedValueSolid.drill.displayNode === undefined,
          };
        },
      displayValueSolid = createMemo(buildDisplayResultSolid),
      levelTotalsMemoSolid = createMemo(
        () => contextSolid.derived.metrics.levelTotals,
      ),
      meterAriaMemoSolid = createMemo(
        () => contextSolid.derived.metrics.meterAria,
      ),
      ownedPercentMemoSolid = createMemo(() =>
        calculateOwnedPercentSolid(contextSolid.derived.metrics.levelTotals),
      ),
      urlDrillIdsMemoSolid = createMemo(
        () => contextSolid.derived.drill.urlDrillIds,
      ),
      navigateToSolid = (targetIndexSolid: number): void => {
        navigateToShowcaseIndexSolid(contextSolid, targetIndexSolid);
      },
      openNodeSolid = (
        nodeSolid: DomainTypes.ShowcaseNode | undefined,
      ): void => {
        openShowcaseNodeSolid(contextSolid, nodeSolid);
      };

    return {
      get activeFilter() {
        return displayValueSolid().activeFilter;
      },
      get announcedCount(): number {
        return displayValueSolid().announcedCount;
      },
      get displayNode(): DomainTypes.ShowcaseNode | undefined {
        return displayValueSolid().displayNode;
      },
      get displayPath(): readonly DomainTypes.ShowcaseNode[] {
        return displayValueSolid().displayPath;
      },
      get filterActive(): boolean {
        return displayValueSolid().filterActive;
      },
      get filterEmpty(): boolean {
        return displayValueSolid().filterEmpty;
      },
      get filteredDisplayChildren(): readonly DomainTypes.ShowcaseNode[] {
        return displayValueSolid().filteredDisplayChildren;
      },
      get isRootExpanded(): boolean {
        return displayValueSolid().isRootExpanded;
      },
      get levelTotals() {
        return levelTotalsMemoSolid();
      },
      get meterAria() {
        return meterAriaMemoSolid();
      },
      navigateTo: navigateToSolid,
      openNode: openNodeSolid,
      get ownedPercent(): number {
        return ownedPercentMemoSolid();
      },
      get urlDrillIds(): readonly number[] {
        return urlDrillIdsMemoSolid();
      },
    };
  };

export default useShowcaseViewSolid;
