import { MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import stubImageDecode from "../support/image-decode";
import testWindow from "../support/window";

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

const { ROW_HEIGHT, THIRD_NOTE_ID, virtualWindow } = vi.hoisted(() => {
    const returnValue = {
      ROW_HEIGHT: 43,
      THIRD_NOTE_ID: 3,
      virtualWindow: {
        end: Number.POSITIVE_INFINITY,
        start: 0,
      },
    };
    return returnValue;
  }),
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  closestRow = function closestRow(
    element: LockedElement,
  ): HTMLTableRowElement {
    const row = element.closest("tr");
    if (!(row instanceof HTMLTableRowElement)) {
      throw new TypeError("missing table row");
    }

    return row;
  },
  noteIn = function noteIn(
    notes: readonly DomainTypes.Note[],
    id: number,
  ): DomainTypes.Note {
    const found = notes.find((item) => item.id === id);
    if (!found) {
      throw new Error(`missing note ${id}`);
    }

    return found;
  },
  focusElementInAct = function focusElementInAct(
    element: LockedHTMLElement,
  ): void {
    act(() => {
      element.focus();
    });
  },
  checkboxFor = function checkboxFor(denomination: string): HTMLInputElement {
    return screen.getByRole("checkbox", { name: `Select ${denomination}` });
  },
  rowCheckbox = function rowCheckbox(): HTMLInputElement {
    return screen.getByRole("checkbox", { name: /select ZZTEST/i });
  },
  actionsButtonFor = function actionsButtonFor(
    denomination: string,
  ): HTMLElement {
    return screen.getByRole("button", {
      name: `Actions for ${denomination}`,
    });
  },
  selectionBarRegion = function selectionBarRegion(): HTMLElement | null {
    return screen.queryByRole("region", { name: "Selection actions" });
  },
  findSelectionBar = async function findSelectionBar(): Promise<HTMLElement> {
    return screen.findByRole("region", { name: "Selection actions" });
  },
  barControl = function barControl(
    bar: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(bar)).getByRole("button", {
      name,
    });
  },
  clickRowCheckbox = async function clickRowCheckbox(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("checkbox", {
        name: `Select ${denomination}`,
      }),
    );
  },
  clickRowCheckboxes = async function clickRowCheckboxes(
    user: UserEvent,
    denominations: readonly string[],
  ): Promise<void> {
    for (const denomination of denominations) {
      await user.click(
        await screen.findByRole("checkbox", {
          name: `Select ${denomination}`,
        }),
      );
    }
  },
  pressKeys = async function pressKeys(
    user: UserEvent,
    keys: readonly string[],
  ): Promise<void> {
    for (const key of keys) {
      await user.keyboard(key);
    }
  },
  expectFocusState = function expectFocusState(
    focusedRow: LockedHTMLElement,
    unfocusedRow: LockedHTMLElement,
  ): void {
    expect(unfocusedRow).not.toHaveFocus();
    expect(focusedRow).toHaveFocus();
  },
  tabToControl = async function tabToControl(
    user: UserEvent,
    control: LockedHTMLElement,
  ): Promise<void> {
    await user.tab();

    expect(control).toHaveFocus();
  },
  pressMouseOnRow = function pressMouseOnRow(
    row: LockedHTMLTableRowElement,
  ): void {
    act(() => {
      row.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      row.focus();
    });
  },
  closeSlideshow = async function closeSlideshow(
    user: UserEvent,
  ): Promise<void> {
    const closeButton = await screen.findByRole("button", {
      name: /close slideshow/i,
    });
    await user.click(closeButton);
  },
  appendOutsideButton = function appendOutsideButton(): HTMLButtonElement {
    const outside = document.createElement("button");
    outside.textContent = "Outside";
    document.body.append(outside);
    return outside;
  },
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
  stubImageDecodeForTest = function stubImageDecodeForTest(): void {
    const restoreDecode = stubImageDecode();
    onTestFinished(restoreDecode);
  },
  panImageWithKeys = async function panImageWithKeys(
    user: UserEvent,
    image: LockedHTMLImageElement,
    steps: readonly (readonly [string, string])[],
  ): Promise<void> {
    for (const [key, transform] of steps) {
      await user.keyboard(key);

      expect(image.style.transform).toBe(transform);
    }
  },
  focusControlAndPressEscape = async function focusControlAndPressEscape(
    user: UserEvent,
    control: LockedHTMLElement,
  ): Promise<void> {
    control.focus();
    await user.keyboard("{Escape}");
  },
  clickHeadingAndExpectBodyFocus =
    async function clickHeadingAndExpectBodyFocus(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      await user.click(screen.getByRole("heading", { name }));

      expect(document.body).toHaveFocus();
    },
  openRowActionsMenu = async function openRowActionsMenu(
    user: UserEvent,
    actionsButton: LockedHTMLElement,
    menuName: string,
  ): Promise<void> {
    actionsButton.focus();
    await user.keyboard("{Enter}");

    await expect(
      screen.findByRole("menu", { name: menuName }),
    ).resolves.toBeInTheDocument();
  },
  deleteDialogFromActions = async function deleteDialogFromActions(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    const deleteItem = await screen.findByRole("menuitem", {
      name: "Delete",
    });
    deleteItem.focus();

    expect(deleteItem).toHaveFocus();

    await user.keyboard("{Enter}");
    {
      const dialog = await screen.findByRole("dialog");

      expect(
        within(dialog).getByRole("heading", { name: "Delete ZZTEST?" }),
      ).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    }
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
  focusRowCheckbox = async function focusRowCheckbox(): Promise<HTMLElement> {
    const checkbox = await screen.findByRole("checkbox", {
      name: /select BBBB/i,
    });
    checkbox.focus();

    expect(checkbox).toHaveFocus();

    return checkbox;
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
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            }).filter((item: { readonly index: number }) => {
              const isReturnValue =
                item.index >= virtualWindow.start &&
                item.index < virtualWindow.end;
              return isReturnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  const { makeCollection, makeImage, makeNote } = fixturesModule,
    { getNotes, reorderNotes } = apiModule,
    tableTree = function tableTree(): JSX.Element {
      return (
        <MemoryRouter>
          <LocationProbe />
          <NotesTable
            collection={makeCollection({ id: 1, name: "Test" })}
            collectionId={1}
            collections={[makeCollection({ id: 1, name: "Test" })]}
            collectionsError=""
            loadingCollections={false}
          />
        </MemoryRouter>
      );
    },
    renderTable = function renderTable(): ReturnType<typeof render> {
      return render(tableTree());
    },
    findRow = async function findRow(): Promise<HTMLTableRowElement> {
      const denomination = await screen.findByText("ZZTEST");
      return closestRow(denomination);
    },
    notePayload = function notePayload(
      id: number,
      denomination: string,
      images: DomainTypes.Note["images"] = [],
    ): DomainTypes.Note {
      return makeNote({
        denomination,
        display_order: id,
        id,
        images,
        url: `https://example.test/note/${id}`,
      });
    },
    rowWithText = async function rowWithText(
      text: string,
    ): Promise<HTMLTableRowElement> {
      return closestRow(await screen.findByText(text));
    },
    getSelectionBarControls =
      async function getSelectionBarControls(): Promise<{
        bar: HTMLElement;
        clearButton: HTMLElement;
        deleteButton: HTMLElement;
        ownershipButton: HTMLElement;
        tagsButton: HTMLElement;
      }> {
        const bar = await findSelectionBar();

        return {
          bar,
          clearButton: barControl(bar, "Clear selection"),
          deleteButton: barControl(bar, "Delete"),
          ownershipButton: barControl(bar, "Ownership…"),
          tagsButton: barControl(bar, "Tags…"),
        };
      },
    clickCheckboxAndLoadBar = async function clickCheckboxAndLoadBar(
      user: UserEvent,
      denomination: string,
    ): Promise<{
      bar: HTMLElement;
      clearButton: HTMLElement;
      deleteButton: HTMLElement;
      ownershipButton: HTMLElement;
      tagsButton: HTMLElement;
    }> {
      await clickRowCheckbox(user, denomination);
      return getSelectionBarControls();
    },
    setupTable = function setupTable(
      notes?: readonly DomainTypes.Note[],
    ): UserEvent {
      if (notes) {
        vi.mocked(getNotes).mockResolvedValue({ notes });
      }
      renderTable();
      return userEvent.setup();
    },
    setupTableView = function setupTableView(
      notes?: readonly DomainTypes.Note[],
    ): { user: UserEvent; view: ReturnType<typeof render> } {
      if (notes) {
        vi.mocked(getNotes).mockResolvedValue({ notes });
      }
      const view = renderTable();
      return { user: userEvent.setup(), view };
    },
    pressAndExpectHash = async function pressAndExpectHash(
      user: UserEvent,
      key: string,
      hashText: string,
    ): Promise<void> {
      await user.keyboard(key);
      await waitFor(() => {
        expect(currentHash()).toContain(hashText);
      });
    },
    clickRowAndExpectHash = async function clickRowAndExpectHash(
      user: UserEvent,
    ): Promise<void> {
      await user.click(await rowWithText("AAAA"));
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
      });
    },
    pressKeysAndExpectHash = async function pressKeysAndExpectHash(
      user: UserEvent,
      keys: readonly string[],
      hashText: string,
    ): Promise<void> {
      await pressKeys(user, keys);

      expect(currentHash()).toContain(hashText);
    },
    pressKeysAndWaitForFocus = async function pressKeysAndWaitForFocus(
      user: UserEvent,
      keys: readonly string[],
      row: LockedHTMLElement,
    ): Promise<void> {
      await pressKeys(user, keys);
      await waitFor(() => {
        expect(row).toHaveFocus();
      });
    },
    tabThroughRemainingBarControls =
      async function tabThroughRemainingBarControls(
        user: UserEvent,
        controls: {
          readonly clearButton: LockedHTMLElement;
          readonly deleteButton: LockedHTMLElement;
          readonly ownershipButton: LockedHTMLElement;
          readonly tagsButton: LockedHTMLElement;
        },
      ): Promise<void> {
        await tabToControl(user, controls.tagsButton);
        await tabToControl(user, controls.ownershipButton);
        await tabToControl(user, controls.deleteButton);
        await tabToControl(user, controls.clearButton);
      },
    tabToSelectionBarButton = async function tabToSelectionBarButton(
      user: UserEvent,
      name: string,
    ): Promise<void> {
      const bar = await findSelectionBar();
      await user.tab();

      expect(within(bar).getByRole("button", { name })).toHaveFocus();
    },
    selectRowAndMoveCursorDown = async function selectRowAndMoveCursorDown(
      user: UserEvent,
      firstRow: LockedHTMLTableRowElement,
      secondRow: LockedHTMLTableRowElement,
    ): Promise<void> {
      firstRow.focus();
      await user.keyboard(" ");

      expect(checkboxFor("AAAA")).toBeChecked();

      await user.keyboard("{ArrowDown}");
      await waitFor(() => {
        expect(secondRow).toHaveFocus();
      });
    },
    selectByMouseAndFocusBarButton =
      async function selectByMouseAndFocusBarButton(
        user: UserEvent,
        denominations: readonly string[],
        buttonName: string,
      ): Promise<void> {
        await clickRowCheckboxes(user, denominations);
        await tabToSelectionBarButton(user, buttonName);
      },
    scrollVirtualWindow = function scrollVirtualWindow(
      rerender: ReturnType<typeof renderTable>["rerender"],
      start: number,
    ): void {
      virtualWindow.start = start;
      rerender(tableTree());
    },
    focusRowByText = async function focusRowByText(
      text: string,
    ): Promise<void> {
      const row = await rowWithText(text);
      focusElementInAct(row);
    },
    returnRowAfterVirtualScroll = async function returnRowAfterVirtualScroll(
      rerender: ReturnType<typeof renderTable>["rerender"],
      start: number,
      text: string,
    ): Promise<HTMLTableRowElement> {
      scrollVirtualWindow(rerender, start);
      await waitFor(() => {
        expect(screen.queryByText(text)).not.toBeInTheDocument();
      });
      scrollVirtualWindow(rerender, 0);
      const restoredRow = await rowWithText(text);
      await waitFor(() => {
        expect(restoredRow).toHaveFocus();
      });
      return restoredRow;
    },
    appendSidebarWithButton = function appendSidebarWithButton(): {
      button: HTMLElement;
      sidebar: HTMLElement;
    } {
      const sidebar = document.createElement("nav"),
        button = document.createElement("button");
      button.type = "button";
      button.textContent = "Banknotes";
      sidebar.id = "app-sidebar";
      sidebar.append(button);
      document.body.append(sidebar);
      return {
        button: requireElement(
          sidebar.querySelector("button"),
          "sidebar button",
        ),
        sidebar,
      };
    },
    verifySidebarFocusKeepsHighlight =
      async function verifySidebarFocusKeepsHighlight(
        row: LockedHTMLTableRowElement,
      ): Promise<void> {
        const { button, sidebar } = appendSidebarWithButton();
        focusElementInAct(button);

        expect(row).toHaveClass("table-row-link--active");

        {
          const outside = appendOutsideButton();
          focusElementInAct(outside);
          await waitFor(() => {
            expect(row).not.toHaveClass("table-row-link--active");
          });
          sidebar.remove();
          outside.remove();
        }
      },
    mockReorderResponse = function mockReorderResponse(
      notes: readonly DomainTypes.Note[],
    ): void {
      vi.mocked(reorderNotes).mockImplementation(async (ids) => {
        const returnValue = Promise.resolve({
          notes: ids.map((id) => noteIn(notes, id)),
        });
        return returnValue;
      });
    },
    expectShiftArrowDownKeepsRow = async function expectShiftArrowDownKeepsRow(
      user: UserEvent,
      row: LockedHTMLElement,
    ): Promise<void> {
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

      expect(row).toHaveFocus();
      expect(reorderNotes).not.toHaveBeenCalled();
    },
    cycleSlideshowWithHl = async function cycleSlideshowWithHl(
      user: UserEvent,
    ): Promise<void> {
      await pressAndExpectHash(user, "l", "slideshow/2");
      await pressAndExpectHash(user, "h", "slideshow/1");
    },
    loadZoomedImage = async function loadZoomedImage(
      overlay: LockedElement,
    ): Promise<HTMLImageElement> {
      const image = await waitFor(() => {
        const full = overlay.querySelector<HTMLImageElement>(
          ".image-popover-full",
        );

        expect(full).not.toBeNull();

        return requireElement(full, "full image");
      });
      Object.defineProperties(image, {
        naturalHeight: {
          configurable: true,
          value: 800,
        },
        naturalWidth: {
          configurable: true,
          value: 1200,
        },
      });
      fireEvent.load(image);
      fireEvent.doubleClick(image);
      return image;
    },
    openZoomedPreviewImage = async function openZoomedPreviewImage(
      user: UserEvent,
    ): Promise<HTMLImageElement> {
      const imageNote = notePayload(1, "AAAA", [
        makeImage({
          localPath: "/api/notes/1/front",
          type: "front",
          variant: "full",
        }),
        makeImage({
          localPath: "/api/notes/1/back",
          type: "back",
          variant: "full",
        }),
      ]);
      vi.mocked(getNotes).mockResolvedValue({
        notes: [imageNote, notePayload(2, "BBBB")],
      });
      renderTable();
      await user.click(await rowWithText("AAAA"));
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
      });
      await user.keyboard("{Enter}");
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1/preview/front");
      });
      {
        const overlay = requireElement(
          document.querySelector(".image-popover-overlay"),
          "image popover overlay",
        );
        return loadZoomedImage(overlay);
      }
    },
    shortcutRow = function shortcutRow(
      dialog: LockedHTMLElement,
      matcher: Readonly<RegExp> | string,
      label: string,
    ): HTMLElement {
      return requireElement(
        within(domTypeGuards.requireHTMLElement(dialog))
          .getByText(matcher)
          .closest("li"),
        label,
      );
    },
    keysOfShortcutRow = function keysOfShortcutRow(
      dialog: LockedHTMLElement,
      description: string,
    ): readonly (string | null)[] {
      const row = shortcutRow(
        dialog,
        description,
        `shortcut row ${description}`,
      );
      return Array.from(
        row.querySelectorAll("kbd"),
        (key: LockedElement) => key.textContent,
      );
    },
    expectShortcutRows = function expectShortcutRows(
      dialog: LockedHTMLElement,
      rows: readonly (readonly [string, readonly (string | null)[]])[],
    ): void {
      for (const [description, expected] of rows) {
        expect(keysOfShortcutRow(dialog, description)).toStrictEqual(expected);
      }
    },
    expectSelectionClearedFromAnchor =
      function expectSelectionClearedFromAnchor(
        container: LockedHTMLElement,
      ): void {
        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(checkboxFor("AAAA")).not.toBeChecked();
        expect(container.querySelector(".table-focus-anchor")).toHaveFocus();
      },
    verifySpaceSelectsFocusedRow = async function verifySpaceSelectsFocusedRow(
      user: UserEvent,
      row: LockedHTMLTableRowElement,
      denomination: string,
    ): Promise<void> {
      row.focus();
      await user.keyboard(" ");

      expect(checkboxFor(denomination)).toBeChecked();
      expect(selectionBarRegion()).toBeInTheDocument();
      expect(row).toHaveClass("table-row-link--active");
    },
    verifyEscapeClearsSelectionKeepsCursor =
      async function verifyEscapeClearsSelectionKeepsCursor(
        user: UserEvent,
        row: LockedHTMLTableRowElement,
        denomination: string,
      ): Promise<void> {
        await user.keyboard("{Escape}");

        expect(checkboxFor(denomination)).not.toBeChecked();
        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(row).toHaveFocus();
        expect(row).toHaveClass("table-row-link--active");
      },
    verifyMouseSelectionShowsBar = async function verifyMouseSelectionShowsBar({
      rowA,
      rowB,
      user,
    }: {
      readonly rowA: LockedHTMLTableRowElement;
      readonly rowB: LockedHTMLTableRowElement;
      readonly user: UserEvent;
    }): Promise<void> {
      await user.click(checkboxFor("AAAA"));
      await user.click(checkboxFor("BBBB"));

      expect(selectionBarRegion()).toBeInTheDocument();
      expect(rowA).not.toHaveClass("table-row-link--active");
      expect(rowB).not.toHaveClass("table-row-link--active");
    },
    verifyMouseSelectionEscape = async function verifyMouseSelectionEscape({
      container,
      rowA,
      rowB,
      user,
    }: {
      readonly container: LockedHTMLElement;
      readonly rowA: LockedHTMLTableRowElement;
      readonly rowB: LockedHTMLTableRowElement;
      readonly user: UserEvent;
    }): Promise<void> {
      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(container.querySelector(".table-focus-anchor")).toHaveFocus();
      expect(rowA).not.toHaveClass("table-row-link--active");
      expect(rowB).not.toHaveClass("table-row-link--active");
    },
    escapeClearsSelectAllHeader = async function escapeClearsSelectAllHeader(
      user: UserEvent,
      selectAll: LockedHTMLElement,
    ): Promise<void> {
      await user.click(domTypeGuards.requireElement(selectAll));

      expect(selectAll).toBeChecked();
      expect(selectionBarRegion()).toBeInTheDocument();

      await user.keyboard("{Escape}");

      expect(selectionBarRegion()).not.toBeInTheDocument();
      expect(selectAll).not.toBeChecked();
      expect(selectAll).toHaveFocus();
    },
    escapeActionsMenuKeepsSelection =
      async function escapeActionsMenuKeepsSelection(
        user: UserEvent,
        actionsButton: LockedHTMLElement,
        denomination: string,
      ): Promise<void> {
        await user.keyboard("{Escape}");

        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        expect(actionsButton).toHaveFocus();
        expect(checkboxFor(denomination)).toBeChecked();
        expect(selectionBarRegion()).toBeInTheDocument();
      },
    escapeSelectionReturnsToActions =
      async function escapeSelectionReturnsToActions(
        user: UserEvent,
        actionsButton: LockedHTMLElement,
        denomination: string,
      ): Promise<void> {
        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(checkboxFor(denomination)).not.toBeChecked();
        expect(actionsButton).toHaveFocus();
      },
    slideshowNotesWithImages = function slideshowNotesWithImages(
      notes: readonly DomainTypes.Note[],
    ): readonly DomainTypes.Note[] {
      return notes.map((entry) => {
        const returnValue = {
          ...entry,
          images: [
            makeImage({
              localPath: `/notes/${entry.id}/front-thumb.jpg`,
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: `/notes/${entry.id}/back-thumb.jpg`,
              type: "back",
              variant: "thumbnail",
            }),
          ],
        };
        return returnValue;
      });
    },
    setupTest = function setupTest(): void {
      virtualWindow.start = 0;
      virtualWindow.end = Number.POSITIVE_INFINITY;
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
        bottom: 600,
        height: 600,
        left: 0,
        right: 1000,
        toJSON: () => ({}),
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
      });
      vi.mocked(getNotes).mockResolvedValue({
        notes: [notePayload(1, "ZZTEST")],
      });
    },
    threeNotes = [
      notePayload(1, "AAAA"),
      notePayload(2, "BBBB"),
      notePayload(THIRD_NOTE_ID, "CCCC"),
    ],
    setupThreeNotes = function setupThreeNotes(): void {
      setupTest();
      vi.mocked(getNotes).mockResolvedValue({ notes: threeNotes });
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
      const { rerender } = renderTable();

      {
        const first = await screen.findByText("AAAA");
        {
          const firstRow = closestRow(first);
          await user.click(firstRow);

          await waitFor(() => {
            expect(currentHash()).toContain("slideshow/1");
          });
          return { firstRow, rerender };
        }
      }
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
      };

  describe("notes table keyboard focus inside a row", () => {
    test("enter on the focused row opens the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();
        const user = userEvent.setup();
        {
          const row = await findRow();

          row.focus();

          expect(row).toHaveFocus();
        }

        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });
      });
    });

    test("space on the focused row toggles its selection instead of opening the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(),
          row = await findRow(),
          checkbox = rowCheckbox();

        row.focus();

        expect(row).toHaveFocus();

        await user.keyboard(" ");

        expect(checkbox).toBeChecked();
        expect(currentHash()).not.toContain("slideshow");

        await user.keyboard(" ");

        expect(checkbox).not.toBeChecked();
        expect(currentHash()).not.toContain("slideshow");
      });
    });

    test("space on the denomination link toggles selection instead of scrolling", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(),
          row = await findRow(),
          checkbox = rowCheckbox(),
          link = screen.getByRole("link", { name: "ZZTEST" });

        row.focus();
        link.focus();

        expect(link).toHaveFocus();

        // Space's browser default scrolls the table when focus is on a link.
        expect(fireEvent.keyDown(link, { key: " " })).toBe(false);
        expect(checkbox).toBeChecked();
        expect(currentHash()).not.toContain("slideshow");

        await user.keyboard(" ");

        expect(checkbox).not.toBeChecked();
      });
    });

    test("space on the actions button toggles selection instead of opening its menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(),
          row = await findRow(),
          checkbox = rowCheckbox(),
          actionsButton = actionsButtonFor("ZZTEST");

        row.focus();
        actionsButton.focus();

        expect(actionsButton).toHaveFocus();

        await user.keyboard(" ");

        expect(checkbox).toBeChecked();
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();

        await user.keyboard(" ");

        expect(checkbox).not.toBeChecked();
      });
    });

    test("down arrow from a focused row checkbox moves focus to the next row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable([
            notePayload(1, "AAAA"),
            notePayload(2, "BBBB"),
          ]),
          checkbox = await screen.findByRole("checkbox", {
            name: /select AAAA/i,
          }),
          secondRow = await rowWithText("BBBB");

        checkbox.focus();

        expect(checkbox).toHaveFocus();

        await user.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(secondRow).toHaveFocus();
        });
      });
    });

    test("enter on a nested action button runs its own action, not the row's", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(),
          row = await findRow(),
          actionsButton = actionsButtonFor("ZZTEST");

        row.focus();

        expect(row).toHaveFocus();

        actionsButton.focus();

        expect(actionsButton).toHaveFocus();

        await deleteDialogFromActions(user);

        expect(currentHash()).not.toContain("slideshow");
      });
    });

    test("space on the nested checkbox toggles selection instead of opening the note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(),
          row = await findRow(),
          checkbox = rowCheckbox();

        row.focus();
        checkbox.focus();

        await user.keyboard(" ");

        expect(checkbox).toBeChecked();
        expect(currentHash()).not.toContain("slideshow");
      });
    });

    test("escape on the row checkbox drops the row cursor to the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView(),
          row = await findRow(),
          checkbox = rowCheckbox();

        checkbox.focus();

        expect(checkbox).toHaveFocus();

        await waitFor(() => {
          expect(row).toHaveClass("table-row-link--active");
        });

        await user.keyboard("{Escape}");

        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();

        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });
      });
    });

    test("escape on the denomination link drops the row cursor to the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView(),
          row = await findRow(),
          link = screen.getByRole("link", { name: "ZZTEST" });

        link.focus();

        expect(link).toHaveFocus();

        await waitFor(() => {
          expect(row).toHaveClass("table-row-link--active");
        });

        await user.keyboard("{Escape}");

        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();

        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });
      });
    });

    test("escape on the actions button drops the row cursor to the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView(),
          row = await findRow(),
          actionsButton = actionsButtonFor("ZZTEST");

        actionsButton.focus();

        expect(actionsButton).toHaveFocus();

        await waitFor(() => {
          expect(row).toHaveClass("table-row-link--active");
        });

        await user.keyboard("{Escape}");

        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();

        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });

        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      });
    });
  });

  describe("notes table keyboard actions menu escape", () => {
    test("escape closes an open actions menu before dropping the row cursor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView(),
          row = await findRow(),
          actionsButton = actionsButtonFor("ZZTEST");

        await openRowActionsMenu(user, actionsButton, "Actions for ZZTEST");
        await user.keyboard("{Escape}");

        expect(actionsButton).toHaveFocus();
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();

        await waitFor(() => {
          expect(row).toHaveClass("table-row-link--active");
        });

        await user.keyboard("{Escape}");

        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();

        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });
      });
    });
  });

  describe("table shortcuts while a row checkbox has focus", () => {
    test("/ focuses the search field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = userEvent.setup();
        renderTable();
        await focusRowCheckbox();

        await user.keyboard("/");

        expect(
          screen.getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      });
    });

    test("o opens the focused row's actions menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = userEvent.setup();
        renderTable();
        await focusRowCheckbox();

        await user.keyboard("o");

        await expect(
          screen.findByRole("menu", { name: "Actions for BBBB" }),
        ).resolves.toBeInTheDocument();
      });
    });

    test("? opens the keyboard shortcut help", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = userEvent.setup();
        renderTable();
        await focusRowCheckbox();

        await user.keyboard("?");

        await expect(
          screen.findByRole("dialog", { name: "Keyboard shortcuts" }),
        ).resolves.toBeInTheDocument();
      });
    });

    test("enter opens the focused note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = userEvent.setup();
        renderTable();
        await focusRowCheckbox();

        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/2");
        });
      });
    });
  });

  describe("active row highlight", () => {
    test("close button highlights the returned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        {
          const { firstRow } = await openSlideshowOnFirstRow(user);

          {
            const closeButton = await screen.findByRole("button", {
              name: /close slideshow/i,
            });
            await user.click(closeButton);
          }

          await waitFor(() => {
            expect(currentHash()).not.toContain("slideshow");
          });
          await waitFor(() => {
            expect(firstRow).toHaveFocus();
          });

          expect(firstRow).toHaveClass("table-row-link--active");
        }
      });
    });

    test("escape highlights the returned row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        {
          const { firstRow } = await openSlideshowOnFirstRow(user);

          await user.keyboard("{Escape}");

          await waitFor(() => {
            expect(currentHash()).not.toContain("slideshow");
          });
          await waitFor(() => {
            expect(firstRow).toHaveFocus();
          });

          expect(firstRow).toHaveClass("table-row-link--active");
        }
      });
    });

    test("moving focus to another row moves the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { firstRow } = await openSlideshowOnFirstRow(user);

        await closeSlideshow(user);

        await waitFor(() => {
          expect(firstRow).toHaveClass("table-row-link--active");
        });

        await focusRowByText("BBBB");

        await waitFor(() => {
          expect(firstRow).not.toHaveClass("table-row-link--active");
        });
      });
    });

    test("focus entering the sidebar keeps the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        renderTable();

        const row = closestRow(await screen.findByText("ZZTEST"));

        focusElementInAct(row);

        await waitFor(() => {
          expect(row).toHaveClass("table-row-link--active");
        });

        await verifySidebarFocusKeepsHighlight(row);
      });
    });

    test("moving to another note then closing highlights that note's row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        await openSlideshowOnFirstRow(user);
        await user.keyboard("{ArrowRight}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/2");
        });

        await closeSlideshow(user);

        await waitFor(() => {
          expect(currentHash()).not.toContain("slideshow");
        });

        {
          const secondRow = await rowWithText("BBBB");

          await waitFor(() => {
            expect(secondRow).toHaveFocus();
          });

          expect(secondRow).toHaveClass("table-row-link--active");
        }
      });
    });

    test("scrolling the returned row out of view keeps the active highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          { firstRow, rerender } = await openSlideshowOnFirstRow(user);

        await closeSlideshow(user);

        await waitFor(() => {
          expect(firstRow).toHaveClass("table-row-link--active");
        });

        {
          const restoredRow = await returnRowAfterVirtualScroll(
            rerender,
            1,
            "AAAA",
          );

          expect(restoredRow).toHaveClass("table-row-link--active");
        }
      });
    });

    test("focusing a filter clears the active row highlight", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]);

        const firstRow = await rowWithText("AAAA"),
          filter = await screen.findByRole("searchbox", {
            name: "Filter Catalog",
          });

        focusElementInAct(firstRow);

        await waitFor(() => {
          expect(firstRow).toHaveClass("table-row-link--active");
        });

        focusElementInAct(filter);

        await waitFor(() => {
          expect(firstRow).not.toHaveClass("table-row-link--active");
        });
      });
    });

    test("mouse press does not paint the cursor; keyboard still claims it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable([
            notePayload(1, "AAAA"),
            notePayload(2, "BBBB"),
          ]),
          firstRow = await rowWithText("AAAA"),
          secondRow = await rowWithText("BBBB");

        pressMouseOnRow(firstRow);

        expect(firstRow).toHaveFocus();
        expect(firstRow).not.toHaveClass("table-row-link--active");

        await user.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(secondRow).toHaveFocus();
        });

        expect(secondRow).toHaveClass("table-row-link--active");
      });
    });

    test("down arrow cursor survives scrolling out of view and back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView([
            notePayload(1, "AAAA"),
            notePayload(2, "BBBB"),
          ]),
          firstRow = await rowWithText("AAAA"),
          secondRow = await rowWithText("BBBB");

        focusElementInAct(firstRow);
        await user.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(secondRow).toHaveFocus();
        });

        {
          const restoredRow = await returnRowAfterVirtualScroll(
            view.rerender,
            2,
            "BBBB",
          );

          expect(restoredRow).toHaveClass("table-row-link--active");
        }
      });
    });
  });

  describe("the Home and End keys in the slideshow and image preview", () => {
    test("the End key moves the slideshow to the last note and Home back to the first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshowOnFirstNote(user);

        await user.keyboard("{End}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/3");
        });

        expect(slideshowHeading()).toHaveTextContent("CCCC");

        await user.keyboard("{Home}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });

        expect(slideshowHeading()).toHaveTextContent("AAAA");
      });
    });

    test("the End and Home keys move the image preview to the last and first page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await startSlideshowOnFirstNote();

        await openImagePreview(user);
        await user.keyboard("{End}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/3/preview/back");
        });

        expectPreviewPage("CCCC", "6 / 6");

        await user.keyboard("{Home}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1/preview/front");
        });

        expectPreviewPage("AAAA", "1 / 6");
      });
    });

    test("ctrl+arrows page in fit view while modified Home stays put", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = await startSlideshowOnFirstNote();

        await openImagePreview(user);

        // Ctrl+Right pages the image preview in fit view, like Shift already did.
        await user.keyboard("{Control>}{ArrowRight}{/Control}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1/preview/back");
        });

        await user.keyboard("{End}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/3/preview/back");
        });

        // Ctrl+Home does not jump back to the first page.
        await user.keyboard("{Control>}{Home}{/Control}");

        expect(currentHash()).toContain("slideshow/3/preview/back");
        expect(
          screen.getByRole("heading", { level: 2, name: "CCCC" }),
        ).toBeInTheDocument();
      });
    });

    test("the Home and End keys change nothing in a Collection with a single note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable([notePayload(1, "AAAA")]);

        await user.click(await rowWithText("AAAA"));

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });

        await user.keyboard("{End}");
        await user.keyboard("{Home}");

        expect(currentHash()).toContain("slideshow/1");
      });
    });

    test("the Home and End keys suppress the browser default only when they move the slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshowOnFirstNote(user);

        // Already on the first note: Home is a no-op and left to the browser.
        expect(fireEvent.keyDown(testWindow, { key: "Home" })).toBe(true);

        // End moves the slideshow, so the browser default is suppressed.
        expect(fireEvent.keyDown(testWindow, { key: "End" })).toBe(false);
      });
    });

    test("the image preview suppresses the browser default only when it moves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshowOnFirstNote(user);

        await user.keyboard("{Enter}");
        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1/preview/front");
        });

        // Already on the first page: Home is a no-op and left to the browser.
        expect(fireEvent.keyDown(testWindow, { key: "Home" })).toBe(true);

        // End moves the preview, so the browser default is suppressed.
        expect(fireEvent.keyDown(testWindow, { key: "End" })).toBe(false);
      });
    });
  });

  describe("arrow modifiers and h/j/k/l aliases", () => {
    test("table row focus moves on plain j/k while a held shift leaves it alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable([
            notePayload(1, "AAAA"),
            notePayload(2, "BBBB"),
          ]),
          firstRow = await rowWithText("AAAA"),
          secondRow = await rowWithText("BBBB");

        focusElementInAct(firstRow);
        await pressKeysAndWaitForFocus(user, ["j"], secondRow);
        await pressKeys(user, [
          "{Shift>}{ArrowUp}{/Shift}",
          "{Shift>}k{/Shift}",
        ]);

        expectFocusState(secondRow, firstRow);

        await pressKeys(user, [
          "{Shift>}{ArrowDown}{/Shift}",
          "{Shift>}j{/Shift}",
        ]);

        expect(secondRow).toHaveFocus();

        await pressKeysAndWaitForFocus(user, ["k"], firstRow);
      });
    });

    test("alt+Down reorders the focused row while shift+Down leaves it alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const notes = [
          notePayload(1, "AAAA"),
          notePayload(2, "BBBB"),
          notePayload(THIRD_NOTE_ID, "CCCC"),
        ];

        mockReorderResponse(notes);

        {
          const user = setupTable(notes),
            firstRow = await rowWithText("AAAA");

          focusElementInAct(firstRow);
          await expectShiftArrowDownKeepsRow(user, firstRow);
          await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

          await waitFor(() => {
            expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
          });
          await waitFor(() => {
            expect(firstRow).toHaveFocus();
          });

          expect(firstRow).toHaveClass("table-row-link--active");
        }
      });
    });

    test("shift+Down in a filter field does not pull focus into the table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable([
            notePayload(1, "AAAA"),
            notePayload(2, "BBBB"),
          ]),
          firstRow = await rowWithText("AAAA"),
          filter = await screen.findByRole("searchbox", {
            name: "Filter Catalog",
          });

        focusElementInAct(filter);
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

        expect(filter).toHaveFocus();
        expect(firstRow).not.toHaveFocus();

        // Plain Down still jumps from the filter to the first row.
        await user.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(firstRow).toHaveFocus();
        });
      });
    });

    test("h/l change notes and j/k scroll the Note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { user, view } = setupTableView(threeNotes);

        await user.click(await rowWithText("AAAA"));

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/1");
        });

        await cycleSlideshowWithHl(user);

        {
          const slideScreen = requireElement(
              view.container.querySelector<HTMLElement>(".slideshow-screen"),
              "slideshow screen",
            ),
            scrollBy = installScrollSpy(slideScreen);

          await verifySlideshowScrollKeys(user, scrollBy);
        }
      });
    });

    test("shift keeps its own keys in the Note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await clickRowAndExpectHash(user);

        // Only modified arrows are inert; Shift+End/Home still navigate.
        await pressAndExpectHash(user, "{Shift>}{End}{/Shift}", "slideshow/3");
        await pressAndExpectHash(user, "{Shift>}{Home}{/Shift}", "slideshow/1");

        // Shift+Enter still opens the preview.
        await pressAndExpectHash(
          user,
          "{Shift>}{Enter}{/Shift}",
          "slideshow/1/preview/front",
        );
      });
    });

    test("shift/ctrl/cmd + Left/Right and h/l page images in fit view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await clickRowAndExpectHash(user);
        await pressAndExpectHash(user, "{Enter}", "slideshow/1/preview/front");
        await pressAndExpectHash(
          user,
          "{Shift>}{ArrowRight}{/Shift}",
          "slideshow/1/preview/back",
        );
        await pressAndExpectHash(
          user,
          "{Control>}{ArrowRight}{/Control}",
          "slideshow/2/preview/front",
        );
        await pressAndExpectHash(
          user,
          "{Meta>}{ArrowLeft}{/Meta}",
          "slideshow/1/preview/back",
        );
        await pressAndExpectHash(user, "l", "slideshow/2/preview/front");
        await pressAndExpectHash(user, "h", "slideshow/1/preview/back");

        // Modified vertical arrows do nothing in fit view.
        await pressKeysAndExpectHash(
          user,
          ["{Shift>}{ArrowDown}{/Shift}", "{Control>}{ArrowUp}{/Control}"],
          "slideshow/1/preview/back",
        );
      });
    });

    test("modified arrows pan the zoomed image while alt stays inert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        stubImageDecodeForTest();

        const user = userEvent.setup(),
          image = await openZoomedPreviewImage(user);

        expect(image.style.transform).toBe("translate(0px, 0px)");

        await panImageWithKeys(user, image, [
          ["{Shift>}{ArrowRight}{/Shift}", "translate(-12.5px, 0px)"],
          ["{Control>}{ArrowRight}{/Control}", "translate(-25px, 0px)"],
          ["{Meta>}{ArrowLeft}{/Meta}", "translate(-12.5px, 0px)"],
          // The `h/j/k/l` aliases match the arrows, including Shift-held spelling.
          ["{Shift>}l{/Shift}", "translate(-25px, 0px)"],
        ]);

        await user.keyboard("{Control>}{ArrowDown}{/Control}");

        expect(image.style.transform).toMatch(
          /^translate\(-25px, -11\.66\d*px\)$/,
        );

        await panImageWithKeys(user, image, [
          ["{Shift>}k{/Shift}", "translate(-25px, 0px)"],
          // Alt+arrow is inert even while the image is pannable.
          ["{Alt>}{ArrowRight}{/Alt}", "translate(-25px, 0px)"],
        ]);
      });
    });

    test("the shortcut help lists the new modifiers and aliases", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await user.keyboard("?");

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Keyboard shortcuts",
          });

          // The column-pan row gains the h/l aliases.
          expect(
            keysOfShortcutRow(
              dialog,
              "Pan the columns to reveal ones hidden by a narrow window",
            ),
          ).toStrictEqual(["←", "→", "h", "l"]);

          expectShortcutRows(dialog, [
            ["Jump to the first / last column", ["Ctrl/Cmd/Shift", "←", "→"]],
            ["Go to the previous note", ["Alt", "←"]],
            ["Go to the next note", ["Alt", "→"]],
            // The note editor advertises the save shortcuts.
            ["Save the note and keep editing", ["Ctrl/Cmd", "S"]],
            ["Save the note and close the editor", ["Ctrl/Cmd", "Shift", "S"]],
            ["Delete the note being edited", ["Ctrl/Cmd", "D"]],
            ["Add a note before the one being edited", ["Ctrl/Cmd", "A"]],
            // The image preview advertises its zoom, pan, wheel and double-click controls.
            ["Zoom in / out", ["+", "−"]],
            ["Pan the zoomed image", ["Ctrl/Cmd/Shift", "←", "↑", "→", "↓"]],
            ["Zoom in / out at the pointer", ["Wheel"]],
            ["Zoom in, or fit the image again", ["Double-click"]],
          ]);
        }
      });
    });

    test("the shortcut help notes shift+Up/Down is inert without advertising it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await user.keyboard("?");

        {
          const dialog = await screen.findByRole("dialog", {
              name: "Keyboard shortcuts",
            }),
            rowFocusRow = shortcutRow(
              dialog,
              /^Move focus between rows \(↑ from the first row/,
              "row focus shortcut",
            );

          // The row advertises only the plain keys, and says Shift does nothing.
          expect(
            Array.from(
              rowFocusRow.querySelectorAll("kbd"),
              (key: LockedElement) => key.textContent,
            ),
          ).toStrictEqual(["↑", "↓"]);
          expect(rowFocusRow.textContent).toContain("Shift+↑/↓ does nothing");
        }
      });
    });
  });

  describe("selection actions tab cycle", () => {
    test("tab after a checkbox selection lands on the bar's first action", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await clickRowCheckbox(user, "AAAA");

        {
          const bar = await findSelectionBar(),
            moveDown = barControl(bar, "Move 1 selected note down");

          await tabToControl(user, moveDown);
        }
      });
    });

    test("tab walks Move down, Tags, Ownership, Delete, Clear, then the last selected row's checkbox", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes),
          controls = await clickCheckboxAndLoadBar(user, "AAAA"),
          moveDown = barControl(controls.bar, "Move 1 selected note down");

        await tabToControl(user, moveDown);
        await tabToControl(user, controls.tagsButton);
        await tabToControl(user, controls.ownershipButton);
        await tabToControl(user, controls.deleteButton);
        await tabToControl(user, controls.clearButton);

        // A mouse selection leaves no live row cursor, so the exit targets the
        // Row selected most recently.
        await user.tab();

        expect(checkboxFor("AAAA")).toHaveFocus();
      });
    });

    test("moving the row cursor while a selection exists re-arms the bar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes),
          firstRow = await rowWithText("AAAA"),
          secondRow = await rowWithText("BBBB");

        await selectRowAndMoveCursorDown(user, firstRow, secondRow);

        {
          const controls = await getSelectionBarControls(),
            moveDown = barControl(controls.bar, "Move 1 selected note down");

          await tabToControl(user, moveDown);

          expect(secondRow).toHaveClass("table-row-link--active");

          await tabThroughRemainingBarControls(user, controls);
          await tabToControl(user, checkboxFor("BBBB"));
        }
      });
    });

    test("select-all also puts the bar first in the tab cycle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await user.click(
          await screen.findByRole("checkbox", {
            name: "Select all visible rows",
          }),
        );

        {
          const controls = await getSelectionBarControls();

          await tabToControl(user, controls.tagsButton);
          await tabToControl(user, controls.ownershipButton);
          await tabToControl(user, controls.deleteButton);
          await tabToControl(user, controls.clearButton);

          // With no cursor, the exit is the row selected most recently, which for
          // Select-all is the last row in the current view.
          await user.tab();

          expect(checkboxFor("CCCC")).toHaveFocus();
        }
      });
    });

    test("shift+Tab from the first bar action goes to the cursor row's actions button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes),
          firstRow = await rowWithText("AAAA");

        firstRow.focus();
        await user.keyboard(" ");

        {
          const controls = await getSelectionBarControls(),
            moveDown = barControl(controls.bar, "Move 1 selected note down");

          await tabToControl(user, moveDown);
          await user.tab({ shift: true });

          expect(actionsButtonFor("AAAA")).toHaveFocus();
          expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        }
      });
    });

    test("focus moving outside the table disarms the jump to the bar", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = setupTable(threeNotes);

        await clickRowCheckbox(user, "AAAA");

        {
          const controls = await getSelectionBarControls(),
            search = screen.getByRole("searchbox");

          await user.click(search);

          expect(search).toHaveFocus();

          await user.tab();

          expect(controls.deleteButton).not.toHaveFocus();
        }
      });
    });
  });

  describe("escape clears the selection before the row cursor", () => {
    test("escape on a selected row clears the selection and keeps the cursor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView(),
          row = await rowWithText("AAAA");

        await verifySpaceSelectsFocusedRow(user, row, "AAAA");
        await verifyEscapeClearsSelectionKeepsCursor(user, row, "AAAA");
        await user.keyboard("{Escape}");

        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();

        await waitFor(() => {
          expect(row).not.toHaveClass("table-row-link--active");
        });
      });
    });

    test("a mouse-only selection drops focus on Escape and the next Down repaints the last row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView(),
          rowA = await rowWithText("AAAA"),
          rowB = await rowWithText("BBBB");

        await verifyMouseSelectionShowsBar({ rowA, rowB, user });
        await verifyMouseSelectionEscape({
          container: view.container,
          rowA,
          rowB,
          user,
        });

        await user.keyboard("{ArrowDown}");

        expect(rowB).toHaveFocus();
        expect(rowB).toHaveClass("table-row-link--active");
        expect(rowA).not.toHaveClass("table-row-link--active");
      });
    });

    test("escape in the bar after a mouse-only selection resumes on the last row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView(),
          rowB = await rowWithText("BBBB");

        await selectByMouseAndFocusBarButton(
          user,
          ["AAAA", "BBBB"],
          "Move 2 selected notes down",
        );

        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(
          view.container.querySelector(".table-focus-anchor"),
        ).toHaveFocus();
        expect(rowB).not.toHaveClass("table-row-link--active");

        await user.keyboard("{ArrowDown}");

        expect(rowB).toHaveFocus();
        expect(rowB).toHaveClass("table-row-link--active");
      });
    });

    test("escape on the table anchor clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView(threeNotes);

        await clickRowCheckbox(user, "AAAA");

        expect(selectionBarRegion()).toBeInTheDocument();

        {
          const anchor = requireElement(
            view.container.querySelector<HTMLElement>(".table-focus-anchor"),
            "table focus anchor",
          );

          act(() => {
            anchor.focus();
          });

          await user.keyboard("{Escape}");

          expect(selectionBarRegion()).not.toBeInTheDocument();
          expect(checkboxFor("AAAA")).not.toBeChecked();
          expect(anchor).toHaveFocus();
        }
      });
    });

    test("escape after clicking above the table clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView(),
          row = await rowWithText("AAAA");

        await clickRowCheckbox(user, "AAAA");

        expect(selectionBarRegion()).toBeInTheDocument();

        await clickHeadingAndExpectBodyFocus(user, "Test");
        await user.keyboard("{Escape}");

        expectSelectionClearedFromAnchor(view.container);

        await user.keyboard("{ArrowDown}");

        expect(row).toHaveFocus();
        expect(row).toHaveClass("table-row-link--active");
      });
    });

    test("escape from a control above the table clears the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView();

        await clickRowCheckbox(user, "AAAA");

        expect(selectionBarRegion()).toBeInTheDocument();

        {
          const columnsButton = await screen.findByRole("button", {
            name: /Columns/,
          });

          await focusControlAndPressEscape(user, columnsButton);

          expect(selectionBarRegion()).not.toBeInTheDocument();
          expect(checkboxFor("AAAA")).not.toBeChecked();
          expect(columnsButton).toHaveFocus();
          expect(
            view.container.querySelector(".table-focus-anchor"),
          ).not.toHaveFocus();
        }
      });
    });
  });

  describe("escape clears the selection from fields and bars", () => {
    test("escape in the search field keeps the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = setupTable(threeNotes);

        await clickRowCheckbox(user, "AAAA");

        {
          const search = screen.getByRole("searchbox", {
            name: "Filter Catalog",
          });

          await user.type(search, "AAA");
          await user.keyboard("{Escape}");

          expect(search).not.toHaveFocus();
          expect(selectionBarRegion()).toBeInTheDocument();
          expect(checkboxFor("AAAA")).toBeChecked();
        }
      });
    });

    test("tab after clearing the selection enters the row's checkbox", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = setupTable(threeNotes),
          row = await rowWithText("AAAA");

        row.focus();
        await user.keyboard(" ");

        expect(checkboxFor("AAAA")).toBeChecked();

        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(row).toHaveFocus();

        await user.tab();

        expect(checkboxFor("AAAA")).toHaveFocus();
      });
    });

    test("escape in the bar clears the selection and returns to the cursor row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = setupTable(threeNotes),
          row = await rowWithText("AAAA");

        row.focus();
        await user.keyboard(" ");
        await tabToSelectionBarButton(user, "Move 1 selected note down");
        await user.keyboard("{Escape}");

        expect(selectionBarRegion()).not.toBeInTheDocument();
        expect(row).toHaveFocus();
        expect(row).toHaveClass("table-row-link--active");
        expect(checkboxFor("AAAA")).not.toBeChecked();
      });
    });

    test("escape in the bar without a cursor returns to the table anchor", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const { user, view } = setupTableView();

        await user.click(
          await screen.findByRole("checkbox", {
            name: "Select all visible rows",
          }),
        );

        {
          const controls = await getSelectionBarControls();

          await tabToControl(user, controls.tagsButton);
          await tabToControl(user, controls.ownershipButton);
          await tabToControl(user, controls.deleteButton);
          await user.keyboard("{Escape}");

          expect(selectionBarRegion()).not.toBeInTheDocument();
          expect(
            view.container.querySelector(".table-focus-anchor"),
          ).toHaveFocus();
        }
      });
    });

    test("escape on select-all clears the selection before leaving the header", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = setupTable(threeNotes),
          selectAll = await screen.findByRole("checkbox", {
            name: "Select all visible rows",
          }),
          firstRow = await rowWithText("AAAA");

        await escapeClearsSelectAllHeader(user, selectAll);

        // With the selection gone the header's own Escape takes over again.
        await user.keyboard("{Escape}");

        await waitFor(() => {
          expect(firstRow).toHaveFocus();
        });
      });
    });

    test("the actions menu closes before the selection clears", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupThreeNotes, async () => {
        const user = setupTable(threeNotes),
          row = await rowWithText("AAAA");

        row.focus();
        await user.keyboard(" ");

        {
          const actionsButton = actionsButtonFor("AAAA");

          await openRowActionsMenu(user, actionsButton, "Actions for AAAA");
          await escapeActionsMenuKeepsSelection(user, actionsButton, "AAAA");
          await escapeSelectionReturnsToActions(user, actionsButton, "AAAA");

          expect(row).toHaveClass("table-row-link--active");
        }
      });
    });
  });

  describe("the slideshow as a modal room", () => {
    test("is a named modal dialog, takes focus, and makes the table inert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        {
          const dialog = await openSlideshow(user);

          expect(dialog).toHaveAttribute("aria-modal", "true");
          expect(document.querySelector(".screen-body")).toHaveAttribute(
            "inert",
          );

          await waitFor(() => {
            expect(dialog).toHaveFocus();
          });
        }
      });
    });

    test("tab stays inside the room and wraps at both ends", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          dialog = await openSlideshow(user);

        await user.tab({ shift: true });

        {
          const next = screen.getByRole("button", { name: /^Next note/ });

          expect(next).toHaveFocus();

          await user.tab();

          expect(dialog.contains(document.activeElement)).toBe(true);
          expect(document.activeElement).not.toBe(next);
        }
      });
    });

    test("space on a focused control activates it instead of scrolling on", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshow(user);

        {
          const next = screen.getByRole("button", { name: /^Next note/ });
          next.focus();
        }
        await user.keyboard(" ");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/2");
        });

        expect(currentHash()).not.toContain("preview");
      });
    });

    test("enter on a focused control activates it instead of opening the preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshow(user);

        {
          const next = screen.getByRole("button", { name: /^Next note/ });
          next.focus();
        }
        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/2");
        });

        expect(currentHash()).not.toContain("preview");
      });
    });

    test("arrow navigation still works while a control has focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openSlideshow(user);

        screen.getByRole("button", { name: /^Next note/ }).focus();
        await user.keyboard("{ArrowRight}");

        await waitFor(() => {
          expect(currentHash()).toContain("slideshow/2");
        });
      });
    });

    test("the image popover is a nested dialog that returns focus to its thumbnail", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          room = await openSlideshow(
            user,
            slideshowNotesWithImages(threeNotes),
          ),
          thumbnail = screen.getByRole("button", {
            name: "Enlarge front image",
          });

        await openNestedImagePopover(user, room, thumbnail);
        await user.keyboard("{Escape}");

        await waitFor(() => {
          expect(currentHash()).not.toContain("preview");
        });
        await waitFor(() => {
          expect(thumbnail).toHaveFocus();
        });
      });
    });

    test("announces the note number and denomination on each index change", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        {
          const dialog = await openSlideshow(user);
          {
            const firstAnnouncement =
              within(dialog).getByText("note 1 of 3, AAAA");

            expect(firstAnnouncement).toHaveAttribute("aria-live", "polite");
          }

          await user.keyboard("{ArrowRight}");

          await waitFor(() => {
            expect(
              within(dialog).getByText("note 2 of 3, BBBB"),
            ).toBeInTheDocument();
          });
        }
      });
    });
  });
}
