import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import showcaseNotesSupport from "./app.showcase-notes.support";

const {
    NOTE_A,
    NOTE_A_ID,
    NOTE_B,
    NOTE_B_ID,
    NOTE_C,
    NOTE_C_ID,
    filterAndPickNotes,
    openAddDialog,
    setupTest,
  } = showcaseNotesSupport,
  { createCatalogEntry, createShowcaseNode } = apiModule,
  { makeShowcaseNode } = fixturesModule,
  openFilteredPicker = async function openFilteredPicker(): Promise<{
    dialog: HTMLElement;
    filter: LockedHTMLElement;
    user: UserEvent;
  }> {
    const { user, dialog } = await openAddDialog(),
      filter = within(dialog).getByRole("searchbox", {
        name: "Filter Catalog",
      });

    await filterAndPickNotes(user, dialog, filter);
    return { dialog, filter, user };
  },
  mockThreeSelectedNodes = function mockThreeSelectedNodes(): void {
    vi.mocked(createShowcaseNode).mockResolvedValue({
      nodes: [
        makeShowcaseNode({ id: 201, note: NOTE_A, note_id: NOTE_A_ID }),
        makeShowcaseNode({ id: 202, note: NOTE_B, note_id: NOTE_B_ID }),
        makeShowcaseNode({ id: 203, note: NOTE_C, note_id: NOTE_C_ID }),
      ],
    });
  },
  mockTwoSelectedNodes = function mockTwoSelectedNodes(): void {
    vi.mocked(createShowcaseNode).mockResolvedValue({
      nodes: [
        makeShowcaseNode({ id: 201, note: NOTE_A, note_id: NOTE_A_ID }),
        makeShowcaseNode({ id: 202, note: NOTE_B, note_id: NOTE_B_ID }),
      ],
    });
  },
  expectSelectionsAdded =
    async function expectSelectionsAdded(): Promise<void> {
      await waitFor(() => {
        expect(createShowcaseNode).toHaveBeenCalledWith(1, {
          note_ids: [NOTE_A_ID, NOTE_B_ID, NOTE_C_ID],
          parent_id: 10,
          type: "notes",
        });
      });
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });

      await expect(
        screen.findByRole("button", { name: "Pick 22 · 1917 · 1 leu" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "All (3)" }),
      ).toBeInTheDocument();
    },
  expectTwoNotesCreated =
    async function expectTwoNotesCreated(): Promise<void> {
      await waitFor(() => {
        expect(createShowcaseNode).toHaveBeenCalledWith(1, {
          note_ids: [NOTE_A_ID, NOTE_B_ID],
          parent_id: 10,
          type: "notes",
        });
      });
    },
  expectAddSelectedButton = function expectAddSelectedButton(
    dialog: LockedHTMLElement,
    label: string,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: label,
      }),
    ).toBeInTheDocument();
  },
  mockPlaceholderCatalogEntry = function mockPlaceholderCatalogEntry(): void {
    vi.mocked(createCatalogEntry).mockResolvedValue({
      node: makeShowcaseNode({
        entry: {
          catalog_number: "500",
          denomination: "",
          issue_date: "",
          notes: "",
          source: "",
        },
        id: 301,
        node_type: "catalog_entry",
      }),
    });
  },
  clickPlaceholderTab = async function clickPlaceholderTab(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("tab", {
        name: "Placeholder",
      }),
    );
  },
  fillPlaceholderAndSubmit = async function fillPlaceholderAndSubmit(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await clickPlaceholderTab(user, dialog);
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Catalog numbers",
      ),
      "500",
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add 1 placeholder",
      }),
    );
  },
  expectPlaceholderCreated =
    async function expectPlaceholderCreated(): Promise<void> {
      await waitFor(() => {
        expect(createCatalogEntry).toHaveBeenCalledWith(1, {
          entry: {
            catalog_number: "500",
            denomination: "",
            issue_date: "",
            notes: "",
            source: "",
          },
          parentId: 10,
        });
      });

      await expect(
        screen.findByRole("button", {
          name: /is unseen\. Replace with note/,
        }),
      ).resolves.toBeInTheDocument();
    },
  selectionsAccumulateAcrossFilters =
    async function selectionsAccumulateAcrossFilters(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockThreeSelectedNodes();

        const { user, dialog } = await openFilteredPicker();

        await user.click(
          within(dialog).getByRole("button", { name: "Add selected (3)" }),
        );
        await expectSelectionsAdded();
      });
    },
  deselectAllRemovesFilteredPicks =
    async function deselectAllRemovesFilteredPicks(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockTwoSelectedNodes();

        const { user, dialog } = await openFilteredPicker();

        expectAddSelectedButton(dialog, "Add selected (3)");
        await user.click(
          within(dialog).getByRole("checkbox", {
            name: "Select all visible notes",
          }),
        );
        expectAddSelectedButton(dialog, "Add selected (2)");
        await user.click(
          within(dialog).getByRole("button", { name: "Add selected (2)" }),
        );
        await expectTwoNotesCreated();
      });
    },
  placeholderTabCreatesPlanned =
    async function placeholderTabCreatesPlanned(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockPlaceholderCatalogEntry();

        const { user, dialog } = await openAddDialog();

        await fillPlaceholderAndSubmit(user, dialog);
        await expectPlaceholderCreated();
      });
    },
  scenarioCases = [
    {
      scenario: selectionsAccumulateAcrossFilters,
      title:
        "selections accumulate across filters, then Add selected writes at once",
    },
    {
      scenario: deselectAllRemovesFilteredPicks,
      title: "deselect all removes only the currently filtered picks",
    },
    {
      scenario: placeholderTabCreatesPlanned,
      title: "the Placeholder tab creates planned placeholders with no note",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
