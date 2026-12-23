import { MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NoteEditForm from "../../src/components/note-edit-form";
import type { SaveSuccessHandler } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";

const { setCollectionNoteCount, INCREMENTED_DESTINATION_COUNT } = vi.hoisted(
    () => {
      const returnValue = {
        INCREMENTED_DESTINATION_COUNT: 3,
        setCollectionNoteCount: vi.fn(),
      };
      return returnValue;
    },
  ),
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return (
      <div data-testid="route">
        {location.pathname} {JSON.stringify(location.state)}
      </div>
    );
  },
  route = function route(): string {
    return screen.getByTestId("route").textContent;
  },
  renderEditor = function renderEditor(
    properties = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <LocationProbe />
        <NoteEditForm
          noteId={1}
          overlay
          selectedCollectionId={1}
          {...properties}
        />
      </MemoryRouter>,
    );
  },
  typeNewNote = async function typeNewNote(user: UserEvent): Promise<void> {
    await screen.findByLabelText("Denomination");
    await user.type(screen.getByLabelText("Denomination"), "NEW");
  },
  saveToOtherWithoutRedirect = async function saveToOtherWithoutRedirect(
    user: UserEvent,
  ): Promise<void> {
    const checkbox = screen.getByRole("checkbox", {
      name: "Show Other after saving",
    });
    await user.click(checkbox);
    await user.click(
      await screen.findByRole("button", { name: "Save & close" }),
    );
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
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
      useCollections: () => {
        collections: {
          id: number;
          is_default: number;
          name: string;
          note_count: number;
        }[];
        setCollectionNoteCount: Mock;
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: {
            id: number;
            is_default: number;
            name: string;
            note_count: number;
          }[];
          setCollectionNoteCount: Mock;
        } => {
          const returnValue = {
            collections: [
              { id: 1, is_default: 1, name: "Test", note_count: 3 },
              { id: 2, is_default: 0, name: "Other", note_count: 2 },
            ],
            setCollectionNoteCount,
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

{
  const { chooseSelectOption } = selectFieldModule,
    { makeNote } = fixturesModule,
    {
      createNote,
      getNote,
      getNotes,
      getTags,
      moveNote,
      reorderNotes,
      updateNote,
    } = apiModule,
    noteOne = makeNote({
      collection_id: 1,
      denomination: "AAAA",
      display_order: 1,
      id: 1,
    }),
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      localStorage.clear();
      vi.mocked(getNote).mockResolvedValue({ note: { ...noteOne } });
      vi.mocked(getNotes).mockImplementation(async (collectionId) => {
        await Promise.resolve();
        let notesValue: DomainTypes.Note[] = [];
        if (collectionId === 1) {
          notesValue = [{ ...noteOne }];
        }
        return {
          notes: notesValue,
        };
      });
      vi.mocked(getTags).mockResolvedValue({ tags: [] });
      vi.mocked(updateNote).mockResolvedValue({ note: { ...noteOne } });
      vi.mocked(createNote).mockImplementation(
        async (_payload, collectionId) => {
          await Promise.resolve();
          const returnValue = {
            note: { ...noteOne, collection_id: collectionId ?? 1, id: 9 },
          };
          return returnValue;
        },
      );
      vi.mocked(moveNote).mockImplementation(async ({ targetCollectionId }) => {
        await Promise.resolve();
        const returnValue = {
          note: { ...noteOne, collection_id: targetCollectionId },
        };
        return returnValue;
      });
      vi.mocked(reorderNotes).mockImplementation(async (ids, collectionId) => {
        await Promise.resolve();
        const returnValue = {
          notes: ids.map((id) => {
            const returnValue = {
              ...noteOne,
              collection_id: collectionId ?? 1,
              id,
            };
            return returnValue;
          }),
        };
        return returnValue;
      });
    },
    chooseOther = async function chooseOther(user: UserEvent): Promise<void> {
      await screen.findByLabelText("Denomination");
      await chooseSelectOption(user, "Collection", "Other");
    },
    createNoteInOther = async function createNoteInOther(
      user: UserEvent,
    ): Promise<void> {
      await typeNewNote(user);
      await chooseSelectOption(user, "Collection", "Other");
      await user.click(
        await screen.findByRole("button", { name: "Add & close" }),
      );
      await waitFor(() => {
        expect(createNote).toHaveBeenCalledTimes(1);
      });
    },
    createNoteInCurrent = async function createNoteInCurrent(
      user: UserEvent,
    ): Promise<void> {
      await typeNewNote(user);
      await user.click(
        await screen.findByRole("button", { name: "Add & close" }),
      );
    };

  describe("changing a note's collection in the editor", () => {
    test("a changed collection redirects to the destination by default", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderEditor();

        await chooseOther(user);
        await user.click(
          await screen.findByRole("button", { name: "Save & close" }),
        );

        await waitFor(() => {
          expect(route()).toContain("/catalog/collections/2/view");
        });

        expect(route()).toContain('"toast":"Moved to Other."');
        expect(route()).toContain('"highlightNoteIds":[1]');
      });
    });

    test("turning the checkbox off keeps the save on this screen", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onSaveSuccess = vi.fn<SaveSuccessHandler>();
        renderEditor({ onSaveSuccess });
        await chooseOther(user);
        await saveToOtherWithoutRedirect(user);

        await waitFor(() => {
          expect(onSaveSuccess).toHaveBeenCalledTimes(1);
        });

        expect(onSaveSuccess.mock.calls[0][0].collection).toMatchObject({
          id: 2,
          name: "Other",
        });
        expect(onSaveSuccess.mock.calls[0][0].message).toBe("Moved to Other.");
        expect(route()).toContain("/catalog/collections/1/view");
      });
    });

    test("creating into another collection names it in the redirect", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderEditor({ noteId: undefined });
        await createNoteInOther(user);

        await waitFor(() => {
          expect(route()).toContain("/catalog/collections/2/view");
        });

        expect(vi.mocked(createNote).mock.calls[0][1]).toBe(2);
        expect(moveNote).not.toHaveBeenCalled();
        expect(route()).toContain('"toast":"Note added to Other."');
      });
    });

    test("creating into another collection increments the destination rail count", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderEditor({ noteId: undefined });
        await createNoteInOther(user);

        await waitFor(() => {
          expect(setCollectionNoteCount).toHaveBeenCalledWith(
            2,
            INCREMENTED_DESTINATION_COUNT,
          );
        });

        // The destination's rail badge learns about the note even though this
        // Screen leaves for it; the source keeps its count, untouched.
        expect(setCollectionNoteCount).toHaveBeenCalledWith(
          2,
          INCREMENTED_DESTINATION_COUNT,
        );
        expect(setCollectionNoteCount).toHaveBeenCalledTimes(1);
      });
    });

    test("a move to another collection moves both rail counts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        renderEditor();

        await chooseOther(user);
        await user.click(
          await screen.findByRole("button", { name: "Save & close" }),
        );

        await waitFor(() => {
          expect(route()).toContain("/catalog/collections/2/view");
        });

        expect(setCollectionNoteCount).toHaveBeenCalledWith(1, 2);
        expect(setCollectionNoteCount).toHaveBeenCalledWith(
          2,
          INCREMENTED_DESTINATION_COUNT,
        );
      });
    });

    test("creating in the current collection stays silent", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          onSaveSuccess = vi.fn();
        renderEditor({ noteId: undefined, onSaveSuccess });
        await createNoteInCurrent(user);

        await waitFor(() => {
          expect(onSaveSuccess).toHaveBeenCalledTimes(1);
        });

        expect(vi.mocked(createNote).mock.calls[0][1]).toBe(1);
        expect(onSaveSuccess.mock.calls[0]).toHaveLength(1);
        expect(route()).toContain("/catalog/collections/1/view");
      });
    });
  });
}
