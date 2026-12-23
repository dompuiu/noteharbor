import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

// The keyboard tests drive the real shell (sidebar + routes) with the web API
// Mocked. A showcase is one editable view now, so the shortcuts only move focus,
// Open cards, and open the same merged Add dialog a click would.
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
      getAllNotes: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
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

const { SHOWCASE_ROUTES, renderAt, search, setupTest } =
    showcaseKeyboardSupport,
  {
    openDeepGrouping,
    openPreviewWithKey,
    openShowcaseNameAndPressDown,
    openShowcaseRename,
  } = showcaseKeyboardInteractions;

describe("opening the focused card", () => {
  test("enter opens a focused grouping card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const sub = await screen.findByRole("button", {
        name: "Open grouping Sub",
      });

      act(() => {
        sub.focus();
      });
      await userEvent.keyboard("{Enter}");

      await waitFor(() => {
        expect(search()).toBe("?node=20");
      });
    });
  });

  test("the Enter and Space keys open the preview on a note card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const card = await screen.findByRole("button", { name: "1917 · 1 leu" });
      await openPreviewWithKey(card, "{Enter}");

      await expect(
        screen.findByRole("button", { name: "Close preview" }),
      ).resolves.toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", { name: "Close preview" }),
      );

      await waitFor(() => {
        expect(search()).toBe("");
      });

      await openPreviewWithKey(card, " ");

      act(() => {
        card.blur();
      });
    });
  });
});

describe("escape and focus restoration", () => {
  test("escape clears the card focus, then goes up a level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const deep = await openDeepGrouping();
      fireEvent.keyDown(document.body, { key: "Escape" });

      expect(deep).not.toHaveFocus();
      expect(search()).toBe("?node=20");

      fireEvent.keyDown(document.body, { key: "Escape" });

      await waitFor(() => {
        expect(search()).toBe("");
      });

      await expect(
        screen.findByRole("button", { name: "Open grouping Sub" }),
      ).resolves.toHaveFocus();
    });
  });

  test("the breadcrumb restores focus to the card you left", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );
      await screen.findByRole("button", { name: "1930 · 10 lei" });

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Open grouping Sub" }),
        ).toHaveFocus();
      });
    });
  });
});

describe("header focus", () => {
  test("down arrow in the showcase name moves focus to the first card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      {
        const first = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        });
        await openShowcaseNameAndPressDown(user);

        expect(first).toHaveFocus();
      }
    });
  });

  test("an unchanged name cancels without renaming the showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      {
        const field = await openShowcaseRename(user);

        expect(field).toHaveValue("My showcase");
      }

      await user.click(screen.getByRole("button", { name: "Save" }));

      await expect(
        screen.findByRole("button", {
          name: "Rename showcase: My showcase",
        }),
      ).resolves.toBeInTheDocument();
      expect(screen.queryByLabelText("Showcase name")).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "My showcase" }),
      ).toBeInTheDocument();
    });
  });
});
