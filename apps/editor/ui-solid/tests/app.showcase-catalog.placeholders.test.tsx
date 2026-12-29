import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogPlaceholderSupportModule from "./app.showcase-catalog.placeholder-support";
import catalogSupportModule from "./app.showcase-catalog.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { deleteNode, updateCatalogEntry } = apiModule,
  { makeShowcaseNode } = fixturesModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ENTRY_NODE_ID, categoryNode, entryNode } = catalogFixturesModule,
  {
    expectPlaceholderCreationCalls,
    fillPlaceholderBatch,
    fillPlaceholderDetails,
    mockPlaceholderCreation,
    openAddPlaceholderDialog,
    openEditPlaceholderDialog,
    removeShellFromMenu,
  } = catalogPlaceholderSupportModule,
  { openShowcase, renderAt, setupTest } = catalogSupportModule,
  mergedAddDialogCreates =
    async function mergedAddDialogCreates(): Promise<void> {
      const user = userEvent.setup();

      mockPlaceholderCreation();
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const dialog = await openAddPlaceholderDialog(user);

        await fillPlaceholderBatch(user, dialog);
        await expectPlaceholderCreationCalls();
      }
    },
  shellShowsNoSpecimen = async function shellShowsNoSpecimen(): Promise<void> {
    await openShowcase([
      categoryNode([
        entryNode(ENTRY_NODE_ID, {
          catalog_number: "25d",
          denomination: "10 lei",
          issue_date: "1921",
        }),
      ]),
    ]);

    expect(
      screen.queryByRole("button", { name: /notes on this entry/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /choose the primary/i }),
    ).not.toBeInTheDocument();
  },
  shellEntry = function shellEntry(
    overrides: ShellEntryOverrides = {},
  ): ReturnType<typeof entryNode> {
    return entryNode(ENTRY_NODE_ID, {
      catalog_number: "25d",
      denomination: "10 lei",
      issue_date: "1921",
      ...overrides,
    });
  },
  shellShowcaseTree = function shellShowcaseTree(): readonly ReturnType<
    typeof categoryNode
  >[] {
    return [categoryNode([shellEntry()])];
  },
  expectShellDetailsUpdateSent =
    async function expectShellDetailsUpdateSent(): Promise<void> {
      await waitFor(() => {
        expect(updateCatalogEntry).toHaveBeenCalledWith(ENTRY_NODE_ID, {
          catalog_number: "25d",
          denomination: "100 lei",
          issue_date: "1921",
          notes: "Watch the overprint",
          source: "Pick catalog",
        });
      });
    },
  expectShellTextUpdated = async function expectShellTextUpdated(
    container: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(
        container.querySelector(".showcase-catalog-line"),
      ).toHaveTextContent("100 lei · 1921");
    });
  },
  editingShellDetailsWrites =
    async function editingShellDetailsWrites(): Promise<void> {
      const user = userEvent.setup(),
        { container } = await openShowcase(shellShowcaseTree());

      vi.mocked(updateCatalogEntry).mockResolvedValue({
        node: shellEntry({
          denomination: "100 lei",
          source: "Pick catalog",
        }),
      });

      {
        const dialog = await openEditPlaceholderDialog(user);

        await fillPlaceholderDetails(user, dialog);
        await expectShellDetailsUpdateSent();
      }
      await expectShellTextUpdated(container);
    },
  mockDeleteShell = function mockDeleteShell(): void {
    vi.mocked(deleteNode).mockResolvedValue({
      node: makeShowcaseNode({ id: 22 }),
    });
  },
  removingShellConfirmsDeletes =
    async function removingShellConfirmsDeletes(): Promise<void> {
      const user = userEvent.setup();

      await openShowcase(shellShowcaseTree());
      mockDeleteShell();

      await removeShellFromMenu(user);

      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(ENTRY_NODE_ID);
      });

      expect(
        screen.queryByRole("button", { name: /25d is unseen/ }),
      ).not.toBeInTheDocument();
    },
  registerPlaceholdersOneViewA = function registerPlaceholdersOneViewA(): void {
    test("the merged Add dialog creates placeholders with metadata and notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, mergedAddDialogCreates);
    });

    test("a shell shows no specimen manager or notes-on-entry affordance", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shellShowsNoSpecimen);
    });

    test("editing shell details writes immediately from its menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, editingShellDetailsWrites);
    });
  },
  registerPlaceholdersOneViewB = function registerPlaceholdersOneViewB(): void {
    test("removing a shell confirms and deletes immediately", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, removingShellConfirmsDeletes);
    });
  };

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
interface ShellEntryOverrides {
  readonly catalog_number?: string;
  readonly denomination?: string;
  readonly issue_date?: string;
  readonly source?: string;
}

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-catalog.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.noteEditForm;
});

describe("placeholders in the one view", () => {
  registerPlaceholdersOneViewA();
  registerPlaceholdersOneViewB();
});
