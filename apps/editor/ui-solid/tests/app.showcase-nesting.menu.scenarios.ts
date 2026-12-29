import { screen, waitFor } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import { expect } from "vitest";
import nestingSupportModule from "./app.showcase-nesting.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

const {
    CATEGORY_NODE_ID,
    MOVE_TO_CATEGORY_POSITION,
    NESTED_NOTE_NODE_ID,
    renderAt,
    setupTest,
  } = nestingSupportModule,
  { moveNode } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  openGoldGroupingAndActions = async function openGoldGroupingAndActions(
    user: UserEvent,
    actionsName: string,
  ): Promise<void> {
    await screen.findByRole("button", { name: "Open grouping Gold" });
    await user.click(
      screen.getByRole("button", { name: "Open grouping Gold" }),
    );
    await user.click(
      await screen.findByRole("button", {
        name: `Actions for ${actionsName}`,
      }),
    );
  },
  menuMovesOutOneLevel = async function menuMovesOutOneLevel(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openGoldGroupingAndActions(user, "10 1910");
      await user.click(
        screen.getByRole("menuitem", { name: "Move out one level" }),
      );

      await waitFor(() => {
        expect(moveNode).toHaveBeenCalledWith(
          NESTED_NOTE_NODE_ID,
          CATEGORY_NODE_ID,
          MOVE_TO_CATEGORY_POSITION,
        );
      });
    });
  },
  cardOnLevelHasNoMoveOut =
    async function cardOnLevelHasNoMoveOut(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("button", { name: "Open grouping Gold" });
        await user.click(
          screen.getByRole("button", { name: "Actions for 1 2020" }),
        );

        expect(
          screen.queryByRole("menuitem", { name: "Move out one level" }),
        ).not.toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: menuMovesOutOneLevel,
      title: "the menu moves an item out of its grouping in one level",
    },
    {
      scenario: cardOnLevelHasNoMoveOut,
      title: "a card already on its level has no Move out action",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
