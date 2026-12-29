/* oxlint-disable eslint/sort-imports -- The app showcase-presentation url-sync scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, waitFor, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { currentSearch, openSub, renderAt, renderBrowserAt, setupTest } =
    presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  clickBreadcrumb = async function clickBreadcrumb(
    name: string,
  ): Promise<void> {
    const breadcrumb = screen.getByRole("navigation", {
      name: "Showcase breadcrumb",
    });

    await userEvent.click(within(breadcrumb).getByText(name));
  },
  openSubGroupingByButton =
    async function openSubGroupingByButton(): Promise<void> {
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await userEvent.click(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      );
    },
  browserBack = function browserBack(): void {
    act(() => {
      history.back();
    });
  },
  drillAddsNodeParameter =
    async function drillAddsNodeParameter(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("heading", { name: "Summer" });

        expect(currentSearch()).toBe("");

        await openSub();

        expect(currentSearch()).toBe("?node=20");
      });
    },
  breadcrumbReturnsToRoot =
    async function breadcrumbReturnsToRoot(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSub();

        expect(currentSearch()).toBe("?node=20");
        expect(
          screen.queryByRole("button", { name: "Up" }),
        ).not.toBeInTheDocument();

        await clickBreadcrumb("My showcase");

        expect(currentSearch()).toBe("");
      });
    },
  deepLinkOpensNode = async function deepLinkOpensNode(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  },
  categoryDeepLinkShowsRoot =
    async function categoryDeepLinkShowsRoot(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=10`);

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Open grouping Sub" }),
        ).toBeInTheDocument();
      });
    },
  waitForHistorySearch = async function waitForHistorySearch(
    searchValue: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(location.search).toBe(searchValue);
    });
  },
  drillIsHistoryEntry = async function drillIsHistoryEntry(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      history.replaceState(undefined, "", SHOWCASE_ROUTES.showcase(1));
      renderBrowserAt();
      await openSubGroupingByButton();
      await waitForHistorySearch("?node=20");
      browserBack();
      await waitForHistorySearch("");

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    });
  },
  editModeOmitsDrillState =
    async function editModeOmitsDrillState(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

        await expect(
          screen.findByRole("button", { name: "Open grouping Sub" }),
        ).resolves.toBeInTheDocument();
        expect(currentSearch()).toBe("");
      });
    },
  scenarioCases = [
    {
      scenario: drillAddsNodeParameter,
      title: "the root has no node parameter and drilling a grouping adds one",
    },
    {
      scenario: breadcrumbReturnsToRoot,
      title: "the breadcrumb moves back to the expanded root",
    },
    {
      scenario: deepLinkOpensNode,
      title: "a deep link opens the node named in the URL",
    },
    {
      scenario: categoryDeepLinkShowsRoot,
      title: "a category deep link shows the expanded root",
    },
    {
      scenario: drillIsHistoryEntry,
      title: "each drill is a history entry so the browser Back button works",
    },
    {
      scenario: editModeOmitsDrillState,
      title: "edit mode keeps the drill state out of the URL",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
