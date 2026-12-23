import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcasesSupportModule from "./app.showcases.support";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      deleteShowcase: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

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
  } = showcasesSupportModule;

describe("renaming a showcase", () => {
  test("the title opens the rename form and Save updates the sidebar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(renameShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1, name: "Winter" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Winter");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(renameShowcase).toHaveBeenCalledWith(1, "Winter");
      });

      await expect(
        screen.findByRole("link", { name: "Winter" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Summer" }),
      ).not.toBeInTheDocument();
    });
  });

  test("enter also saves the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(renameShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1, name: "Spring" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Spring{Enter}");

      await waitFor(() => {
        expect(renameShowcase).toHaveBeenCalledWith(1, "Spring");
      });
    });
  });

  test("cancel closes the form without renaming", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await fillShowcaseName(user, "Winter");
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(renameShowcase).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Rename showcase: Summer" }),
      ).toBeInTheDocument();
      expect(screen.queryByLabelText("Showcase name")).not.toBeInTheDocument();
    });
  });
});

describe("deleting a showcase", () => {
  test("confirms, deletes, and opens the next showcase in order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1 }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(deleteShowcase).toHaveBeenCalledWith(1);
      });
      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(2));
      });
    });
  });

  test("deleting the last remaining showcase goes to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getShowcases).mockResolvedValue({
        showcases: [makeShowcase({ id: 1, name: "Only" })],
      });
      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1 }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });
    });
  });

  test("cancelling the confirmation keeps the showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openDeleteConfirmation(user);
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(deleteShowcase).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("retired routes", () => {
  test("/portfolio/categories falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/categories");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection screen"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("/portfolio/groupings falls through to the first collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt("/portfolio/groupings");

      await waitFor(() => {
        expect(currentPath()).toBe(CATALOG_ROUTES.collection(1));
      });

      await expect(
        screen.findByText("Collection screen"),
      ).resolves.toBeInTheDocument();
    });
  });
});
