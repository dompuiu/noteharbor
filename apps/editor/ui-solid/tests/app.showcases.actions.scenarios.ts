import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcasesSupportModule from "./app.showcases.support";

const { deleteShowcase, getShowcases, renameShowcase } = apiModule,
  { makeShowcase } = fixturesModule,
  {
    CATALOG_ROUTES,
    SHOWCASE_ROUTES,
    currentPath,
    fillShowcaseName,
    openDeleteConfirmation,
    renderAt,
    setupTest,
  } = showcasesSupportModule,
  mockRenameShowcase = function mockRenameShowcase(name: string): void {
    vi.mocked(renameShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: 1, name }),
    });
  },
  expectSidebarRenamedTo = async function expectSidebarRenamedTo(
    name: string,
  ): Promise<void> {
    await expect(
      screen.findByRole("link", { name }),
    ).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Summer" }),
    ).not.toBeInTheDocument();
  },
  mockDeleteShowcase = function mockDeleteShowcase(): void {
    vi.mocked(deleteShowcase).mockResolvedValue({
      showcase: makeShowcase({ id: 1 }),
    });
  },
  clickDeleteConfirmation = async function clickDeleteConfirmation(
    user: UserEvent,
    buttonName: string,
  ): Promise<void> {
    const dialog = await openDeleteConfirmation(user);

    await user.click(within(dialog).getByRole("button", { name: buttonName }));
  },
  titleSavesRenamedSidebar =
    async function titleSavesRenamedSidebar(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockRenameShowcase("Winter");
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await fillShowcaseName(user, "Winter");
        await user.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => {
          expect(renameShowcase).toHaveBeenCalledWith(1, "Winter");
        });

        await expectSidebarRenamedTo("Winter");
      });
    },
  enterAlsoSavesName = async function enterAlsoSavesName(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockRenameShowcase("Spring");
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await fillShowcaseName(user, "Spring{Enter}");

      await waitFor(() => {
        expect(renameShowcase).toHaveBeenCalledWith(1, "Spring");
      });
    });
  },
  cancelClosesWithoutRenaming =
    async function cancelClosesWithoutRenaming(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await fillShowcaseName(user, "Winter");
        await user.click(screen.getByRole("button", { name: "Cancel" }));

        expect(renameShowcase).not.toHaveBeenCalled();
        expect(
          screen.getByRole("button", { name: "Rename showcase: Summer" }),
        ).toBeInTheDocument();
        expect(
          screen.queryByLabelText("Showcase name"),
        ).not.toBeInTheDocument();
      });
    },
  deleteConfirmsAndOpensNext =
    async function deleteConfirmsAndOpensNext(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        mockDeleteShowcase();
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickDeleteConfirmation(user, "Delete");

        await waitFor(() => {
          expect(deleteShowcase).toHaveBeenCalledWith(1);
        });
        await waitFor(() => {
          expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(2));
        });
      });
    },
  deletingLastGoesToFirstCollection =
    async function deletingLastGoesToFirstCollection(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        vi.mocked(getShowcases).mockResolvedValue({
          showcases: [makeShowcase({ id: 1, name: "Only" })],
        });
        mockDeleteShowcase();
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await clickDeleteConfirmation(user, "Delete");

        await waitFor(() => {
          expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
        });
      });
    },
  cancelKeepsShowcase = async function cancelKeepsShowcase(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderAt(SHOWCASE_ROUTES.showcase(1));
      await clickDeleteConfirmation(user, "Cancel");

      expect(deleteShowcase).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  },
  categoriesRouteFallsThrough =
    async function categoriesRouteFallsThrough(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt("/portfolio/categories");

        await waitFor(() => {
          expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
        });

        await expect(
          screen.findByText("Collection screen"),
        ).resolves.toBeInTheDocument();
      });
    },
  groupingsRouteFallsThrough =
    async function groupingsRouteFallsThrough(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt("/portfolio/groupings");

        await waitFor(() => {
          expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
        });

        await expect(
          screen.findByText("Collection screen"),
        ).resolves.toBeInTheDocument();
      });
    },
  renameCases = [
    {
      scenario: titleSavesRenamedSidebar,
      title: "the title opens the rename form and Save updates the sidebar",
    },
    {
      scenario: enterAlsoSavesName,
      title: "enter also saves the name",
    },
    {
      scenario: cancelClosesWithoutRenaming,
      title: "cancel closes the form without renaming",
    },
  ],
  deleteCases = [
    {
      scenario: deleteConfirmsAndOpensNext,
      title: "confirms, deletes, and opens the next showcase in order",
    },
    {
      scenario: deletingLastGoesToFirstCollection,
      title:
        "deleting the last remaining showcase goes to the first collection",
    },
    {
      scenario: cancelKeepsShowcase,
      title: "cancelling the confirmation keeps the showcase",
    },
  ],
  retiredCases = [
    {
      scenario: categoriesRouteFallsThrough,
      title: "/portfolio/categories falls through to the first collection",
    },
    {
      scenario: groupingsRouteFallsThrough,
      title: "/portfolio/groupings falls through to the first collection",
    },
  ],
  scenarios = { deleteCases, renameCases, retiredCases };

export default scenarios;
