import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
import userEvent from "@testing-library/user-event";

// The photo-size tests render the real shell at a showcase route with the web
// API mocked. The other screens are stubbed so the assertions land on the
// Showcase header control and its shared grid.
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

const {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "Summer" })],
    });
    const childNode = makeShowcaseNode({
      id: 11,
      note: makeNote({ denomination: "1", id: 100, issue_date: "1917" }),
      note_id: 100,
      parent_node_id: 10,
    });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        makeShowcaseNode({
          category_id: 1,
          children: [childNode],
          id: 10,
          name: "Summer",
          node_type: "category",
        }),
      ],
      showcase_id: 1,
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
  },
  PHOTO_SIZE_STORAGE_KEY = "noteharbor.showcasePhotoSize",
  ShowcaseShellContent = function ShowcaseShellContent(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <ShowcaseShellContent />
      </MemoryRouter>,
    );
  },
  photoSizeGroup = function photoSizeGroup(): Pick<typeof screen, "getByRole"> {
    return within(screen.getByRole("group", { name: "Photo size" }));
  },
  gridMinWidth = function gridMinWidth(): string {
    return screen
      .getAllByTestId("showcase-grid")[0]
      .style.getPropertyValue("--showcase-card-min");
  },
  reloadShowcase = function reloadShowcase(
    view: { readonly unmount: () => void },
    path: string,
  ): void {
    view.unmount();
    renderAt(path);
  };

describe("the showcase photo size control", () => {
  test("offers Small, Medium, and Large with Small the default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const group = await screen.findByRole("group", { name: "Photo size" });

      expect(within(group).getByRole("radio", { name: "Small" })).toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Medium" }),
      ).not.toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Large" }),
      ).not.toBeChecked();
      expect(gridMinWidth()).toBe("200px");
    });
  });

  test("resizes the grid and is remembered across a reload", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        view = renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("group", { name: "Photo size" });
      await user.click(photoSizeGroup().getByRole("radio", { name: "Large" }));

      expect(gridMinWidth()).toBe("480px");
      expect(localStorage.getItem(PHOTO_SIZE_STORAGE_KEY)).toBe("large");

      // Simulate a reload: remount against the same browser storage.
      reloadShowcase(view, SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("group", { name: "Photo size" });

      expect(
        photoSizeGroup().getByRole("radio", { name: "Large" }),
      ).toBeChecked();
      expect(gridMinWidth()).toBe("480px");
    });
  });

  test("resizes the grid in edit mode too", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

      await screen.findByRole("group", { name: "Photo size" });
      await user.click(photoSizeGroup().getByRole("radio", { name: "Medium" }));

      expect(gridMinWidth()).toBe("320px");
    });
  });

  test("an unknown remembered value falls back to Small", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem(PHOTO_SIZE_STORAGE_KEY, "gigantic");
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("group", { name: "Photo size" });

      expect(
        photoSizeGroup().getByRole("radio", { name: "Small" }),
      ).toBeChecked();
      expect(gridMinWidth()).toBe("200px");
    });
  });

  test("prints each size as the S / M / L letter in the pill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const group = await screen.findByRole("group", { name: "Photo size" });

      expect(within(group).getByText("S")).toBeInTheDocument();
      expect(within(group).getByText("M")).toBeInTheDocument();
      expect(within(group).getByText("L")).toBeInTheDocument();
    });
  });
});
