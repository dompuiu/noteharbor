import { expect, vi } from "vitest";
import { screen, waitFor } from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcasesSupportModule from "./app.showcases.support";
import userEvent from "@testing-library/user-event";

const { createShowcase, getShowcaseTree } = apiModule,
  { makeNote, makeShowcaseNode } = fixturesModule,
  {
    CATALOG_ROUTES,
    CREATED_SHOWCASE_ID,
    SHOWCASE_ROUTES,
    currentPath,
    renderAt,
    setupTest,
  } = showcasesSupportModule,
  FIRST_NOTE_ID = 100,
  FIRST_NOTE_NODE_ID = 40,
  SECOND_NOTE_ID = 101,
  SECOND_NOTE_NODE_ID = 41,
  expectCreatedShowcaseOpened =
    async function expectCreatedShowcaseOpened(): Promise<void> {
      await waitFor(() => {
        expect(createShowcase).toHaveBeenCalledTimes(1);
      });
      await waitFor(() => {
        expect(currentPath()).toBe(
          SHOWCASE_ROUTES.showcase(CREATED_SHOWCASE_ID),
        );
      });
    },
  expectCreatedShowcaseInSidebar =
    async function expectCreatedShowcaseInSidebar(): Promise<void> {
      await expect(
        screen.findByRole("link", { name: "Showcase" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Rename showcase: Showcase" }),
      ).toBeInTheDocument();
    },
  expectRetiredEditView =
    async function expectRetiredEditView(): Promise<void> {
      await expect(
        screen.findByRole("button", { name: "Rename showcase: Summer" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Save" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Edit" }),
      ).not.toBeInTheDocument();
    },
  makeTreeNoteNode = function makeTreeNoteNode(
    id: number,
    noteId: number,
    note: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [],
      cover_note: undefined,
      id,
      name: undefined,
      node_type: "note",
      note,
      note_id: noteId,
      parent_node_id: 10,
    });
  },
  summerTreeWithNotes = function summerTreeWithNotes(
    firstNote: DomainTypes.Note,
    secondNote: DomainTypes.Note,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children: [
        makeTreeNoteNode(FIRST_NOTE_NODE_ID, FIRST_NOTE_ID, firstNote),
        makeTreeNoteNode(SECOND_NOTE_NODE_ID, SECOND_NOTE_ID, secondNote),
      ],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  mockTwoNoteTree = function mockTwoNoteTree(): void {
    const firstNote = makeNote({
        denomination: "1",
        id: 100,
        issue_date: "1917",
      }),
      secondNote = makeNote({
        denomination: "5",
        id: 101,
        issue_date: "1920",
      });

    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [summerTreeWithNotes(firstNote, secondNote)],
      showcase_id: 1,
    });
  },
  sidebarListsShowcases =
    async function sidebarListsShowcases(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(CATALOG_ROUTES.collection(1));

        await expect(
          screen.findByRole("link", { name: "Summer" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("link", { name: "Vienna" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New showcase" }),
        ).toBeInTheDocument();
        expect(screen.getByText("Showcases")).toBeInTheDocument();
      });
    },
  openShowcaseMarksCurrentPage =
    async function openShowcaseMarksCurrentPage(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(2));

        const vienna = await screen.findByRole("link", { name: "Vienna" });

        expect(vienna).toHaveAttribute("aria-current", "page");
        expect(
          screen.getByRole("link", { name: "Summer" }),
        ).not.toHaveAttribute("aria-current");
      });
    },
  createdShowcaseOpensEditableView =
    async function createdShowcaseOpensEditableView(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(CATALOG_ROUTES.collection(1));
        await user.click(
          await screen.findByRole("button", { name: "New showcase" }),
        );
        await expectCreatedShowcaseOpened();
        await expectCreatedShowcaseInSidebar();
      });
    },
  rendersEmptyShowcaseView =
    async function rendersEmptyShowcaseView(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByText("This showcase is empty."),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "New category" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Rename showcase: Summer" }),
        ).toBeInTheDocument();
      });
    },
  retiredEditRedirectsToView =
    async function retiredEditRedirectsToView(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=20`);

        await waitFor(() => {
          expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
        });

        await expectRetiredEditView();
      });
    },
  toolbarCountsLoadedTree =
    async function toolbarCountsLoadedTree(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockTwoNoteTree();
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await expect(
          screen.findByRole("button", { name: "All (2)" }),
        ).resolves.toBeInTheDocument();
      });
    },
  sidebarCases = [
    {
      scenario: sidebarListsShowcases,
      title: "lists one item per showcase and a New showcase action",
    },
    {
      scenario: openShowcaseMarksCurrentPage,
      title: "marks the open showcase as the current page",
    },
  ],
  createCases = [
    {
      scenario: createdShowcaseOpensEditableView,
      title: "new showcase posts immediately and opens the one editable view",
    },
  ],
  viewCases = [
    {
      scenario: rendersEmptyShowcaseView,
      title: "renders the empty-showcase message and create-category tile",
    },
    {
      scenario: retiredEditRedirectsToView,
      title:
        "the retired edit route redirects to the same always-editable view",
    },
    {
      scenario: toolbarCountsLoadedTree,
      title: "the toolbar counts the notes in the loaded tree",
    },
  ],
  scenarios = { createCases, sidebarCases, viewCases };

export default scenarios;
