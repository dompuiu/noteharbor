/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, eslint/max-statements, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Router route tests exercise every navigation helper through a probe component. */
import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useLocation,
} from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import allNotesRouteModule from "../src/lib/all-notes-route";
import { createSignal } from "solid-js";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";

const { useAllNotesRoute } = allNotesRouteModule,
  { makeCondition, makeNote } = fixturesModule,
  FIRST_NOTE_ID = 10,
  SECOND_NOTE_ID = 20,
  THIRD_NOTE_ID = 30,
  OUT_OF_RANGE_NOTE_ID = 99,
  PREVIOUS_WRAP_OFFSET = -3,
  notes = [
    makeNote({ id: FIRST_NOTE_ID }),
    makeNote({ id: SECOND_NOTE_ID }),
    makeNote({ id: THIRD_NOTE_ID }),
  ],
  settle = async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  };

describe("all notes route hook", () => {
  type RouteApi = ReturnType<typeof useAllNotesRoute>;
  const requireRoute = function requireRoute(
    route: RouteApi | undefined,
  ): RouteApi {
    if (route === undefined) {
      throw new Error("All notes route hook did not initialize");
    }
    return route;
  };

  test("navigates search, filters, sort and slideshow controls", async () => {
    expect.hasAssertions();

    // Capture the component signal's location directly through a ref-like route.
    const state: {
        loc?: () => string;
        route?: RouteApi;
        savedSortCalls: unknown[];
      } = { savedSortCalls: [] },
      Probe = function Probe(): JSX.Element {
        const location = useLocation(),
          [savedSort, setSort] = createSignal<{
            sortDirection: "asc" | "desc";
            sortKey: string | undefined;
          }>({
            sortDirection: "desc",
            sortKey: "serial",
          });
        state.loc = (): string =>
          `${location.pathname}${location.search}${location.hash}`;
        state.route = useAllNotesRoute({
          savedSort,
          setSavedSort: (sort) => {
            state.savedSortCalls.push(sort);
            setSort(sort);
          },
        });
        return <output>{location.pathname}</output>;
      },
      Router = createRouter({
        history: memoryHistory(
          "/catalog/all-notes?collection=1&fc=serial%3A1&sort=serial&dir=desc#slideshow/20/preview/front",
        ),
        routes: defineRoutes([{ component: Probe, path: "*" }]),
        scrollRestoration: false,
      });
    render(() => {
      const result = (
        <Router>
          {(properties: Readonly<{ children?: ReadonlyContent }>) => {
            const content = <>{properties.children}</>;
            return content;
          }}
        </Router>
      );
      return result;
    });
    {
      const route = requireRoute(state.route),
        tagCondition = makeCondition({ field: "tags", value: "rare" });

      expect(route.rawCollection()).toBe(1);
      expect(route.conditions()[0]).toMatchObject({
        field: "serial",
        value: "1",
      });
      expect(route.sortKey()).toBe("serial");
      expect(route.sortDirection()).toBe("desc");
      expect(route.slideshowActive()).toBe(true);
      expect(route.slideshowNoteId()).toBe(SECOND_NOTE_ID);
      expect(route.previewKind()).toBe("front");

      route.handleCollectionChange("");
      await settle();

      expect(state.loc?.()).not.toContain("collection=");

      route.handleCollectionChange("2");
      await settle();

      expect(state.loc?.()).toContain("collection=2");

      route.handleConditionsChange([]);
      await settle();

      expect(state.loc?.()).not.toContain("fc=");

      route.handleConditionsChange([
        makeCondition({ field: "serial", value: "2" }),
      ]);
      await settle();

      expect(state.loc?.()).toContain("fc=serial");

      route.handleConditionsChange((current) => [...current, tagCondition]);
      await settle();

      expect(route.conditions()).toHaveLength(2);

      route.handleApplyTagFilter("silver");
      await settle();

      expect(route.conditions().map((condition) => condition.value)).toContain(
        "silver",
      );

      route.handleApplyTagFilter("rare", { replace: true });
      await settle();

      expect(
        route.conditions().map((condition) => condition.value),
      ).toStrictEqual(["2", "rare"]);

      route.handleClearFilters();
      await settle();

      expect(state.loc?.()).not.toContain("collection=");
      expect(state.loc?.()).not.toContain("fc=");

      route.handleSort("grade");
      await settle();

      expect(route.sortKey()).toBe("grade");
      expect(route.sortDirection()).toBe("asc");
      expect(state.savedSortCalls.at(-1)).toStrictEqual({
        sortDirection: "asc",
        sortKey: "grade",
      });

      route.handleSort("grade");
      await settle();

      expect(route.sortDirection()).toBe("desc");

      route.handleSort("grade");
      await settle();

      expect(route.sortKey()).toBeUndefined();
      expect(state.loc?.()).not.toContain("sort=");

      route.clearSortParam();
      await settle();

      route.handleOpenPreview(SECOND_NOTE_ID, "back");
      await settle();

      expect(route.previewKind()).toBe("back");

      route.movePreview(1, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(THIRD_NOTE_ID);
      expect(route.previewKind()).toBe("front");

      route.movePreview(PREVIOUS_WRAP_OFFSET, notes);
      await settle();
      route.jumpToPreview(2, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(FIRST_NOTE_ID);
      expect(route.previewKind()).toBe("back");

      route.jumpToPreview(OUT_OF_RANGE_NOTE_ID, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(THIRD_NOTE_ID);
      expect(route.previewKind()).toBe("back");
      expect(route.jumpPreview("start", notes)).toBe(true);

      await settle();

      expect(route.slideshowNoteId()).toBe(FIRST_NOTE_ID);
      expect(route.previewKind()).toBe("front");
      expect(route.jumpPreview("start", notes)).toBe(false);
      expect(route.jumpPreview("end", notes)).toBe(true);

      await settle();

      expect(route.slideshowNoteId()).toBe(THIRD_NOTE_ID);
      expect(route.previewKind()).toBe("back");

      route.changeSlideshowIndex(1, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(SECOND_NOTE_ID);

      route.changeSlideshowIndex((index) => index - 2, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(THIRD_NOTE_ID);

      route.handleClosePreview(SECOND_NOTE_ID);
      await settle();

      expect(route.previewKind()).toBeUndefined();
      expect(route.slideshowNoteId()).toBe(SECOND_NOTE_ID);

      route.handleChangeSlideshowIndex(1, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(SECOND_NOTE_ID);

      route.openSlideshow(FIRST_NOTE_ID);
      await settle();

      expect(route.slideshowNoteId()).toBe(FIRST_NOTE_ID);

      route.handleCloseSlideshow();
      await settle();

      expect(route.slideshowActive()).toBe(false);

      route.handleResetView();
      await settle();

      expect(state.savedSortCalls.at(-1)).toStrictEqual({
        sortDirection: "asc",
        sortKey: undefined,
      });
      // Inactive slideshow paths are no-ops.
      expect(route.jumpPreview("start", notes)).toBe(false);

      route.movePreview(1, notes);
      route.jumpToPreview(1, notes);
      route.changeSlideshowIndex(1, notes);
    }
  });

  test("supports preview navigation from no-preview hash and empty notes", async () => {
    expect.hasAssertions();

    const state: { loc?: () => string; route?: RouteApi } = {},
      Probe = function Probe(): JSX.Element {
        const location = useLocation();
        state.loc = (): string =>
          `${location.pathname}${location.search}${location.hash}`;
        state.route = useAllNotesRoute({
          savedSort: () => ({ sortDirection: "asc", sortKey: undefined }),
          setSavedSort: vi.fn<() => void>(),
        });
        return <output>x</output>;
      },
      Router = createRouter({
        history: memoryHistory("/all#slideshow/10"),
        routes: defineRoutes([{ component: Probe, path: "*" }]),
        scrollRestoration: false,
      });
    render(() => {
      const result = (
        <Router>
          {(properties: Readonly<{ children?: ReadonlyContent }>) => {
            const content = <>{properties.children}</>;
            return content;
          }}
        </Router>
      );
      return result;
    });
    {
      const route = requireRoute(state.route);

      expect(route.previewKind()).toBeUndefined();

      route.movePreview(1, notes);

      expect(route.slideshowNoteId()).toBe(FIRST_NOTE_ID);

      route.jumpToPreview(1, notes);
      await settle();

      expect(route.slideshowNoteId()).toBe(FIRST_NOTE_ID);

      // No active preview at all.
      route.handleCloseSlideshow();
      await settle();
      route.movePreview(1, notes);
      route.jumpToPreview(1, notes);

      expect(route.jumpPreview("start", notes)).toBe(false);

      route.openSlideshow(FIRST_NOTE_ID);
      await settle();
      // Preview active with empty notes.
      route.handleOpenPreview(FIRST_NOTE_ID, "front");
      await settle();
      route.movePreview(1, []);
      route.jumpToPreview(1, []);

      expect(route.jumpPreview("start", [])).toBe(false);
    }
  });
});
