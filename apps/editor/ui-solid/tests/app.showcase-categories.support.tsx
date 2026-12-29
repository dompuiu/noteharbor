/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-categories support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { expect, vi } from "vitest";
import { render, screen, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import showcasesModule from "../src/lib/showcases";

var { makeCategory, makeCollection, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  {
    createCategory,
    createShowcaseNode,
    deleteNode,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
    updateNode,
  } = apiModule;

const SUMMER_NODE = makeShowcaseNode({
    category_id: 1,
    id: 10,
    name: "Summer",
    node_type: "category",
  }),
  WINTER_NODE_ID = 11,
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return renderShowcaseRoute(path, (children) => (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent>{children()}</ShellContent>
        </ShowcasesProvider>
      </CollectionsProvider>
    ));
  },
  installBootstrapMocks = function installBootstrapMocks(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({
      categories: [
        makeCategory({ id: 1, name: "Summer", showcase_count: 1 }),
        makeCategory({ id: 2, name: "Vienna", showcase_count: 0 }),
      ],
    });
  },
  installTreeMocks = function installTreeMocks(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [SUMMER_NODE],
      showcase_id: 1,
    });
    vi.mocked(createCategory).mockResolvedValue({
      category: makeCategory({ id: 5, name: "Winter" }),
    });
    vi.mocked(createShowcaseNode).mockResolvedValue({
      node: makeShowcaseNode({
        category_id: 5,
        id: 50,
        name: "Winter",
        node_type: "category",
        position: 2,
      }),
    });
  },
  installNodeMutationMocks = function installNodeMutationMocks(): void {
    vi.mocked(updateNode).mockResolvedValue({
      node: { ...SUMMER_NODE, name: "Monsoon" },
    });
    vi.mocked(deleteNode).mockResolvedValue({
      node: makeShowcaseNode({ id: 10 }),
    });
  },
  installCategoryApiMocks = function installCategoryApiMocks(): void {
    installBootstrapMocks();
    installTreeMocks();
    installNodeMutationMocks();
  },
  requireHTMLElement = function requireHTMLElement(
    value: unknown,
  ): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected an HTML element");
    }
    return value;
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    installCategoryApiMocks();
  },
  openNewCategoryDialog = async function openNewCategoryDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "New category" }),
    );

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: "New category" }),
    ).toBeInTheDocument();

    return dialog;
  },
  openNewCategoryTileAndType = async function openNewCategoryTileAndType(
    user: UserEvent,
    text: string,
  ): Promise<HTMLInputElement> {
    await user.click(
      await screen.findByRole("button", { name: "New category" }),
    );

    const input = screen.getByLabelText<HTMLInputElement>("Category name");

    await user.type(input, text);
    return input;
  },
  renameCategoryFromMenu = async function renameCategoryFromMenu(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Rename category…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.clear(input);
    await user.type(input, name);
    await user.click(screen.getByRole("button", { name: "Save name" }));
  },
  openRenameCategoryInput = async function openRenameCategoryInput(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Rename category…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.click(input);
    return input;
  },
  selectCategoryPoolOptionAndSave =
    async function selectCategoryPoolOptionAndSave(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      await user.click(screen.getByRole("option", { name }));
      await user.click(screen.getByRole("button", { name: "Save name" }));
    },
  mockRootWithWinter = function mockRootWithWinter(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        SUMMER_NODE,
        {
          ...SUMMER_NODE,
          category_id: 2,
          id: 11,
          name: "Winter",
          position: 2,
        },
      ],
      showcase_id: 1,
    });
  },
  expectCategoryHeadings = function expectCategoryHeadings(
    expected: readonly string[],
  ): void {
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading: LockedElement) => heading.textContent);

    expect(headings).toStrictEqual(expected);
  },
  threeShowcasePool = [
    makeShowcase({
      category_ids: [1],
      entry_count: 3,
      id: 1,
      name: "My showcase",
    }),
    makeShowcase({
      category_ids: [],
      entry_count: 0,
      id: 2,
      name: "Second",
    }),
    makeShowcase({
      category_ids: [1],
      entry_count: 2,
      id: 3,
      name: "Third",
    }),
  ],
  mockThreeShowcasePool = function mockThreeShowcasePool(): void {
    vi.mocked(getShowcases).mockResolvedValue({ showcases: threeShowcasePool });
  },
  mockTwoShowcasePool = function mockTwoShowcasePool(): void {
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          category_ids: [1],
          entry_count: 3,
          id: 1,
          name: "My showcase",
        }),
        makeShowcase({
          category_ids: [],
          entry_count: 0,
          id: 2,
          name: "Second",
        }),
      ],
    });
  },
  categoriesSupport = {
    SUMMER_NODE,
    WINTER_NODE_ID,
    expectCategoryHeadings,
    mockRootWithWinter,
    mockThreeShowcasePool,
    mockTwoShowcasePool,
    openNewCategoryDialog,
    openNewCategoryTileAndType,
    openRenameCategoryInput,
    renameCategoryFromMenu,
    renderAt,
    requireHTMLElement,
    selectCategoryPoolOptionAndSave,
    setupTest,
  };

export default categoriesSupport;
