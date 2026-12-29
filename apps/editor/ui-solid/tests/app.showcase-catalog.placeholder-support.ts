import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import domTypeGuards from "../src/lib/dom-guards";

interface PlaceholderCreationPayload {
  readonly entry: {
    readonly catalog_number: string;
    readonly denomination: string;
    readonly issue_date: string;
    readonly notes: string;
    readonly source: string;
  };
  readonly parentId: number;
}

const { createCatalogEntry, getShowcaseTree } = apiModule,
  {
    FIRST_PLACEHOLDER_NODE_ID,
    SECOND_PLACEHOLDER_NODE_ID,
    categoryNode,
    entryNode,
  } = catalogFixturesModule,
  mockPlaceholderCreation = function mockPlaceholderCreation(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [categoryNode()],
      showcase_id: 1,
    });
    vi.mocked(createCatalogEntry)
      .mockResolvedValueOnce({
        node: entryNode(FIRST_PLACEHOLDER_NODE_ID, {
          catalog_number: "22a",
          denomination: "20 lei",
        }),
      })
      .mockResolvedValueOnce({
        node: entryNode(SECOND_PLACEHOLDER_NODE_ID, {
          catalog_number: "22b",
          denomination: "20 lei",
        }),
      });
  },
  openAddPlaceholderDialog = async function openAddPlaceholderDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Add a note or placeholder" }),
    );
    return screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  fillPlaceholderFields = async function fillPlaceholderFields(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const element = within(domTypeGuards.requireHTMLElement(dialog));
    await user.click(element.getByRole("tab", { name: "Placeholder" }));
    await user.type(element.getByLabelText("Catalog numbers"), "22a, 22b");
    await user.type(element.getByLabelText("Denomination"), "20 lei");
    await user.type(element.getByLabelText("Notes"), "Watch the overprint");

    expect(element.getByTitle("Watch the overprint")).toHaveTextContent(
      "Watch the overprint",
    );
  },
  fillPlaceholderBatch = async function fillPlaceholderBatch(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await fillPlaceholderFields(user, dialog);
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add 2 placeholders",
      }),
    );
  },
  placeholderCreationPayload = function placeholderCreationPayload(
    catalogNumber: string,
  ): PlaceholderCreationPayload {
    return {
      entry: {
        catalog_number: catalogNumber,
        denomination: "20 lei",
        issue_date: "",
        notes: "Watch the overprint",
        source: "",
      },
      parentId: 10,
    };
  },
  expectPlaceholderCreationCallsStarted =
    async function expectPlaceholderCreationCallsStarted(): Promise<void> {
      await waitFor(() => {
        expect(createCatalogEntry).toHaveBeenCalledTimes(2);
      });

      expect(createCatalogEntry).toHaveBeenNthCalledWith(
        1,
        1,
        placeholderCreationPayload("22a"),
      );
      expect(createCatalogEntry).toHaveBeenNthCalledWith(
        2,
        1,
        placeholderCreationPayload("22b"),
      );
    },
  expectPlaceholderCards =
    async function expectPlaceholderCards(): Promise<void> {
      await expect(
        screen.findByRole("button", {
          name: /Pick 22a · 1917 · 20 lei is unseen/,
        }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: /Pick 22b · 1917 · 20 lei is unseen/,
        }),
      ).toBeInTheDocument();
    },
  expectPlaceholderCreationCalls =
    async function expectPlaceholderCreationCalls(): Promise<void> {
      await expectPlaceholderCreationCallsStarted();
      await expectPlaceholderCards();
    },
  openEditPlaceholderDialog = async function openEditPlaceholderDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: "Actions for Pick 25d" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Edit details…" }));
    return screen.findByRole("dialog", { name: "Edit placeholder" });
  },
  fillPlaceholderDetails = async function fillPlaceholderDetails(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const element = within(domTypeGuards.requireHTMLElement(dialog));
    await user.clear(element.getByLabelText("Denomination"));
    await user.type(element.getByLabelText("Denomination"), "100 lei");
    await user.type(element.getByLabelText("Source"), "Pick catalog");
    await user.type(element.getByLabelText("Notes"), "Watch the overprint");
    await user.click(element.getByRole("button", { name: "Save details" }));
  },
  removeShellFromMenu = async function removeShellFromMenu(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Actions for Pick 25d" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Remove from showcase…" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
  },
  placeholderSupport = {
    expectPlaceholderCreationCalls,
    fillPlaceholderBatch,
    fillPlaceholderDetails,
    mockPlaceholderCreation,
    openAddPlaceholderDialog,
    openEditPlaceholderDialog,
    removeShellFromMenu,
  };

export default placeholderSupport;
