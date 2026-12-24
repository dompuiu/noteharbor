import { act, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import type { UserEvent } from "@testing-library/user-event";
import feedbackSupportModule from "./notes-table.reorder.feedback-support";
import reorderSupportModule from "./notes-table.reorder.support";

interface ResolverQueue {
  readonly push: (resolver: () => void) => void;
  readonly take: () => () => void;
}

const { expectSaveErrorShown } = feedbackSupportModule,
  {
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    focusRow,
    getNotes,
    note,
    reorderNotes,
    reorderedPayload,
    renderTable,
    rowDenominations,
    rowFor,
    throwSaveNotStarted,
  } = reorderSupportModule,
  prepareGappedSelection = async function prepareGappedSelection(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select DDDD"));
    focusRow(container, "BBBB");
  },
  expectMoveRefusedAnnouncement = async function expectMoveRefusedAnnouncement(
    container: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(container.querySelector(".table-announcer")).toHaveTextContent(
        "Select a continuous range to reorder",
      );
    });
  },
  expectGappedSelectionMoveRefused =
    async function expectGappedSelectionMoveRefused(
      container: LockedHTMLElement,
      user: UserEvent,
    ): Promise<void> {
      await prepareGappedSelection(container, user);
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "DDDD",
        "EEEE",
      ]);
      expect(reorderNotes).not.toHaveBeenCalled();

      await expectMoveRefusedAnnouncement(container);
    },
  selectRangeAndMoveDown = async function selectRangeAndMoveDown(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByLabelText("Select BBBB"));
    await user.click(screen.getByLabelText("Select CCCC"));
    focusRow(container, "CCCC");
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
  },
  waitForReorderCall = async function waitForReorderCall(
    expectedIds: readonly number[],
  ): Promise<void> {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  mockRejectableReorder = function mockRejectableReorder(): {
    rejectSave: (error: Readonly<Error>) => void;
  } {
    let rejectSave: (error: Readonly<Error>) => void = throwSaveNotStarted;
    vi.mocked(reorderNotes).mockImplementation(async () => {
      const returnValue = new Promise<ApiTypes.NotesPayload>(
        (_resolve, reject) => {
          rejectSave = reject;
        },
      );
      return returnValue;
    });
    return {
      rejectSave: (error: Readonly<Error>): void => {
        rejectSave(error);
      },
    };
  },
  expectFailedKeyboardSaveRolledBack =
    async function expectFailedKeyboardSaveRolledBack(
      container: LockedHTMLElement,
    ): Promise<void> {
      await expectSaveErrorShown();
      await waitFor(() => {
        expect(rowDenominations(container)).toStrictEqual([
          "AAAA",
          "BBBB",
          "CCCC",
        ]);
        expect(rowFor(container, "AAAA")).toHaveFocus();
      });
    },
  createResolverQueue = function createResolverQueue(): ResolverQueue {
    const queuedResolvers: (() => void)[] = [];
    let nextIndex = 0;
    return {
      push: function push(resolver: () => void): void {
        queuedResolvers.push(resolver);
      },
      take: function take(): () => void {
        const resolver = queuedResolvers.at(nextIndex);
        nextIndex += 1;
        if (!resolver) {
          throw new Error("No queued resolver");
        }
        return resolver;
      },
    };
  },
  mockQueuedReorders = function mockQueuedReorders(
    notes: readonly DomainTypes.Note[],
    resolvers: ResolverQueue,
  ): void {
    const byId = new Map(notes.map((item) => [item.id, item]));
    vi.mocked(reorderNotes).mockImplementation(async (ids) => {
      const returnValue = new Promise<ApiTypes.NotesPayload>((resolve) => {
        resolvers.push(() => {
          resolve(reorderedPayload(byId, ids));
        });
      });
      return returnValue;
    });
  },
  setupQueuedReorder = function setupQueuedReorder(): {
    container: HTMLElement;
    resolvers: ResolverQueue;
  } {
    const notes = [
        note(1, "AAAA"),
        note(2, "BBBB"),
        note(THIRD_NOTE_ID, "CCCC"),
        note(FOURTH_NOTE_ID, "DDDD"),
      ],
      resolvers = createResolverQueue();
    vi.mocked(getNotes).mockResolvedValue({ notes });
    mockQueuedReorders(notes, resolvers);
    return { container: renderTable().container, resolvers };
  },
  queueSecondMove = async function queueSecondMove(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    // The first save is still open; this repeat queues behind it instead of
    // Being dropped by the save-in-flight gate.
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

    expect(rowDenominations(container)).toStrictEqual([
      "BBBB",
      "CCCC",
      "AAAA",
      "DDDD",
    ]);
    expect(reorderNotes).toHaveBeenCalledTimes(1);
  },
  resolveQueuedReorderAndExpect = async function resolveQueuedReorderAndExpect(
    container: LockedHTMLElement,
    resolvers: ResolverQueue,
    expectedIds: readonly number[],
  ): Promise<void> {
    act(() => {
      resolvers.take()();
    });
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith(expectedIds, 1);
    });
  },
  finishQueuedReorder = async function finishQueuedReorder(
    container: LockedHTMLElement,
    resolvers: ResolverQueue,
    expectedRows: readonly string[],
  ): Promise<void> {
    act(() => {
      resolvers.take()();
    });
    await waitFor(() => {
      expect(
        screen.queryByText("Saving manual order..."),
      ).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(rowDenominations(container)).toStrictEqual(expectedRows);
    });
  },
  keyboardSupport = {
    createResolverQueue,
    expectFailedKeyboardSaveRolledBack,
    expectGappedSelectionMoveRefused,
    finishQueuedReorder,
    mockRejectableReorder,
    queueSecondMove,
    resolveQueuedReorderAndExpect,
    selectRangeAndMoveDown,
    setupQueuedReorder,
    waitForReorderCall,
  };

export default keyboardSupport;
