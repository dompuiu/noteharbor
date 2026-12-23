import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";
import type { JSX } from "react";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { currentSearch, openSub, renderAt, setupTest, shell } =
    presentationSupport,
  { SHOWCASE_ROUTES } = routesModule;

// The read-only presentation tests drive the real shell (sidebar + routes) with
// The web API mocked. The other screens are stubbed so the assertions land on
// The browse canvas, not on their unrelated data loads.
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
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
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
  (): {
    default: ({
      noteId,
      selectedCollectionId,
      onCancel,
      onSaveSuccess,
    }: {
      readonly noteId?: number;
      readonly selectedCollectionId?: number;
      readonly onCancel?: () => void;
      readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
        onCancel,
        onSaveSuccess,
      }: {
        readonly noteId?: number;
        readonly selectedCollectionId?: number;
        readonly onCancel?: () => void;
        readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
      }): JSX.Element => {
        const returnValue = (
          <div data-collection-id={selectedCollectionId} data-note-id={noteId}>
            Note editor screen
            <button type="button" onClick={onCancel}>
              Close
            </button>
            <button
              type="button"
              onClick={() => onSaveSuccess?.({ intent: "return", note: {} })}
            >
              Save and return
            </button>
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("view-mode URL sync", () => {
  test("the root has no node parameter and drilling a grouping adds one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("heading", { name: "Summer" });

      expect(currentSearch()).toBe("");

      await openSub();

      expect(currentSearch()).toBe("?node=20");
    });
  });

  test("the breadcrumb moves back to the expanded root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSub();

      expect(currentSearch()).toBe("?node=20");

      expect(
        screen.queryByRole("button", { name: "Up" }),
      ).not.toBeInTheDocument();

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      expect(currentSearch()).toBe("");
    });
  });

  test("a deep link opens the node named in the URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a category deep link shows the expanded root", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=10`);

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("each drill is a history entry so the browser Back button works", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      history.replaceState(undefined, "", SHOWCASE_ROUTES.showcase(1));
      render(<BrowserRouter>{shell()}</BrowserRouter>);
      await screen.findByRole("button", { name: "Open grouping Sub" });

      await userEvent.click(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      );
      await waitFor(() => {
        expect(location.search).toBe("?node=20");
      });

      act(() => {
        history.back();
      });

      await waitFor(() => {
        expect(location.search).toBe("");
      });

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("edit mode keeps the drill state out of the URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await expect(
        screen.findByRole("button", { name: "Open grouping Sub" }),
      ).resolves.toBeInTheDocument();
      expect(currentSearch()).toBe("");
    });
  });
});
