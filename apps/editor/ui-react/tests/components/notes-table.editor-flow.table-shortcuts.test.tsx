import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    currentHash,
    expectCreateAfter,
    openEditorOn,
    railAddButton,
    renderTable,
    rowFor,
    setupTest,
  } = notesTableEditorFlowSupport,
  { expectOverlayKeepsKeyboardFocus } = notesTableEditorFlowActionsSupport,
  runNoRowFocusedTest = async function runNoRowFocusedTest(): Promise<void> {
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
  },
  runRowFocusedTest = async function runRowFocusedTest(): Promise<void> {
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
  },
  runRowControlFocusedTest =
    async function runRowControlFocusedTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      screen.getByRole("button", { name: "Actions for BBBB" }).focus();

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("after=2");
      });
      expectCreateAfter();
    },
  runRowCheckboxFocusedTest =
    async function runRowCheckboxFocusedTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      screen.getByRole("checkbox", { name: "Select BBBB" }).focus();

      await user.keyboard("a");

      await waitFor(() => {
        expect(currentHash()).toContain("after=2");
      });
      expectCreateAfter();
    },
  runCheckboxEditorShortcutTest =
    async function runCheckboxEditorShortcutTest(): Promise<void> {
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
    },
  expectMenuShortcut = function expectMenuShortcut(
    name: string,
    shortcut: string,
  ): void {
    expect(screen.getByRole("menuitem", { name })).toHaveAttribute(
      "data-shortcut",
      shortcut,
    );
  },
  runTooltipsTest = async function runTooltipsTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");

    await user.click(screen.getByRole("button", { name: "Actions for AAAA" }));

    expectMenuShortcut("Copy details", "c");
    expectMenuShortcut("Insert note below", "a");
    expectMenuShortcut("Edit", "e");
    expectMenuShortcut("Delete", "d");

    expect(railAddButton()).toHaveAttribute("data-shortcut", "a");
  },
  runOverlayShortcutTest =
    async function runOverlayShortcutTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await openEditorOn(user, "AAAA");
      await expectOverlayKeepsKeyboardFocus(user);
    },
  registerTableShortcutTestsOne =
    function registerTableShortcutTestsOne(): void {
      test("with no row focused it opens the create form", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runNoRowFocusedTest);
      });

      test("with a row focused it inserts after that row", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runRowFocusedTest);
      });
    },
  registerTableShortcutTestsTwo =
    function registerTableShortcutTestsTwo(): void {
      test("with focus inside a row's control it still inserts after that row", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runRowControlFocusedTest);
      });

      test("with a row's checkbox focused it still inserts after that row", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runRowCheckboxFocusedTest);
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

describe("the A shortcut in the Table", () => {
  registerTableShortcutTestsOne();
  registerTableShortcutTestsTwo();
});

describe("table shortcuts from a row checkbox", () => {
  test("e opens the focused note's editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCheckboxEditorShortcutTest);
  });
});

describe("shortcut tooltips", () => {
  test("the row actions menu and Add note expose their shortcuts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTooltipsTest);
  });
});

describe("table shortcuts behind the note editor", () => {
  test("slash and e stay in the overlay instead of reaching the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runOverlayShortcutTest);
  });
});
