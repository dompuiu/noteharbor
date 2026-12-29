import { screen, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../src/lib/dom-guards";

const openAddGroupingDialog = async function openAddGroupingDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(
      screen.getByRole("button", { name: "Add a note or placeholder" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("tab", { name: "Grouping" }));
    return dialog;
  },
  fillAndAddGrouping = async function fillAndAddGrouping(
    user: UserEvent,
    dialog: LockedHTMLElement,
    name: string,
  ): Promise<void> {
    await user.type(
      within(domTypeGuards.requireHTMLElement(dialog)).getByLabelText(
        "Grouping name",
      ),
      name,
    );
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Add grouping",
      }),
    );
  },
  renameGroupingTo = async function renameGroupingTo(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Rename grouping…" }),
    );

    const input = screen.getByLabelText("Name");

    await user.clear(input);
    await user.type(input, name);
    await user.click(screen.getByRole("button", { name: "Save name" }));
  },
  removeGroupingViaMenu = async function removeGroupingViaMenu(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Remove grouping…" }),
    );

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));
  },
  showcaseGroupingsEditingModule = {
    fillAndAddGrouping,
    openAddGroupingDialog,
    removeGroupingViaMenu,
    renameGroupingTo,
  };

export default showcaseGroupingsEditingModule;
