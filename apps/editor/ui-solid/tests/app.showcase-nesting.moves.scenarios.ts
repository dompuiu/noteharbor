import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import nestingDrawerSupportModule from "./app.showcase-nesting.drawer.support";
import nestingMenuSupportModule from "./app.showcase-nesting.menu.support";
import nestingSupportModule from "./app.showcase-nesting.support";
import runWithSetupModule from "./support/run-with-setup";

const {
    CATEGORY_NODE_ID,
    EMPTY_GROUP_NODE_ID,
    GOLD_GROUP_NODE_ID,
    MOVE_TO_CATEGORY_POSITION,
    MOVE_WITHIN_CATEGORY_POSITION,
    NESTED_NOTE_NODE_ID,
    NOTE_A_NODE_ID,
    drop,
    requireElement,
    setupTest,
  } = nestingSupportModule,
  { dragCellOnto, renderShowcaseWithGrouping, waitForMoveNodeCall } =
    nestingDrawerSupportModule,
  {
    dragNestedNoteToAncestorRail,
    dropOnAncestorLevelChip,
    moveOption,
    openMoveIntoDialog,
  } = nestingMenuSupportModule,
  { moveNode } = apiModule,
  confirmMoveDialog = async function confirmMoveDialog(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Move",
      }),
    );
  },
  chooseMoveOptionAndConfirm = async function chooseMoveOptionAndConfirm(
    user: UserEvent,
    dialog: LockedHTMLElement,
    name: string,
  ): Promise<void> {
    await user.click(moveOption(dialog, name));
    await confirmMoveDialog(user, dialog);
  },
  expectDefaultMoveLevelIsSummer = function expectDefaultMoveLevelIsSummer(
    dialog: LockedHTMLElement,
  ): void {
    const content = within(domTypeGuards.requireHTMLElement(dialog)),
      selectedLabel = requireElement(
        content.getByRole("radio", { checked: true }).closest("label"),
      );

    expect(selectedLabel.textContent).toContain("Summer");
  },
  expectGroupingMoveOptions = function expectGroupingMoveOptions(
    dialog: LockedHTMLElement,
  ): void {
    expect(moveOption(dialog, "Summer")).not.toBeDisabled();
    expect(moveOption(dialog, "Gold")).toBeDisabled();
    expect(moveOption(dialog, "Deep")).toBeDisabled();
  },
  expectDialogClosed = async function expectDialogClosed(): Promise<void> {
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  },
  clickUndo = async function clickUndo(): Promise<void> {
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Undo" }));
  },
  mockMoveFailure = function mockMoveFailure(): void {
    vi.mocked(moveNode).mockRejectedValueOnce(
      new Error("Parent node not found."),
    );
  },
  openGoldGrouping = async function openGoldGrouping(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Open grouping Gold" }),
    );
    await screen.findByRole("button", { name: "1910 · 10" });
  },
  menuMovesIntoGrouping =
    async function menuMovesIntoGrouping(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "1 2020");

          expect(
            within(dialog).getByText(/Move “1 2020” into/),
          ).toBeInTheDocument();

          await chooseMoveOptionAndConfirm(user, dialog, "Gold");
          await waitForMoveNodeCall(NOTE_A_NODE_ID, GOLD_GROUP_NODE_ID, 2);
          await expectDialogClosed();
        }
      });
    },
  dialogDefaultsToCurrentLevel =
    async function dialogDefaultsToCurrentLevel(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "1 2020");

          expectDefaultMoveLevelIsSummer(dialog);
          await confirmMoveDialog(user, dialog);
          await waitForMoveNodeCall(
            NOTE_A_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_WITHIN_CATEGORY_POSITION,
          );
        }
      });
    },
  toastOffersUndo = async function toastOffersUndo(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await renderShowcaseWithGrouping("Empty");

      const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

      drop(target, dataTransfer);
      await waitForMoveNodeCall(NOTE_A_NODE_ID, EMPTY_GROUP_NODE_ID, 0);

      await clickUndo();

      await waitFor(() => {
        expect(moveNode).toHaveBeenLastCalledWith(
          NOTE_A_NODE_ID,
          CATEGORY_NODE_ID,
          2,
        );
      });
    });
  },
  ancestorRailMovesNoteOut =
    async function ancestorRailMovesNoteOut(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");
        await openGoldGrouping(user);

        {
          const { dataTransfer, rail } = dragNestedNoteToAncestorRail();

          dropOnAncestorLevelChip(rail, dataTransfer);
          await waitForMoveNodeCall(
            NESTED_NOTE_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_TO_CATEGORY_POSITION,
          );
        }
      });
    },
  groupingDialogAllowsAncestors =
    async function groupingDialogAllowsAncestors(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await renderShowcaseWithGrouping("Gold");

        {
          const dialog = await openMoveIntoDialog(user, "Gold");

          expectGroupingMoveOptions(dialog);
          await chooseMoveOptionAndConfirm(user, dialog, "Summer");
          await waitForMoveNodeCall(
            GOLD_GROUP_NODE_ID,
            CATEGORY_NODE_ID,
            MOVE_WITHIN_CATEGORY_POSITION,
          );
        }
      });
    },
  failedMoveRestoresCard =
    async function failedMoveRestoresCard(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockMoveFailure();
        await renderShowcaseWithGrouping("Empty");

        const { dataTransfer, target } = dragCellOnto("Open grouping Empty");

        drop(target, dataTransfer);

        await waitFor(() => {
          expect(
            screen.getAllByText("Parent node not found.").length,
          ).toBeGreaterThan(0);
        });

        expect(
          screen.getByRole("button", { name: "2020 · 1" }),
        ).toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: menuMovesIntoGrouping,
      title: "the item menu moves a card into another grouping",
    },
    {
      scenario: dialogDefaultsToCurrentLevel,
      title: "the move dialog defaults to the current level",
    },
    {
      scenario: toastOffersUndo,
      title: "the success toast offers Undo for the previous position",
    },
    {
      scenario: ancestorRailMovesNoteOut,
      title: "the ancestor rail moves a nested note out to its category",
    },
    {
      scenario: groupingDialogAllowsAncestors,
      title:
        "a grouping's move dialog enables ancestors and refuses its own subtree",
    },
    {
      scenario: failedMoveRestoresCard,
      title: "a failed move restores the card and reports the error",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
