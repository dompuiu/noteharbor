import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import { act } from "@testing-library/react";
import useAllNotesRouteSupport from "./use-all-notes-route.support";

interface RouteResult {
  readonly current: {
    readonly location: {
      readonly search: string;
    };
    readonly route: {
      readonly clearSortParam: () => void;
      readonly conditions: readonly DomainTypes.FilterCondition[];
      readonly handleApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly handleClearFilters: () => void;
      readonly handleCollectionChange: (value: string) => void;
      readonly handleConditionsChange: (
        updater:
          | readonly DomainTypes.FilterCondition[]
          | ((
              current: readonly DomainTypes.FilterCondition[],
            ) => readonly DomainTypes.FilterCondition[]),
      ) => void;
      readonly handleResetView: () => void;
      readonly handleSort: (key: string) => void;
    };
  };
}

const { COLLECTION_ID, SORT_KEY, setup } = useAllNotesRouteSupport,
  changeCollectionAndExpectSearchIncludes =
    function changeCollectionAndExpectSearchIncludes(
      result: RouteResult,
      value: string,
      expectedParts: readonly string[],
    ): void {
      act(() => {
        result.current.route.handleCollectionChange(value);
      });

      for (const part of expectedParts) {
        expect(result.current.location.search).toContain(part);
      }
    },
  sortRouteAndExpectSearchIncludes = function sortRouteAndExpectSearchIncludes(
    result: RouteResult,
    expectedParts: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleSort(SORT_KEY);
    });

    for (const part of expectedParts) {
      expect(result.current.location.search).toContain(part);
    }
  },
  sortRouteAndExpectSearchExcludes = function sortRouteAndExpectSearchExcludes(
    result: RouteResult,
    excludedParts: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleSort(SORT_KEY);
    });

    for (const part of excludedParts) {
      expect(result.current.location.search).not.toContain(part);
    }
  },
  replaceTagFilterAndExpectValues = function replaceTagFilterAndExpectValues(
    result: RouteResult,
    tagName: string,
    expectedValues: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleApplyTagFilter(tagName, { replace: true });
    });

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toStrictEqual(expectedValues);
  },
  appendTagFilterAndExpectValues = function appendTagFilterAndExpectValues(
    result: RouteResult,
    tagName: string,
    expectedValues: readonly string[],
  ): void {
    act(() => {
      result.current.route.handleApplyTagFilter(tagName);
    });

    expect(
      result.current.route.conditions.map((condition) => condition.value),
    ).toStrictEqual(expectedValues);
  },
  changeConditionsAndExpectFirstValue =
    function changeConditionsAndExpectFirstValue(
      result: RouteResult,
      value: string,
    ): void {
      const condition: DomainTypes.FilterCondition = {
        field: "denomination",
        id: "a",
        negated: false,
        value,
      };

      act(() => {
        result.current.route.handleConditionsChange([condition]);
      });

      expect(result.current.route.conditions[0].value).toBe(value);
    },
  clearConditionsAndExpectSearchExcluded =
    function clearConditionsAndExpectSearchExcluded(
      result: RouteResult,
      excludedPart: string,
    ): void {
      act(() => {
        result.current.route.handleConditionsChange([]);
      });

      expect(result.current.location.search).not.toContain(excludedPart);
    },
  clearSortAndExpectSearchExcluded = function clearSortAndExpectSearchExcluded(
    result: RouteResult,
    excludedPart: string,
  ): void {
    act(() => {
      result.current.route.clearSortParam();
    });

    expect(result.current.location.search).not.toContain(excludedPart);
  },
  clearFiltersAndExpectSearchExcluded =
    function clearFiltersAndExpectSearchExcluded(
      result: RouteResult,
      excludedPart: string,
    ): void {
      act(() => {
        result.current.route.handleClearFilters();
      });

      expect(result.current.location.search).not.toContain(excludedPart);
    },
  resetViewAndExpectSavedSort = function resetViewAndExpectSavedSort(
    result: RouteResult,
    setSavedSort: unknown,
  ): void {
    act(() => {
      result.current.route.handleResetView();
    });

    expect(setSavedSort).toHaveBeenCalledWith({
      sortDirection: "asc",
      sortKey: undefined,
    });
  },
  expectNormalizedSortRoute = function expectNormalizedSortRoute(
    result: RouteResult,
  ): void {
    changeCollectionAndExpectSearchIncludes(result, "", ["?sort=not-a-column"]);
    changeCollectionAndExpectSearchIncludes(result, "3", ["collection=3"]);
    sortRouteAndExpectSearchIncludes(result, [
      "sort=catalog_number",
      "dir=asc",
    ]);
    sortRouteAndExpectSearchIncludes(result, ["dir=desc"]);
    sortRouteAndExpectSearchExcludes(result, ["sort=", "dir="]);
  },
  registerReadRouteTest = function registerReadRouteTest(): void {
    test("reads collection, conditions, and route sort from the URL", () => {
      expect.hasAssertions();

      const { result } = setup({
        initialEntry:
          "/all-notes?collection=7&fc=denomination%3A20%20lei&sort=catalog_number&dir=desc",
      });

      expect(result.current.route.rawCollection).toBe(COLLECTION_ID);
      expect(result.current.route.conditions).toHaveLength(1);
      expect(result.current.route.conditions[0].value).toBe("20 lei");
      expect(result.current.route.sortKey).toBe("catalog_number");
      expect(result.current.route.sortDirection).toBe("desc");
    });
  },
  registerSavedSortFallbackTest =
    function registerSavedSortFallbackTest(): void {
      test("falls back to saved sort when the URL has none", () => {
        expect.hasAssertions();

        const { result } = setup({
          initialEntry: "/all-notes?collection=7",
          savedSort: { sortDirection: "desc", sortKey: "owned" },
        });

        expect(result.current.route.sortKey).toBe("owned");
        expect(result.current.route.sortDirection).toBe("desc");
      });
    },
  registerUnknownSortTest = function registerUnknownSortTest(): void {
    test("normalizes an unknown route sort and clears collection when empty", () => {
      expect.hasAssertions();

      const { result } = setup({
        initialEntry: "/all-notes?collection=7&sort=not-a-column",
        savedSort: { sortDirection: "desc", sortKey: "owned" },
      });

      expect(result.current.route.sortKey).toBeUndefined();
      expect(result.current.route.sortDirection).toBe("asc");

      expectNormalizedSortRoute(result);
    });
  },
  registerRouteMutationsTest = function registerRouteMutationsTest(): void {
    test("updates conditions, applies tag filters, clears and resets the view", () => {
      expect.hasAssertions();

      const { result, setSavedSort } = setup({
        initialEntry:
          "/all-notes?collection=4&fc=denomination%3A20&sort=grade&dir=desc",
      });

      replaceTagFilterAndExpectValues(result, "silver", ["20", "silver"]);
      changeConditionsAndExpectFirstValue(result, "1");
      appendTagFilterAndExpectValues(result, "proof", ["1", "proof"]);
      clearConditionsAndExpectSearchExcluded(result, "fc=");
      clearSortAndExpectSearchExcluded(result, "sort");
      clearFiltersAndExpectSearchExcluded(result, "collection");
      resetViewAndExpectSavedSort(result, setSavedSort);

      expect(result.current.location.search).toBe("");
    });
  };

describe("useAllNotesRoute filters and sort", () => {
  registerReadRouteTest();
  registerSavedSortFallbackTest();
  registerUnknownSortTest();
  registerRouteMutationsTest();
});
