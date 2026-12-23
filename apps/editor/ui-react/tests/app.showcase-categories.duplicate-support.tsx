import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import categoriesSupport from "./app.showcase-categories.support";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";

const { SUMMER_NODE, requireHTMLElement } = categoriesSupport,
  { duplicateNode, getCategories, getShowcases } = apiModule,
  openDuplicateCategoryDialog = async function openDuplicateCategoryDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", { name: "Actions for Summer" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
    );
    return screen.findByRole("dialog");
  },
  expectDuplicateCategoryDialogOptions =
    async function expectDuplicateCategoryDialogOptions(
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await waitFor(() => {
        expect(dialog).toContainElement(
          requireHTMLElement(document.activeElement),
        );
      });

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByText(
          "Already in this showcase",
        ),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: /Third/,
        }),
      ).toBeDisabled();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: /Second/,
        }),
      ).toBeChecked();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText("0 entries"),
      ).toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByText("2 entries"),
      ).toBeInTheDocument();
    },
  confirmDuplicateCategory = async function confirmDuplicateCategory(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const duplicateButton = within(
      domTypeGuards.requireHTMLElement(dialog),
    ).getByRole("button", {
      name: "Duplicate",
    });

    await waitFor(() => {
      expect(duplicateButton).toBeEnabled();
    });
    await user.click(duplicateButton);
  },
  expectCategoryDuplicateCompleted =
    async function expectCategoryDuplicateCompleted(): Promise<void> {
      await waitFor(() => {
        expect(duplicateNode).toHaveBeenCalledWith(
          SUMMER_NODE.id,
          2,
          undefined,
        );
      });

      await expect(
        screen.findByText("Duplicated Summer to Second"),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(getShowcases).toHaveBeenCalledTimes(2);
        expect(getCategories).toHaveBeenCalledTimes(2);
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Summer" }),
      ).toBeInTheDocument();
    },
  attemptRefusedCategoryDuplicate =
    async function attemptRefusedCategoryDuplicate(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      const duplicateButton = within(
        domTypeGuards.requireHTMLElement(dialog),
      ).getByRole("button", {
        name: "Duplicate",
      });

      await waitFor(() => {
        expect(duplicateButton).toBeEnabled();
      });
      await user.click(duplicateButton);

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
      ).resolves.toHaveTextContent("This category is already in the showcase.");
    },
  categoriesDuplicateSupport = {
    SUMMER_NODE,
    attemptRefusedCategoryDuplicate,
    confirmDuplicateCategory,
    expectCategoryDuplicateCompleted,
    expectDuplicateCategoryDialogOptions,
    openDuplicateCategoryDialog,
  };

export default categoriesDuplicateSupport;
