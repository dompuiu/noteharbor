import { screen, waitFor, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";
import userEvent from "@testing-library/user-event";

const {
    SHOWCASE_ROUTES,
    currentSearch,
    groupingCard,
    renderAndDrillIntoSub,
    renderAt,
    requireElement,
    setupTest,
  } = showcaseGroupingsSupportModule,
  findSubGroupingCell =
    async function findSubGroupingCell(): Promise<HTMLElement> {
      const card = await screen.findByRole("button", {
        name: "Open grouping Sub",
      });

      return requireElement(
        card.closest<HTMLElement>(".showcase-reorder-cell"),
      );
    },
  findGroupingHeader = function findGroupingHeader(
    cell: LockedHTMLElement,
  ): HTMLElement {
    return requireElement(
      cell.querySelector<HTMLElement>(".showcase-grouping-head"),
    );
  },
  clickOpenGrouping = async function clickOpenGrouping(
    name: string,
  ): Promise<void> {
    await userEvent.click(
      await screen.findByRole("button", { name: `Open grouping ${name}` }),
    );
  },
  getShowcaseBreadcrumb = function getShowcaseBreadcrumb(): HTMLElement {
    return screen.getByRole("navigation", { name: "Showcase breadcrumb" });
  },
  categoriesExpandInline =
    async function categoriesExpandInline(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(groupingCard("Sub")).toBeInTheDocument();
        // Sub's own children stay hidden until Sub is opened.
        expect(
          screen.queryByRole("button", { name: "Open grouping Deep" }),
        ).not.toBeInTheDocument();
      });
    },
  expandedRootShowsGroupingCards =
    async function expandedRootShowsGroupingCards(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(groupingCard("Sub")).toBeInTheDocument();
      });
    },
  groupingMergesReorderChrome =
    async function groupingMergesReorderChrome(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        const cell = await findSubGroupingCell(),
          header = findGroupingHeader(cell);

        expect(cell.querySelector(".showcase-reorder-bar")).toBeNull();
        expect(header).toHaveTextContent("Sub");
        expect(cell.querySelector(".showcase-reorder-handle")).not.toBeNull();
        expect(
          within(header).queryByRole("button", { name: "Actions for Sub" }),
        ).not.toBeInTheDocument();
        expect(
          within(cell).getByRole("button", { name: "Actions for Sub" }),
        ).toBeInTheDocument();
      });
    },
  groupingFooterCarriesContents =
    async function groupingFooterCarriesContents(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        const cell = await findSubGroupingCell(),
          header = findGroupingHeader(cell);

        // The footer carries the contents; the header carries only the name.
        expect(
          within(cell).getByText("1 note · 1 grouping"),
        ).toBeInTheDocument();
        expect(header).not.toHaveTextContent(/1 note/);
      });
    },
  breadcrumbGoesBackToRoot =
    async function breadcrumbGoesBackToRoot(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const breadcrumb = await renderAndDrillIntoSub();

        await userEvent.click(within(breadcrumb).getByText("My showcase"));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(groupingCard("Sub")).toBeInTheDocument();
        expect(
          screen.queryByRole("button", { name: "Open grouping Deep" }),
        ).not.toBeInTheDocument();
      });
    },
  categorySegmentIsPlainText =
    async function categorySegmentIsPlainText(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickOpenGrouping("Sub");

        const breadcrumb = getShowcaseBreadcrumb();

        // The category has no level of its own, so it renders as text, not a
        // Control — clicking it must not leave the grouping.
        expect(
          within(breadcrumb).queryByRole("button", { name: "Summer" }),
        ).not.toBeInTheDocument();
        expect(within(breadcrumb).getByText("Summer").tagName).toBe("SPAN");
      });
    },
  breadcrumbJumpsToAncestor =
    async function breadcrumbJumpsToAncestor(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickOpenGrouping("Sub");
        await clickOpenGrouping("Deep");

        const breadcrumb = getShowcaseBreadcrumb();

        await userEvent.click(within(breadcrumb).getByText("Sub"));

        await expect(
          screen.findByRole("button", { name: "Open grouping Deep" }),
        ).resolves.toBeInTheDocument();
      });
    },
  showcaseBreadcrumbReturnsTopLevel =
    async function showcaseBreadcrumbReturnsTopLevel(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickOpenGrouping("Sub");

        const breadcrumb = getShowcaseBreadcrumb();

        await userEvent.click(within(breadcrumb).getByText("My showcase"));

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
      });
    },
  retiredEditUrlKeepsDrill =
    async function retiredEditUrlKeepsDrill(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
        await clickOpenGrouping("Sub");

        expect(groupingCard("Deep")).toBeInTheDocument();
        expect(screen.getByTestId("pathname")).toHaveTextContent(
          SHOWCASE_ROUTES.showcase(1),
        );

        await waitFor(() => {
          expect(currentSearch()).toBe("?node=20");
        });
      });
    },
  scenarioCases = [
    {
      scenario: categoriesExpandInline,
      title: "categories expand inline but groupings still drill",
    },
    {
      scenario: expandedRootShowsGroupingCards,
      title: "the expanded root shows its grouping cards",
    },
    {
      scenario: groupingMergesReorderChrome,
      title: "a grouping merges its reorder chrome into one folio header",
    },
    {
      scenario: groupingFooterCarriesContents,
      title:
        "a grouping footer carries the contents while the header carries only the name",
    },
    {
      scenario: breadcrumbGoesBackToRoot,
      title: "clicking a grouping drills in; the breadcrumb goes back",
    },
    {
      scenario: categorySegmentIsPlainText,
      title: "the category segment is plain text and never navigates",
    },
    {
      scenario: breadcrumbJumpsToAncestor,
      title: "the breadcrumb jumps straight to an ancestor grouping level",
    },
    {
      scenario: showcaseBreadcrumbReturnsTopLevel,
      title: "the showcase breadcrumb returns to the top level",
    },
    {
      scenario: retiredEditUrlKeepsDrill,
      title: "a retired edit URL redirects to the view and keeps the drill",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
