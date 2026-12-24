import { act, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";

const {
    ADD_MODE_COUNTER_TITLE,
    currentHash,
    openSlideshowOn,
    renderTable,
    slideshowAddButton,
  } = notesTableEditorFlowSupport,
  blurFieldAndPressEscape = async function blurFieldAndPressEscape(
    user: UserEvent,
    field: LockedHTMLElement,
  ): Promise<void> {
    act(() => {
      field.blur();
    });
    await user.keyboard("{Escape}");
  },
  saveNewNoteFromSlideshow = async function saveNewNoteFromSlideshow(
    user: UserEvent,
    actionName: string,
  ): Promise<void> {
    await user.click(slideshowAddButton());
    await user.type(await screen.findByLabelText("Denomination"), "NEW");
    await user.click(screen.getByRole("button", { name: actionName }));
  },
  openSlideshowCreateForm = async function openSlideshowCreateForm(
    user: UserEvent,
  ): Promise<void> {
    renderTable();
    await openSlideshowOn(user, "BBBB");
    await user.click(slideshowAddButton());
  },
  assertCreateOverlayCounter =
    async function assertCreateOverlayCounter(): Promise<void> {
      const counter = await screen.findByTitle(ADD_MODE_COUNTER_TITLE);

      expect(counter).toHaveTextContent("? / 3");
    },
  assertSlideshowSurvivesBehindOverlay =
    function assertSlideshowSurvivesBehindOverlay(): void {
      const slideshowSurvivor = screen.getByTitle("Previous note (←)");

      expect(slideshowSurvivor).toBeInTheDocument();
      expect(slideshowSurvivor.closest("[inert]")).not.toBeNull();
    },
  assertTableBehindInert = function assertTableBehindInert(): void {
    // The table behind is inert too, so a Tab cannot reach a row's actions
    // Menu (or the toolbar) and silently drop the new Note.
    expect(
      screen
        .getByRole("button", { name: "Actions for AAAA" })
        .closest("[inert]"),
    ).not.toBeNull();
  },
  expectCreateOverlayOverSlideshow =
    async function expectCreateOverlayOverSlideshow(): Promise<void> {
      expect(currentHash()).toContain("slideshow/2");
      expect(currentHash()).toContain("overlay=create");

      await assertCreateOverlayCounter();
      // The slideshow stays rendered behind the editor. Its controls are inert
      // While the overlay is open (out of the tab order and the accessibility
      // Tree), so pin the survival on a DOM attribute that outlives `inert`: the
      // Slideshow's own "Previous note" tooltip, and the inert backdrop itself.
      assertSlideshowSurvivesBehindOverlay();
      assertTableBehindInert();
    },
  startSlideshowCreateWithKeyboard =
    async function startSlideshowCreateWithKeyboard(
      user: UserEvent,
    ): Promise<void> {
      await openSlideshowOn(user, "BBBB");
      await user.keyboard("a");
      const field = await screen.findByLabelText("Denomination");

      expect(currentHash()).toContain("slideshow/2");
      expect(currentHash()).toContain("overlay=create");

      // Not in a field: if the slideshow still owned the keyboard, `e` would
      // Switch to editing the note on screen and drop the new Note.
      act(() => {
        field.blur();
      });
    },
  jumpImagePreviewToFourthPage = async function jumpImagePreviewToFourthPage(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1/preview/front");
    });

    await user.click(
      screen.getByRole("spinbutton", { name: "Image position" }),
    );
    const input = screen.getByRole("textbox", { name: "Image position" });
    await user.type(input, "4{Enter}");
  },
  dismissSlideshowCreateOverlay = async function dismissSlideshowCreateOverlay(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("a");
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/2");
      expect(currentHash()).toContain("overlay=create");
    });

    // The create form focuses Denomination, so the first Escape only blurs
    // The field; the second dismisses the overlay.
    act(() => {
      screen.getByLabelText("Denomination").blur();
    });
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(currentHash()).not.toContain("overlay");
    });
  },
  renderAndOpenSlideshowEditor = async function renderAndOpenSlideshowEditor(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await openSlideshowOn(user, "AAAA");
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    return screen.findByLabelText("Denomination");
  },
  deleteEditingFromSlideshow = async function deleteEditingFromSlideshow(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    await openSlideshowOn(user, denomination);
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    await screen.findByLabelText("Denomination");
    await user.click(screen.getByRole("button", { name: "Delete note" }));
    const dialog = await screen.findByRole("dialog", { name: /^Delete .+\?$/ });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  notesTableEditorFlowSlideshowSupport = {
    blurFieldAndPressEscape,
    deleteEditingFromSlideshow,
    dismissSlideshowCreateOverlay,
    expectCreateOverlayOverSlideshow,
    jumpImagePreviewToFourthPage,
    openSlideshowCreateForm,
    renderAndOpenSlideshowEditor,
    saveNewNoteFromSlideshow,
    startSlideshowCreateWithKeyboard,
  };

export default notesTableEditorFlowSlideshowSupport;
