/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-notes support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { render, screen, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import routesModule from "../src/lib/routes";
import showcasesModule from "../src/lib/showcases";
import { vi } from "vitest";

const {
    createShowcaseNode,
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  note = function note(
    overrides: Readonly<Partial<DomainTypes.Note>>,
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      denomination: "1 leu",
      id: 0,
      issue_date: "1917",
      ...overrides,
    });
  },
  categoryNode = function categoryNode(
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children,
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return renderShowcaseRoute(path, (children) => (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent>{children()}</ShellContent>
        </ShowcasesProvider>
      </CollectionsProvider>
    ));
  },
  openAddDialog = async function openAddDialog(): Promise<{
    dialog: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("link", { name: "Kingdom" });
    await user.click(
      await screen.findByRole("button", { name: "Add a note or placeholder" }),
    );
    {
      const dialog = await screen.findByRole("dialog", {
        name: "Add to “Summer”",
      });
      await within(dialog).findByText("1 leu · 1917");
      return { dialog, user };
    }
  },
  NOTE_A_ID = 101,
  NOTE_B_ID = 102,
  NOTE_C_ID = 103,
  NOTE_D_ID = 104,
  NOTE_E_ID = 105,
  NOTE_A = note({
    catalog_number: "22",
    id: NOTE_A_ID,
    issue_date: "1917",
  }),
  NOTE_B = note({
    catalog_number: "22a",
    id: NOTE_B_ID,
    issue_date: "1920",
  }),
  NOTE_C = note({
    catalog_number: "220",
    denomination: "2 lei",
    id: NOTE_C_ID,
    issue_date: "1920",
  }),
  NOTE_D = note({
    catalog_number: "500",
    denomination: "100 lei",
    id: NOTE_D_ID,
    issue_date: "1943",
  }),
  NOTE_E = note({
    catalog_number: "M1",
    denomination: "5 lei",
    id: NOTE_E_ID,
    issue_date: "1950",
  }),
  filterAndPickNotes = async function filterAndPickNotes(
    user: ReturnType<typeof userEvent.setup>,
    dialog: LockedHTMLElement,
    filter: LockedHTMLElement,
  ): Promise<void> {
    await user.type(domTypeGuards.requireElement(filter), "22{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: "Select all visible notes",
      }),
    );
    await user.type(domTypeGuards.requireElement(filter), "220{Enter}");
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("checkbox", {
        name: /2 lei · 1920/,
      }),
    );
  },
  collectionNotes = function collectionNotes(
    collection: DomainTypes.Collection,
  ): readonly DomainTypes.Note[] {
    let value = [NOTE_D, NOTE_E];
    if (collection.id === 1) {
      value = [NOTE_A, NOTE_B, NOTE_C];
    }
    return value.map((entry) => {
      const returnValue = {
        ...entry,
        collection_id: collection.id,
        collection_name: collection.name,
        collection_order: collection.id,
      };
      return returnValue;
    });
  },
  mockAllNotes = function mockAllNotes(): void {
    vi.mocked(getAllNotes).mockImplementation(async (collections) => {
      await Promise.resolve();
      const returnValue = {
        notes: collections.flatMap((collection) => collectionNotes(collection)),
      };
      return returnValue;
    });
  },
  setupBaseMocks = function setupBaseMocks(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Kingdom" }),
        makeCollection({ id: 2, name: "Inflation" }),
      ],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "My showcase" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [categoryNode()],
      showcase_id: 1,
    });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    setupBaseMocks();
    mockAllNotes();
    vi.mocked(createShowcaseNode).mockResolvedValue({ nodes: [] });
  },
  openItemMenu = async function openItemMenu(): Promise<UserEvent> {
    const user = userEvent.setup();
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        categoryNode([
          makeShowcaseNode({ id: 40, note: NOTE_A, note_id: NOTE_A_ID }),
        ]),
      ],
      showcase_id: 1,
    });

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await user.click(
      await screen.findByRole("button", { name: /Actions for 1 leu/ }),
    );
    return user;
  },
  showcaseNotesSupport = {
    NOTE_A,
    NOTE_A_ID,
    NOTE_B,
    NOTE_B_ID,
    NOTE_C,
    NOTE_C_ID,
    categoryNode,
    filterAndPickNotes,
    openAddDialog,
    openItemMenu,
    setupTest,
  };

export default showcaseNotesSupport;
