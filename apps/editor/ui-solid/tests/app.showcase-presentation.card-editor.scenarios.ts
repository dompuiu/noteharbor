import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { currentHash, openWithNote, renderAt, setupTest } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcases } = apiModule,
  expectNoteEditorOpen = async function expectNoteEditorOpen(
    noteId: string,
  ): Promise<void> {
    await expect(
      screen.findByText("Note editor screen"),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText("Note editor screen")).toHaveAttribute(
      "data-note-id",
      noteId,
    );
    expect(screen.getByText("Note editor screen")).toHaveAttribute(
      "data-collection-id",
      "1",
    );
  },
  closeNoteEditor = async function closeNoteEditor(): Promise<void> {
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => {
      expect(currentHash()).toBe("");
    });
  },
  expectEditorClosedAndCardFocused =
    async function expectEditorClosedAndCardFocused(): Promise<void> {
      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "1917 · 1 leu" }),
        ).toHaveFocus();
      });
    },
  cardReportsLabelAndPressed =
    async function cardReportsLabelAndPressed(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        expect(card.tagName).toBe("BUTTON");
        expect(card).toHaveAttribute("aria-label", "1917 · 1 leu");
        expect(card).toHaveAttribute("aria-pressed", "false");
      });
    },
  itemMenuEditsNote = async function itemMenuEditsNote(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await openWithNote();

      await userEvent.click(
        screen.getByRole("button", { name: "Actions for 1 leu 1917" }),
      );
      const menu = screen.getByRole("menu", {
        name: "Actions for 1 leu 1917",
      });
      await userEvent.click(
        within(menu).getByRole("menuitem", { name: "Edit note…" }),
      );
      await expectNoteEditorOpen("100");

      expect(currentHash()).toBe("#edit/100");
    });
  },
  reloadLandsInEditor = async function reloadLandsInEditor(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", "100");
      expect(currentHash()).toBe("#edit/100");

      await closeNoteEditor();
      await expectEditorClosedAndCardFocused();
    });
  },
  savingClearsEditHash = async function savingClearsEditHash(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
      await screen.findByText("Note editor screen");

      await userEvent.click(
        screen.getByRole("button", { name: "Save and return" }),
      );

      await waitFor(() => {
        expect(currentHash()).toBe("");
      });

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    });
  },
  savingRefreshesShowcaseRow =
    async function savingRefreshesShowcaseRow(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
        await screen.findByText("Note editor screen");

        const loadsBefore = vi.mocked(getShowcases).mock.calls.length;

        await userEvent.click(
          screen.getByRole("button", { name: "Save and return" }),
        );

        await waitFor(() => {
          expect(vi.mocked(getShowcases).mock.calls.length).toBeGreaterThan(
            loadsBefore,
          );
        });
      });
    },
  scenarioCases = [
    {
      scenario: cardReportsLabelAndPressed,
      title: "a card is focusable and reports its label and pressed state",
    },
    {
      scenario: itemMenuEditsNote,
      title: "the item menu edits the note",
    },
    {
      scenario: reloadLandsInEditor,
      title: "a reload lands back in the note editor, and closing clears it",
    },
    {
      scenario: savingClearsEditHash,
      title: "saving and returning clears the #edit hash",
    },
    {
      scenario: savingRefreshesShowcaseRow,
      title: "saving the note refreshes the showcase row behind the rail count",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
