import { expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import domTypeGuards from "../src/lib/dom-guards";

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
  fillPlaceholderBatch = async function fillPlaceholderBatch(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("tab", {
        name: "Placeholder",
      }),
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Catalog numbers",
      ),
      "22a, 22b",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
      "20 lei",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Notes"),
      "Watch the overprint",
    );

    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByTitle(
        "Watch the overprint",
      ),
    ).toHaveTextContent("Watch the overprint");

    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add 2 placeholders",
      }),
    );
  },
  expectPlaceholderCreationCalls =
    async function expectPlaceholderCreationCalls(): Promise<void> {
      await waitFor(() => {
        expect(createCatalogEntry).toHaveBeenCalledTimes(2);
      });

      expect(createCatalogEntry).toHaveBeenNthCalledWith(1, 1, {
        entry: {
          catalog_number: "22a",
          denomination: "20 lei",
          issue_date: "",
          notes: "Watch the overprint",
          source: "",
        },
        parentId: 10,
      });
      expect(createCatalogEntry).toHaveBeenNthCalledWith(2, 1, {
        entry: {
          catalog_number: "22b",
          denomination: "20 lei",
          issue_date: "",
          notes: "Watch the overprint",
          source: "",
        },
        parentId: 10,
      });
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
    await user.clear(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Denomination",
      ),
      "100 lei",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Source"),
      "Pick catalog",
    );
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText("Notes"),
      "Watch the overprint",
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Save details",
      }),
    );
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
