import { type Mock, expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import coreSupportModule from "./notes-table.keyboard.support";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import tableSupportModule from "./notes-table.keyboard.table.support";

const { closestRow, requireElement } = coreSupportModule,
  { makeImage } = fixturesModule,
  { getNotes } = apiModule,
  { currentHash, notePayload, pressAndExpectHash, renderTable, threeNotes } =
    tableSupportModule,
  installScrollSpy = function installScrollSpy(
    slideScreen: LockedHTMLElement,
  ): Mock<(options?: { readonly top: number }) => void> {
    Object.defineProperties(slideScreen, {
      clientHeight: {
        configurable: true,
        value: 600,
      },
      scrollHeight: {
        configurable: true,
        value: 1000,
      },
    });
    const scrollBy = vi.fn<(options?: { readonly top: number }) => void>();
    Reflect.set(slideScreen, "scrollBy", scrollBy);
    return scrollBy;
  },
  verifySlideshowScrollKeys = async function verifySlideshowScrollKeys(
    user: UserEvent,
    scrollBy: (options?: { readonly top: number }) => void,
  ): Promise<void> {
    const scrollSpy = vi.mocked(scrollBy);

    await user.keyboard("j");

    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 80 });

    await user.keyboard("k");

    expect(scrollSpy).toHaveBeenLastCalledWith({ top: -80 });

    scrollSpy.mockClear();
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

    expect(scrollSpy).not.toHaveBeenCalled();
  },
  openNestedImagePopover = async function openNestedImagePopover(
    user: UserEvent,
    room: LockedHTMLElement,
    thumbnail: LockedHTMLElement,
  ): Promise<void> {
    await user.click(domTypeGuards.requireElement(thumbnail));
    const popover = await within(
      domTypeGuards.requireHTMLElement(room),
    ).findByRole("dialog", {
      name: "AAAA",
    });

    expect(popover).toHaveAttribute("aria-modal", "true");

    await waitFor(() => {
      expect(popover).toHaveFocus();
    });
  },
  slideshowHeading = function slideshowHeading(): HTMLElement {
    const slideshow = requireElement(
      document.querySelector<HTMLElement>(".slideshow-screen"),
      "slideshow screen",
    );
    return within(slideshow).getByRole("heading", { level: 1 });
  },
  openImagePreview = async function openImagePreview(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1/preview/front");
    });
  },
  expectPreviewPage = function expectPreviewPage(
    heading: string,
    position: string,
  ): void {
    expect(
      screen.getByRole("heading", { level: 2, name: heading }),
    ).toBeInTheDocument();
    expect(
      screen
        .getByRole("spinbutton", { name: "Image position" })
        .closest(".note-counter-value"),
    ).toHaveTextContent(position);
  },
  cycleSlideshowWithHl = async function cycleSlideshowWithHl(
    user: UserEvent,
  ): Promise<void> {
    await pressAndExpectHash(user, "l", "slideshow/2");
    await pressAndExpectHash(user, "h", "slideshow/1");
  },
  thumbnailImagesFor = function thumbnailImagesFor(
    noteId: number,
  ): readonly DomainTypes.ImageRecord[] {
    return [
      makeImage({
        localPath: `/notes/${noteId}/front-thumb.jpg`,
        type: "front",
        variant: "thumbnail",
      }),
      makeImage({
        localPath: `/notes/${noteId}/back-thumb.jpg`,
        type: "back",
        variant: "thumbnail",
      }),
    ];
  },
  slideshowNotesWithImages = function slideshowNotesWithImages(
    notes: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    return notes.map((entry) => {
      const returnValue = {
        ...entry,
        images: thumbnailImagesFor(entry.id),
      };
      return returnValue;
    });
  },
  openFirstRowSlideshow = async function openFirstRowSlideshow(
    user: UserEvent,
  ): Promise<HTMLTableRowElement> {
    const first = await screen.findByText("AAAA"),
      firstRow = closestRow(first);
    await user.click(firstRow);

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
    return firstRow;
  },
  openSlideshowOnFirstRow = async function openSlideshowOnFirstRow(
    user: UserEvent,
  ): Promise<{
    firstRow: HTMLTableRowElement;
    rerender: (ui: LockedReactNode) => void;
  }> {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [notePayload(1, "AAAA"), notePayload(2, "BBBB")],
    });
    const { rerender } = renderTable(),
      firstRow = await openFirstRowSlideshow(user);
    return { firstRow, rerender };
  },
  openSlideshowOnFirstNote = async function openSlideshowOnFirstNote(
    user: UserEvent,
  ): Promise<void> {
    vi.mocked(getNotes).mockResolvedValue({ notes: threeNotes });
    renderTable();

    const first = await screen.findByText("AAAA");
    await user.click(closestRow(first));

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
  },
  openSlideshow = async function openSlideshow(
    user: UserEvent,
    notes: readonly DomainTypes.Note[] = threeNotes,
  ): Promise<HTMLElement> {
    vi.mocked(getNotes).mockResolvedValue({ notes });
    renderTable();

    const first = await screen.findByText("AAAA");
    await user.click(closestRow(first));

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });

    return screen.getByRole("dialog", { name: "AAAA" });
  },
  startSlideshowOnFirstNote =
    async function startSlideshowOnFirstNote(): Promise<UserEvent> {
      const user = userEvent.setup();
      await openSlideshowOnFirstNote(user);
      return user;
    },
  slideshowSupportModule = {
    cycleSlideshowWithHl,
    expectPreviewPage,
    installScrollSpy,
    openImagePreview,
    openNestedImagePopover,
    openSlideshow,
    openSlideshowOnFirstNote,
    openSlideshowOnFirstRow,
    slideshowHeading,
    slideshowNotesWithImages,
    startSlideshowOnFirstNote,
    verifySlideshowScrollKeys,
  };

export default slideshowSupportModule;
