import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowExitSupport from "./notes-table.editor-flow.exit.support";
import notesTableEditorFlowSlideshowSupport from "./notes-table.editor-flow.slideshow.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";

const { currentHash, setupTest } = notesTableEditorFlowSupport,
  {
    expectRealFocus,
    focusRowAndOpenChangedEditor,
    renderTableAndOpenEditorOnRow,
    trackRowFocus,
  } = notesTableEditorFlowActionsSupport,
  { blurFieldAndPressEscape, renderAndOpenSlideshowEditor } =
    notesTableEditorFlowSlideshowSupport,
  { closeEditorWithEscape, respondToDialog } = notesTableEditorFlowExitSupport,
  closeEditorAndCheckFocusReturns =
    async function closeEditorAndCheckFocusReturns(
      user: UserEvent,
      row: LockedHTMLElement,
    ): Promise<void> {
      const focusCalls = trackRowFocus(row);
      await user.click(screen.getByRole("button", { name: "Close" }));

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });
      expectRealFocus(focusCalls);

      expect(row).toHaveFocus();
    },
  closeEditorWithEscapeAndCheckFocusReturns =
    async function closeEditorWithEscapeAndCheckFocusReturns(
      user: UserEvent,
      row: LockedHTMLElement,
    ): Promise<void> {
      const field = await screen.findByLabelText("Denomination"),
        focusCalls = trackRowFocus(row);

      act(() => {
        field.blur();
      });
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });
      expectRealFocus(focusCalls);

      expect(row).toHaveFocus();
    },
  runCloseFocusTest = async function runCloseFocusTest(): Promise<void> {
    const user = userEvent.setup(),
      row = await renderTableAndOpenEditorOnRow(user);
    await closeEditorAndCheckFocusReturns(user, row);
  },
  runEscapeFocusTest = async function runEscapeFocusTest(): Promise<void> {
    const user = userEvent.setup(),
      row = await renderTableAndOpenEditorOnRow(user);
    await closeEditorWithEscapeAndCheckFocusReturns(user, row);
  },
  runSpaceSelectsRowTest =
    async function runSpaceSelectsRowTest(): Promise<void> {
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
    },
  runDiscardChangedFocusTest =
    async function runDiscardChangedFocusTest(): Promise<void> {
      const user = userEvent.setup();
      await focusRowAndOpenChangedEditor(user);

      await user.keyboard("{Escape}");
      await respondToDialog(user, undefined, "Discard");

      await waitFor(() => {
        expect(screen.queryByLabelText("Denomination")).not.toBeInTheDocument();
      });

      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.closest("tr")).not.toBeNull();
    },
  runSlideshowReturnTest =
    async function runSlideshowReturnTest(): Promise<void> {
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
    },
  registerFocusReturnTestsOne = function registerFocusReturnTestsOne(): void {
    test("close only focuses the row once the table is no longer inert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCloseFocusTest);
    });

    test("escape only focuses the row once the table is no longer inert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeFocusTest);
    });

    test("space selects the returned row without an arrow press first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSpaceSelectsRowTest);
    });
  },
  registerFocusReturnTestsTwo = function registerFocusReturnTestsTwo(): void {
    test("discarding a changed Note lands focus on a row, never <body>", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDiscardChangedFocusTest);
    });

    test("an editor opened over the slideshow still returns to the slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSlideshowReturnTest);
    });
  };

vi.mock("../../src/lib/api", async () => {
  const { default: editorFlowMocks } =
    await import("./notes-table.editor-flow.mocks");
  return editorFlowMocks.apiMock;
});

vi.mock("../../src/lib/collections", async () => {
  const { default: editorFlowMocks } =
    await import("./notes-table.editor-flow.mocks");
  return editorFlowMocks.collectionsMock;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.editor-flow.virtualizer");
  return { default: virtualizerModule };
});

// `jsdom` cannot enforce `inert`, so the regression is a timing one: record
// Whether the row was still inside the inert subtree when the app asked for
// Focus. A request made from `closeEditor` itself sees the overlay mounted
// And the table inert; a request deferred until the overlay is gone sees
// `null`.
describe("focus returning to the Table when the Note editor closes", () => {
  registerFocusReturnTestsOne();
  registerFocusReturnTestsTwo();
});
