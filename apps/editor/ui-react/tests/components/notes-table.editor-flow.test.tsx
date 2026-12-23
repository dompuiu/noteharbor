import { MemoryRouter, useLocation } from "react-router-dom";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { makeCollection, makeImage, makeNote, makeTag } = fixturesModule,
  { createNote, getNote, getNotes, getTags, reorderNotes, updateNote } =
    apiModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => { collections: DomainTypes.Collection[] };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: DomainTypes.Collection[] } => {
          const returnValue = {
            collections: [makeCollection({ id: 1, name: "Test" })],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  NEW_NOTE_ID = 99,
  THIRD_NOTE_ID = 3,
  TAG_ID_STRIDE = 100,
  POSITION_LABELS: Record<string, string> = {
    after: "After a note...",
  },
  ADD_MODE_COUNTER_TITLE = "A new note will be inserted here",
  notesState = { notes: [] as DomainTypes.Note[] },
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  currentHash = function currentHash(): string {
    return screen.getByTestId("route-hash").textContent;
  },
  rowFor = async function rowFor(denomination: string): Promise<HTMLElement> {
    const cell = await screen.findByText(denomination);
    return requireElement(
      cell.closest<HTMLElement>("tr"),
      `${denomination} row`,
    );
  },
  expectCreateAfter = function expectCreateAfter(): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toHaveValue(POSITION_LABELS.after);
    expect(
      document.querySelector(".position-picker-item.is-selected"),
    ).toHaveTextContent("BBBB");
  },
  railAddButton = function railAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  slideshowAddButton = function slideshowAddButton(): HTMLElement {
    // The rail and the slideshow top bar both read "Add note"; the rail button
    // Has no title, so the slideshow's own tooltip distinguishes it.
    return screen.getByTitle(/Add note/);
  },
  openEditorOn = async function openEditorOn(
    user: UserEvent,
    denomination: string,
  ): Promise<HTMLElement> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    const field = await screen.findByLabelText("Denomination");
    await waitFor(() => {
      expect(field).toHaveFocus();
    });
    return field;
  },
  openSlideshowOn = async function openSlideshowOn(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    const rowText = await screen.findByText(denomination);
    await user.click(
      requireElement(rowText.closest<HTMLElement>("tr"), `${denomination} row`),
    );
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow");
    });
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    notesState.notes = [
      note(1, "AAAA"),
      note(2, "BBBB"),
      note(THIRD_NOTE_ID, "CCCC"),
    ];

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

    vi.mocked(getNotes).mockImplementation(async () => {
      await Promise.resolve();
      const returnValue = {
        notes: notesState.notes.map((entry) => ({ ...entry })),
      };
      return returnValue;
    });
    vi.mocked(getNote).mockImplementation(async (id: number) => {
      await Promise.resolve();
      const returnValue = {
        note: requireElement(
          notesState.notes.find((entry) => entry.id === id),
          `note ${id}`,
        ),
      };
      return returnValue;
    });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(createNote).mockImplementation(
      async (payload: ApiTypes.NoteInput) => {
        await Promise.resolve();
        const created = note(NEW_NOTE_ID, payload.denomination || "NEW");
        notesState.notes = [...notesState.notes, created];
        return { note: created };
      },
    );
    vi.mocked(updateNote).mockImplementation(
      async (id: number, payload: ApiTypes.NoteInput) => {
        await Promise.resolve();
        const existing = requireElement(
            notesState.notes.find((entry) => entry.id === id),
            `note ${id}`,
          ),
          updated: DomainTypes.Note = makeNote({
            ...existing,
            catalog_number: payload.catalog_number,
            denomination: payload.denomination,
            grade: payload.grade,
            grading_company: payload.grading_company,
            issue_date: payload.issue_date,
            notes: payload.notes,
            owned: payload.owned,
            serial: payload.serial,
            tags: payload.tags.map((name, index) =>
              makeTag({ id: id * TAG_ID_STRIDE + index, name }),
            ),
            url: payload.url,
            watermark: payload.watermark,
          });
        notesState.notes = notesState.notes.map((entry) => {
          if (entry.id === id) {
            return updated;
          }
          return entry;
        });
        return { note: updated };
      },
    );
    vi.mocked(reorderNotes).mockImplementation(
      async (order: readonly number[]) => {
        await Promise.resolve();
        notesState.notes = order.flatMap((id) =>
          notesState.notes.filter((entry) => entry.id === id),
        );
        return { notes: notesState.notes.map((entry) => ({ ...entry })) };
      },
    );
  },
  openChangedEditor = async function openChangedEditor(
    user: UserEvent,
    denomination = "AAAA",
  ): Promise<HTMLElement> {
    const field = await openEditorOn(user, denomination);
    await user.type(field, "!");
    return field;
  },
  openBlurredChangedEditor = async function openBlurredChangedEditor(
    user: UserEvent,
  ): Promise<void> {
    const field = await openChangedEditor(user);
    act(() => {
      field.blur();
    });
  },
  blurActiveElement = function blurActiveElement(): void {
    const active = document.activeElement;

    if (active instanceof HTMLElement) {
      active.blur();
    }
  },
  blurFieldAndPressEscape = async function blurFieldAndPressEscape(
    user: UserEvent,
    field: LockedHTMLElement,
  ): Promise<void> {
    act(() => {
      field.blur();
    });
    await user.keyboard("{Escape}");
  },
  respondToDialog = async function respondToDialog(
    user: UserEvent,
    headingName: string | undefined,
    buttonName: string,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    if (headingName !== undefined && headingName.length > 0) {
      expect(
        within(dialog).getByRole("heading", { name: headingName }),
      ).toBeInTheDocument();
    }

    await user.click(within(dialog).getByRole("button", { name: buttonName }));
  },
  openRailAddForm = async function openRailAddForm(
    user: UserEvent,
  ): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(railAddButton());
    await screen.findByLabelText("Denomination");
  },
  editPositionField = async function editPositionField(
    user: UserEvent,
    value: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("textbox", { name: "Current note position" }),
    );
    const input = screen.getByRole("textbox", {
      name: "Current note position",
    });
    await user.type(input, value);
  },
  createNoteFromRail = async function createNoteFromRail(
    user: UserEvent,
    actionName: string,
    content = "NEW",
  ): Promise<void> {
    await screen.findByText("AAAA");
    await user.click(railAddButton());
    await user.type(await screen.findByLabelText("Denomination"), content);
    await user.click(screen.getByRole("button", { name: actionName }));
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
  expectCreateOverlayOverSlideshow =
    async function expectCreateOverlayOverSlideshow(): Promise<void> {
      expect(currentHash()).toContain("slideshow/2");
      expect(currentHash()).toContain("overlay=create");

      {
        const counter = await screen.findByTitle(ADD_MODE_COUNTER_TITLE);

        expect(counter).toHaveTextContent("? / 3");
      }
      // The slideshow stays rendered behind the editor. Its controls are inert
      // While the overlay is open (out of the tab order and the accessibility
      // Tree), so pin the survival on a DOM attribute that outlives `inert`: the
      // Slideshow's own "Previous note" tooltip, and the inert backdrop itself.
      {
        const slideshowSurvivor = screen.getByTitle("Previous note (←)");

        expect(slideshowSurvivor).toBeInTheDocument();
        expect(slideshowSurvivor.closest("[inert]")).not.toBeNull();
      }

      // The table behind is inert too, so a Tab cannot reach a row's actions
      // Menu (or the toolbar) and silently drop the new Note.
      expect(
        screen
          .getByRole("button", { name: "Actions for AAAA" })
          .closest("[inert]"),
      ).not.toBeNull();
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
  setFrontImageNotesDatabase = function setFrontImageNotesDatabase(): void {
    notesState.notes = [
      {
        ...note(1, "AAAA"),
        images: [makeImage({ localPath: "/images/front.jpg" })],
      },
      note(2, "BBBB"),
    ];
  },
  openFrontImagePreviewInEditor = async function openFrontImagePreviewInEditor(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await openEditorOn(user, "AAAA");
    const trigger = screen.getByRole("button", {
      name: "View Front full image",
    });
    await user.click(trigger);

    expect(screen.getByRole("dialog", { name: "AAAA" })).toBeInTheDocument();

    return trigger;
  },
  openEditorAndRestoreOriginal = async function openEditorAndRestoreOriginal(
    user: UserEvent,
  ): Promise<void> {
    const field = await openEditorOn(user, "AAAA");
    await user.type(field, "!");
    await user.clear(field);
    await user.type(field, "AAAA");
  },
  closeEditorWithCloseButton = async function closeEditorWithCloseButton(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  },
  closeEditorWithEscape = async function closeEditorWithEscape(
    user: UserEvent,
  ): Promise<void> {
    const field = await screen.findByLabelText("Denomination");
    act(() => {
      field.blur();
    });
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  },
  requestCloseAndDismissWithEscape =
    async function requestCloseAndDismissWithEscape(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Close" }));
      await screen.findByRole("dialog");
      // Escape closes the confirmation without discarding anything.
      await user.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    },
  renderTableAndOpenEditorOnRow = async function renderTableAndOpenEditorOnRow(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    const row = await rowFor("BBBB");
    row.focus();
    await openEditorOn(user, "BBBB");
    return row;
  },
  focusRowAndOpenChangedEditor = async function focusRowAndOpenChangedEditor(
    user: UserEvent,
    denomination = "BBBB",
  ): Promise<void> {
    renderTable();
    const row = await rowFor(denomination);
    row.focus();
    {
      const field = await openEditorOn(user, denomination);
      await user.type(field, "!");
      act(() => {
        field.blur();
      });
    }
  },
  renderAndOpenSlideshowEditor = async function renderAndOpenSlideshowEditor(
    user: UserEvent,
  ): Promise<HTMLElement> {
    renderTable();
    await openSlideshowOn(user, "AAAA");
    await user.click(screen.getByRole("button", { name: "Edit note" }));
    return screen.findByLabelText("Denomination");
  },
  expectSaveButtonShortcuts = function expectSaveButtonShortcuts(
    save: LockedHTMLElement,
    saveAndClose: LockedHTMLElement,
  ): void {
    expect(save).toHaveClass("button-primary");
    expect(saveAndClose).not.toHaveClass("button-primary");
    expect(save).toHaveAttribute("data-shortcut", "Ctrl+S");
    expect(saveAndClose).toHaveAttribute("data-shortcut", "Ctrl+Shift+S");
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute(
      "data-shortcut",
      "Esc",
    );
  },
  expectEditorActionShortcuts = function expectEditorActionShortcuts(
    save: LockedHTMLElement,
  ): void {
    expect(screen.getByRole("button", { name: "Add before" })).toHaveAttribute(
      "data-shortcut",
      "Ctrl+A",
    );
    expect(screen.getByRole("button", { name: "Delete note" })).toHaveAttribute(
      "data-shortcut",
      "Ctrl+D",
    );
    // The hierarchy the reduction settles: Save closes the action row, Add
    // Before sits with the position counter, and Delete stands at the foot of
    // The panel, outside the header.
    expect(
      requireElement(save.closest(".inline-actions"), "inline actions")
        .lastElementChild,
    ).toBe(save);
  },
  expectEditorActionLayout = function expectEditorActionLayout(): void {
    {
      const save = screen.getByRole("button", { name: "Save" }),
        saveAndClose = screen.getByRole("button", { name: "Save & close" });
      expectSaveButtonShortcuts(save, saveAndClose);
      expectEditorActionShortcuts(save);
    }

    expect(
      screen
        .getByRole("button", { name: "Add before" })
        .closest(".note-editor-position"),
    ).not.toBeNull();

    {
      const deleteNote = screen.getByRole("button", { name: "Delete note" });

      expect(deleteNote.closest(".note-editor-danger-zone")).not.toBeNull();
      expect(deleteNote.closest(".panel-heading")).toBeNull();
    }
  },
  openRowDeleteDialog = async function openRowDeleteDialog(
    user: UserEvent,
    denomination: string,
  ): Promise<void> {
    await screen.findByText(denomination);
    await user.click(
      screen.getByRole("button", { name: `Actions for ${denomination}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
  },
  expectSaveShortcutIgnoredInDeleteDialog =
    async function expectSaveShortcutIgnoredInDeleteDialog(
      user: UserEvent,
    ): Promise<void> {
      await user.click(screen.getByRole("button", { name: "Delete note" }));
      {
        const dialog = await screen.findByRole("dialog");

        await user.keyboard("{Control>}s{/Control}");

        expect(updateNote).not.toHaveBeenCalled();
        expect(currentHash()).toContain("edit/2");

        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }
    },
  expectOverlayKeepsKeyboardFocus =
    async function expectOverlayKeepsKeyboardFocus(
      user: UserEvent,
    ): Promise<void> {
      const close = screen.getByRole("button", { name: "Close" });
      close.focus();

      expect(close).toHaveFocus();

      await user.keyboard("/");

      expect(close).toHaveFocus();

      await user.keyboard("e");

      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).toBeNull();
      expect(close).toHaveFocus();
    },
  attemptNextNoteNavigation = async function attemptNextNoteNavigation(
    user: UserEvent,
    headingName: string | undefined,
    buttonName: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Edit next note" }));
    await respondToDialog(user, headingName, buttonName);
  },
  registerChangedExitTests = function registerChangedExitTests(): void {
    test("navigating away from a changed Note asks first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openChangedEditor(user);
        await attemptNextNoteNavigation(
          user,
          "Discard changes?",
          "Keep editing",
        );

        expect(currentHash()).toContain("edit/1");
        await expect(
          screen.findByLabelText("Denomination"),
        ).resolves.toHaveValue("AAAA!");

        // Discard completes the navigation.
        await attemptNextNoteNavigation(user, undefined, "Discard");

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });
      });
    });

    test("an unchanged Note navigates with no prompt", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "AAAA");

        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("escape closes the Image popover, not the editor behind it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        setFrontImageNotesDatabase();
        {
          const trigger = await openFrontImagePreviewInEditor(user);

          await user.keyboard("{Escape}");

          expect(
            screen.queryByRole("dialog", { name: "AAAA" }),
          ).not.toBeInTheDocument();
          // The draft stays open under the layer it opened, and focus returns to
          // The action that enlarged the scan.
          expect(currentHash()).toContain("edit/1");
          expect(screen.getByLabelText("Denomination")).toHaveValue("AAAA");
          expect(trigger).toHaveFocus();
        }
      });
    });

    test("escape belongs to the popover even when focus has left it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        setFrontImageNotesDatabase();
        await openFrontImagePreviewInEditor(user);

        // Nothing behind the popover may close the draft when the layer, not its
        // Inner focus, is what still owns the key.
        act(() => {
          blurActiveElement();
        });
        await user.keyboard("{Escape}");

        expect(
          screen.queryByRole("dialog", { name: "AAAA" }),
        ).not.toBeInTheDocument();
        expect(currentHash()).toContain("edit/1");
        expect(screen.getByLabelText("Denomination")).toHaveValue("AAAA");
      });
    });

    test("stepping through unchanged notes never prompts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "AAAA");

        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );
        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });

        // Step again while the next Note is still loading: no false dirty flag.
        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );
        await waitFor(() => {
          expect(currentHash()).toContain("edit/3");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("a typed jump is gated the same way", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openChangedEditor(user);
        await editPositionField(user, "2{Enter}");
        await respondToDialog(user, undefined, "Discard");

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });
      });
    });
  },
  trackRowFocus = function trackRowFocus(
    row: LockedHTMLElement,
  ): readonly (Element | null)[] {
    const inertAncestors: (Element | null)[] = [],
      nativeFocus = row.focus.bind(row);

    Reflect.set(row, "focus", (options?: Readonly<FocusOptions>) => {
      inertAncestors.push(row.closest("[inert]"));
      nativeFocus(options);
    });

    return inertAncestors;
  },
  expectRealFocus = function expectRealFocus(
    calls: readonly (LockedElement | null)[],
  ): void {
    expect(calls.length).toBeGreaterThan(0);

    for (const inertAncestor of calls) {
      expect(inertAncestor).toBeNull();
    }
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

describe("the counter in create mode", () => {
  test("adding a Note shows ? / N in place of a number", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(railAddButton());

      {
        const counter = await screen.findByTitle(ADD_MODE_COUNTER_TITLE);

        expect(counter).toHaveTextContent("? / 3");
        expect(counter).not.toHaveTextContent("1 / 3");
      }
    });
  });

  test("an arrow while adding opens the neighbouring Note for editing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(railAddButton());
      await screen.findByLabelText("Denomination");

      await user.click(screen.getByRole("button", { name: "Edit next note" }));

      await waitFor(() => {
        expect(currentHash()).toContain("edit/1");
      });
    });
  });

  test("a typed jump while adding opens that Note for editing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openRailAddForm(user);
      await editPositionField(user, "2{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("edit/2");
      });
    });
  });

  test("an empty view shows ? / 0 with no arrows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.notes = [];
      const user = userEvent.setup();
      renderTable();

      await waitFor(() => {
        expect(
          screen.queryByRole("button", { name: "Add note" }),
        ).not.toBeNull();
      });
      await user.click(railAddButton());

      await expect(
        screen.findByTitle(ADD_MODE_COUNTER_TITLE),
      ).resolves.toHaveTextContent("? / 0");
      expect(
        screen.queryByRole("button", { name: "Edit previous note" }),
      ).not.toBeInTheDocument();
    });
  });
});

describe("adding from the Note slideshow", () => {
  test("add note opens create mode over the slideshow with the current count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openSlideshowCreateForm(user);
      await expectCreateOverlayOverSlideshow();
    });
  });

  test("the slideshow's shortcuts are inactive while the create overlay is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await startSlideshowCreateWithKeyboard(user);

      await user.keyboard("e");

      expect(currentHash()).toContain("overlay=create");
      expect(currentHash()).not.toContain("overlay=edit");
    });
  });

  test("add & close returns to the slideshow on the new Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "BBBB");
      await saveNewNoteFromSlideshow(user, "Add & close");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/99");
      });

      expect(currentHash()).not.toContain("overlay");
      // The slideshow keeps the frozen list it was opened with: the context
      // (collection + filter/sort snapshot) survives the save-and-return.
      expect(currentHash()).toContain("collection=1");
      // The new Note landed immediately before BBBB (id 2).
      expect(reorderNotes).toHaveBeenCalledWith(
        [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
        1,
      );
    });
  });

  test("the slideshow's own counter jumps to a typed Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "AAAA");

      await user.click(screen.getByRole("textbox", { name: "Note position" }));
      {
        const input = screen.getByRole("textbox", { name: "Note position" });
        await user.type(input, "3{Enter}");
      }

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/3");
      });
    });
  });

  test("the image preview's counter jumps to a typed page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "AAAA");
      await jumpImagePreviewToFourthPage(user);

      // The 4th page in a front/back-per-note sequence is the second note's back.
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2/preview/back");
      });
    });
  });

  test("a starts adding and e opens the note on screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "BBBB");
      await dismissSlideshowCreateOverlay(user);

      await user.keyboard("e");
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
        expect(currentHash()).toContain("overlay=edit");
      });
    });
  });

  test("add stays in the editor over the slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openSlideshowOn(user, "BBBB");

      await user.click(slideshowAddButton());
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/99");
        expect(currentHash()).toContain("overlay=edit");
      });

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "NEW",
      );
    });
  });
});

describe("leaving a changed Note editor", () => {
  registerChangedExitTests();

  describe("unchanged and saved exits do not prompt", () => {
    test("an unchanged typed jump navigates with no prompt", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "BBBB");

        await user.click(
          screen.getByRole("textbox", { name: "Current note position" }),
        );
        {
          const input = screen.getByRole("textbox", {
            name: "Current note position",
          });
          await user.type(input, "1{Enter}");
        }

        await waitFor(() => {
          expect(currentHash()).toContain("edit/1");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("an unchanged Note closes with no prompt from Close or Escape", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorOn(user, "AAAA");
        await closeEditorWithCloseButton(user);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        await openEditorOn(user, "AAAA");
        await closeEditorWithEscape(user);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("changing a value back to what it was does not arm the prompt", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openEditorAndRestoreOriginal(user);
        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );

        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    test("saving never prompts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        {
          const field = await openEditorOn(user, "AAAA");
          await user.type(field, "!");
        }

        await user.click(screen.getByRole("button", { name: "Save & close" }));

        await waitFor(() => {
          expect(currentHash()).not.toContain("edit");
        });

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });
  });

  describe("changed exits ask before discarding", () => {
    test("a keyboard arrow is gated the same way", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openBlurredChangedEditor(user);
        await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
        await respondToDialog(user, undefined, "Keep editing");

        expect(currentHash()).toContain("edit/1");

        await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
        await respondToDialog(user, undefined, "Discard");
        await waitFor(() => {
          expect(currentHash()).toContain("edit/2");
        });
      });
    });

    test("a changed new Note names what will be lost", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await screen.findByText("AAAA");

        await user.click(railAddButton());
        await user.type(await screen.findByLabelText("Denomination"), "NEW");
        await user.click(
          screen.getByRole("button", { name: "Edit next note" }),
        );

        {
          const dialog = await screen.findByRole("dialog");

          expect(
            within(dialog).getByRole("heading", { name: "Discard new note?" }),
          ).toBeInTheDocument();
        }
      });
    });

    test("close confirms, and Escape dismisses the confirmation only", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openBlurredChangedEditor(user);
        await requestCloseAndDismissWithEscape(user);

        expect(currentHash()).toContain("edit/1");

        await user.click(screen.getByRole("button", { name: "Close" }));
        await respondToDialog(user, undefined, "Discard");

        await waitFor(() => {
          expect(currentHash()).not.toContain("edit");
        });
      });
    });

    test("escape on a changed Note asks before closing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderTable();
        await openBlurredChangedEditor(user);
        await user.keyboard("{Escape}");

        expect(
          within(await screen.findByRole("dialog")).getByRole("heading", {
            name: "Discard changes?",
          }),
        ).toBeInTheDocument();
        expect(currentHash()).toContain("edit/1");
      });
    });
  });
});

describe("focus returning to the Table when the Note editor closes", () => {
  // `jsdom` cannot enforce `inert`, so the regression is a timing one: record
  // Whether the row was still inside the inert subtree when the app asked for
  // Focus. A request made from `closeEditor` itself sees the overlay mounted
  // And the table inert; a request deferred until the overlay is gone sees
  // `null`.
  const trackFocusForClose = trackRowFocus,
    expectRealCloseFocus = expectRealFocus,
    closeEditorAndCheckFocusReturns =
      async function closeEditorAndCheckFocusReturns(
        user: UserEvent,
        row: LockedHTMLElement,
      ): Promise<void> {
        const focusCalls = trackFocusForClose(row);
        await user.click(screen.getByRole("button", { name: "Close" }));

        await waitFor(() => {
          expect(
            screen.queryByLabelText("Denomination"),
          ).not.toBeInTheDocument();
        });
        expectRealCloseFocus(focusCalls);

        expect(row).toHaveFocus();
      },
    closeEditorWithEscapeAndCheckFocusReturns =
      async function closeEditorWithEscapeAndCheckFocusReturns(
        user: UserEvent,
        row: LockedHTMLElement,
      ): Promise<void> {
        const field = await screen.findByLabelText("Denomination"),
          focusCalls = trackFocusForClose(row);

        act(() => {
          field.blur();
        });
        await user.keyboard("{Escape}");

        await waitFor(() => {
          expect(
            screen.queryByLabelText("Denomination"),
          ).not.toBeInTheDocument();
        });
        expectRealCloseFocus(focusCalls);

        expect(row).toHaveFocus();
      };

  test("close only focuses the row once the table is no longer inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        row = await renderTableAndOpenEditorOnRow(user);
      await closeEditorAndCheckFocusReturns(user, row);
    });
  });

  test("escape only focuses the row once the table is no longer inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        row = await renderTableAndOpenEditorOnRow(user);
      await closeEditorWithEscapeAndCheckFocusReturns(user, row);
    });
  });

  test("space selects the returned row without an arrow press first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        row = await renderTableAndOpenEditorOnRow(user);
      await closeEditorWithEscape(user);

      expect(row).toHaveFocus();

      await user.keyboard(" ");

      expect(
        screen.getByRole("checkbox", { name: "Select BBBB" }),
      ).toBeChecked();
      expect(
        screen.getByRole("region", { name: "Selection actions" }),
      ).toHaveTextContent("1 selected");
    });
  });

  test("discarding a changed Note lands focus on a row, never <body>", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await focusRowAndOpenChangedEditor(user);

      await user.keyboard("{Escape}");
      await respondToDialog(user, undefined, "Discard");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });

      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.closest("tr")).not.toBeNull();
    });
  });

  test("an editor opened over the slideshow still returns to the slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        field = await renderAndOpenSlideshowEditor(user);
      await blurFieldAndPressEscape(user, field);

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
      });

      expect(currentHash()).not.toContain("overlay");
      expect(
        screen.getByTitle("Previous note (←)").closest("[inert]"),
      ).toBeNull();
      expect(document.activeElement?.closest("tr")).toBeNull();
    });
  });
});

describe("the counter's editable number in the editor", () => {
  test("arrows move the caret instead of changing notes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");
      await editPositionField(user, "1");
      await user.keyboard("{ArrowLeft}");

      expect(currentHash()).toContain("edit/2");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("two save actions", () => {
  test("add stays in the editor on the new Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(railAddButton());
      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add" }));

      await waitFor(() => {
        expect(currentHash()).toContain("edit/99");
      });

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "NEW",
      );
    });
  });

  test("add & close returns to the table on the new Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await createNoteFromRail(user, "Add & close");

      {
        const createdRow = await rowFor("NEW");
        await waitFor(() => {
          expect(createdRow).toHaveFocus();
        });
      }

      expect(currentHash()).not.toContain("edit");
    });
  });

  test("save keeps the editor open on the edited Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openChangedEditor(user);
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(updateNote).toHaveBeenCalled();
      });

      expect(currentHash()).toContain("edit/1");
      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "AAAA!",
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  test("the two save actions have distinct accessible names", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");

      expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Save & close" }),
      ).toBeInTheDocument();
    });
  });

  test("save keeps the editor open over the slideshow on the edited Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        field = await renderAndOpenSlideshowEditor(user);
      await user.type(field, "!");
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
        expect(currentHash()).toContain("overlay=edit");
      });

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "AAAA!",
      );
      expect(
        screen.queryByRole("dialog", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
    });
  });

  test("save & close returns to the slideshow on the edited Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        field = await renderAndOpenSlideshowEditor(user);
      await user.type(field, "!");
      await user.click(screen.getByRole("button", { name: "Save & close" }));

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
        expect(currentHash()).not.toContain("overlay");
      });

      expect(
        screen.queryByRole("dialog", { name: "Discard changes?" }),
      ).not.toBeInTheDocument();
    });
  });

  test("ctrl+S keeps the editor open on the edited Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openChangedEditor(user);
      await user.keyboard("{Control>}s{/Control}");

      await waitFor(() => {
        expect(updateNote).toHaveBeenCalled();
      });

      expect(currentHash()).toContain("edit/1");
      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "AAAA!",
      );
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  test("ctrl+shift+S closes the editor on the edited Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const field = await openEditorOn(user, "AAAA");

        await user.type(field, "!");
      }
      await user.keyboard("{Control>}{Shift>}s{/Shift}{/Control}");

      await waitFor(() => {
        expect(currentHash()).not.toContain("edit");
      });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("the editor's collection actions", () => {
  test("save is the primary action; every editor action shows its shortcut", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");
      expectEditorActionLayout();
    });
  });

  test("add before opens create mode ahead of the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Add before" }));

      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      // The new Note landed immediately before BBBB (id 2).
      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
          1,
        );
      });
    });
  });

  test("delete removes the edited note and closes the editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Delete note" }));
      await respondToDialog(user, undefined, "Delete");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(currentHash()).not.toContain("edit");
      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  });

  test("cancelling Delete keeps the note and the editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.click(screen.getByRole("button", { name: "Delete note" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(screen.getByLabelText("Denomination")).toHaveValue("BBBB");
      expect(currentHash()).toContain("edit/2");
    });
  });

  test("ctrl+A opens create mode ahead of the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const field = await openEditorOn(user, "BBBB");

        // Ctrl+A is the add-before shortcut only when no field owns the key.
        act(() => {
          field.blur();
        });
      }
      await user.keyboard("{Control>}a{/Control}");

      await user.type(await screen.findByLabelText("Denomination"), "NEW");
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      await waitFor(() => {
        expect(reorderNotes).toHaveBeenCalledWith(
          [1, NEW_NOTE_ID, 2, THIRD_NOTE_ID],
          1,
        );
      });
    });
  });

  test("ctrl+D deletes the edited note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.keyboard("{Control>}d{/Control}");

      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(currentHash()).not.toContain("edit");
    });
  });

  test("ctrl+A in a field keeps select-all and does not add a note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "BBBB");

      await user.keyboard("{Control>}a{/Control}");

      // Still editing BBBB, not creating a note before it.
      expect(currentHash()).toContain("edit/2");
      expect(screen.getByLabelText("Denomination")).toBeInTheDocument();
    });
  });

  test("the save shortcut is ignored while the delete dialog is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(updateNote).mockClear();
      const user = userEvent.setup();
      renderTable();
      await openChangedEditor(user, "BBBB");
      await expectSaveShortcutIgnoredInDeleteDialog(user);

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "BBBB!",
      );
    });
  });
});

describe("deleting the Note being edited from the slideshow", () => {
  test("moves to the next note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "BBBB");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/3");
      });

      expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
    });
  });

  test("moves to the previous note when it was the last", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "CCCC");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    });
  });

  test("moves to the next note when it was the first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "AAAA");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    });
  });

  test("returns to the Table when it was the only note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      notesState.notes = [note(1, "AAAA")];
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await deleteEditingFromSlideshow(user, "AAAA");

      await waitFor(() => {
        expect(currentHash()).not.toContain("slideshow");
      });

      expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
    });
  });
});

describe("the A shortcut in the Table", () => {
  test("with no row focused it opens the create form", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("#new");
      });

      await expect(
        screen.findByLabelText("Denomination"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("with a row focused it inserts after that row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const row = await rowFor("BBBB");
        row.focus();
      }

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("after=2");
      });
      expectCreateAfter();
    });
  });

  test("with focus inside a row's control it still inserts after that row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      screen.getByRole("button", { name: "Actions for BBBB" }).focus();

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("after=2");
      });
      expectCreateAfter();
    });
  });

  test("with a row's checkbox focused it still inserts after that row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      screen.getByRole("checkbox", { name: "Select BBBB" }).focus();

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("after=2");
      });
      expectCreateAfter();
    });
  });
});

describe("table shortcuts from a row checkbox", () => {
  test("e opens the focused note's editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      screen.getByRole("checkbox", { name: "Select BBBB" }).focus();

      await user.keyboard("e");

      await waitFor(() => {
        expect(currentHash()).toContain("edit/2");
      });

      await expect(
        screen.findByLabelText("Denomination"),
      ).resolves.toBeInTheDocument();
    });
  });
});

describe("shortcut tooltips", () => {
  test("the row actions menu and Add note expose their shortcuts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      );

      expect(
        screen.getByRole("menuitem", { name: "Copy details" }),
      ).toHaveAttribute("data-shortcut", "c");
      expect(
        screen.getByRole("menuitem", { name: "Insert note below" }),
      ).toHaveAttribute("data-shortcut", "a");
      expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
        "data-shortcut",
        "e",
      );
      expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveAttribute(
        "data-shortcut",
        "d",
      );
      expect(railAddButton()).toHaveAttribute("data-shortcut", "a");
    });
  });
});

describe("destructive confirmations use the app dialog", () => {
  test("cancelling a delete keeps the Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      await user.click(
        screen.getByRole("button", { name: "Actions for BBBB" }),
      );
      await user.click(screen.getByRole("menuitem", { name: "Delete" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(screen.getByText("BBBB")).toBeInTheDocument();
    });
  });

  test("confirming a delete removes the Note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openRowDeleteDialog(user, "BBBB");
      await respondToDialog(user, "Delete BBBB?", "Delete");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });
    });
  });
});

describe("table shortcuts behind the note editor", () => {
  test("slash and e stay in the overlay instead of reaching the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");
      await expectOverlayKeepsKeyboardFocus(user);
    });
  });
});
