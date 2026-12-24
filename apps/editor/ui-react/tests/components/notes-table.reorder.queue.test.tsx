import { describe, expect, test, vi } from "vitest";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import keyboardSupportModule from "./notes-table.reorder.keyboard-support";
import menuSupportModule from "./notes-table.reorder.menu-support";
import reorderSupportModule from "./notes-table.reorder.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.reorder.virtualizer");

  return virtualizerModule;
});

const {
    FIFTH_NOTE_ID,
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    renderTableWithNotes,
    reorderNotes,
    rowDenominations,
    sampleFiveNotes,
    setupTest,
  } = reorderSupportModule,
  { focusAndMoveDown } = feedbackSupportModule,
  {
    finishQueuedReorder,
    queueSecondMove,
    resolveQueuedReorderAndExpect,
    setupQueuedReorder,
    waitForReorderCall,
  } = keyboardSupportModule,
  { burstMoveDown } = menuSupportModule,
  expectBurstRowsMoved = function expectBurstRowsMoved(
    container: LockedHTMLElement,
  ): void {
    expect(rowDenominations(container)).toStrictEqual([
      "BBBB",
      "CCCC",
      "AAAA",
      "DDDD",
      "EEEE",
    ]);
  },
  expectBurstReorderCall =
    async function expectBurstReorderCall(): Promise<void> {
      await waitForReorderCall([
        2,
        THIRD_NOTE_ID,
        1,
        FOURTH_NOTE_ID,
        FIFTH_NOTE_ID,
      ]);

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    },
  burstKeyPressesSaves = async function burstKeyPressesSaves(): Promise<void> {
    const { container } = renderTableWithNotes({
      notes: sampleFiveNotes(),
    });

    await screen.findByText("AAAA");
    burstMoveDown(container);
    expectBurstRowsMoved(container);
    await expectBurstReorderCall();
  },
  finishQueuedMove = async function finishQueuedMove(
    container: LockedHTMLElement,
    resolvers: ReturnType<typeof setupQueuedReorder>["resolvers"],
  ): Promise<void> {
    await resolveQueuedReorderAndExpect(container, resolvers, [
      2,
      THIRD_NOTE_ID,
      1,
      FOURTH_NOTE_ID,
    ]);
    await finishQueuedReorder(container, resolvers, [
      "BBBB",
      "CCCC",
      "AAAA",
      "DDDD",
    ]);

    expect(reorderNotes).toHaveBeenCalledTimes(2);
  },
  moveQueuedBehindFlight =
    async function moveQueuedBehindFlight(): Promise<void> {
      const user = userEvent.setup(),
        { container, resolvers } = setupQueuedReorder();

      await screen.findByText("AAAA");
      await focusAndMoveDown(container, user);
      await waitForReorderCall([2, 1, THIRD_NOTE_ID, FOURTH_NOTE_ID]);
      await queueSecondMove(user, container);
      await finishQueuedMove(container, resolvers);
    };

describe("notes table reorder queued saves", () => {
  test("a burst of key presses saves once after the last move", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, burstKeyPressesSaves);
  });

  test("a move queued behind an in-flight save still lands", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, moveQueuedBehindFlight);
  });
});
