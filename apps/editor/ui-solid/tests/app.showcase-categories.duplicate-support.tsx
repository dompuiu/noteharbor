import { screen, waitFor, within } from "./support/solid-testing-library";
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
  expectDialogFocusInside = async function expectDialogFocusInside(
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(dialog).toContainElement(
        requireHTMLElement(document.activeElement),
      );
    });
  },
  expectDuplicateCategoryRadioState =
    function expectDuplicateCategoryRadioState(
      dialog: LockedHTMLElement,
    ): void {
      const element = within(domTypeGuards.requireHTMLElement(dialog));

      expect(element.getByRole("radio", { name: /Third/ })).toBeDisabled();
      expect(element.getByRole("radio", { name: /Second/ })).toBeChecked();
    },
  expectDuplicateCategoryText = async function expectDuplicateCategoryText(
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const element = within(domTypeGuards.requireHTMLElement(dialog));

    await expect(
      element.findByText("Already in this showcase"),
    ).resolves.toBeInTheDocument();
    expect(element.getByText("0 entries")).toBeInTheDocument();
    expect(element.getByText("2 entries")).toBeInTheDocument();
  },
  expectDuplicateCategoryDialogOptions =
    async function expectDuplicateCategoryDialogOptions(
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await expectDialogFocusInside(dialog);
      await expectDuplicateCategoryText(dialog);
      expectDuplicateCategoryRadioState(dialog);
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
  expectDuplicateNodeRequested =
    async function expectDuplicateNodeRequested(): Promise<void> {
      await waitFor(() => {
        expect(duplicateNode).toHaveBeenCalledWith(
          SUMMER_NODE.id,
          2,
          undefined,
        );
      });
    },
  expectDuplicateListsReloaded =
    async function expectDuplicateListsReloaded(): Promise<void> {
      await waitFor(() => {
        expect(getShowcases).toHaveBeenCalledTimes(2);
        expect(getCategories).toHaveBeenCalledTimes(2);
      });
    },
  expectCategoryDuplicateCompleted =
    async function expectCategoryDuplicateCompleted(): Promise<void> {
      await expectDuplicateNodeRequested();

      await expect(
        screen.findByText("Duplicated Summer to Second"),
      ).resolves.toBeInTheDocument();

      await expectDuplicateListsReloaded();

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
