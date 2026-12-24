import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import type { UserEvent } from "@testing-library/user-event";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import testWindow from "./support/window";

const {
    COLLECTIONS,
    DETAIL_FETCH_DELAY_MS,
    FIFTH_NOTE_ID,
    NOTES,
    THIRD_NOTE_ID,
    WALK_SETTLE_MS,
    WALK_STEPS,
    getAllNotes,
    getNote,
    getNotes,
    note,
  } = fixturesModule,
  { renderAllNotes } = renderSupportModule,
  openSlideshowAndPreview = async function openSlideshowAndPreview(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByText("1 Leu"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    await user.keyboard("{Enter}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1/preview/front",
    );
    expect(screen.getByText("No preview")).toBeInTheDocument();
  },
  escapePreviewAndSlideshow = async function escapePreviewAndSlideshow(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    await user.keyboard("{Escape}");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes",
    );
  },
  configureFastWalkNotes =
    async function configureFastWalkNotes(): Promise<void> {
      const many = Array.from({ length: 6 }, (_, index) =>
        note(index + 1, COLLECTIONS[0]),
      );
      vi.mocked(getAllNotes).mockResolvedValue({ notes: many });
      vi.mocked(getNotes).mockImplementation(async () => {
        await Promise.resolve();
        return { notes: many };
      });

      renderAllNotes();
      await screen.findByText("NOTE-1");
    },
  advanceFastWalk = async function advanceFastWalk(): Promise<void> {
    await Promise.resolve();
    fireEvent.click(screen.getByText("NOTE-1"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/1",
    );

    for (let step = 0; step < WALK_STEPS; step += 1) {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      act(() => {
        vi.advanceTimersByTime(WALK_SETTLE_MS);
      });
    }
    return;
  },
  assertFastWalkDetails = function assertFastWalkDetails(): void {
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/5",
    );
    // The walk settled only a moment ago; the detail fetch waits 250ms.
    expect(getNote).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(DETAIL_FETCH_DELAY_MS);
    });

    expect(getNote).toHaveBeenCalledWith(FIFTH_NOTE_ID, 1);
    expect(getNote).not.toHaveBeenCalledWith(2, 1);
    expect(getNote).not.toHaveBeenCalledWith(THIRD_NOTE_ID, 1);
  },
  pressEscapeAndExpectNotesPath = async function pressEscapeAndExpectNotesPath(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/catalog/all-notes",
      );
    });
  },
  assertSlideshowDialogModal = async function assertSlideshowDialogModal(
    user: UserEvent,
  ): Promise<void> {
    const dialog = screen.getByRole("dialog", { name: "1 Leu" }),
      screenBody = document.querySelector(".all-notes-screen > .screen-body");

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screenBody).toHaveAttribute("inert");

    await waitFor(() => {
      expect(dialog).toHaveFocus();
    });

    await pressEscapeAndExpectNotesPath(user);

    expect(screenBody).not.toHaveAttribute("inert");
  },
  slideshowSupport = {
    NOTES,
    advanceFastWalk,
    assertFastWalkDetails,
    assertSlideshowDialogModal,
    configureFastWalkNotes,
    escapePreviewAndSlideshow,
    openSlideshowAndPreview,
  };

export default slideshowSupport;
