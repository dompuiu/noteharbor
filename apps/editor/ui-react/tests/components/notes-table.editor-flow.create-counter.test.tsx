import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import notesTableEditorFlowActionsSupport from "./notes-table.editor-flow.actions.support";
import notesTableEditorFlowSupport from "./notes-table.editor-flow.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    ADD_MODE_COUNTER_TITLE,
    currentHash,
    notesState,
    openEditorOn,
    railAddButton,
    renderTable,
    setupTest,
  } = notesTableEditorFlowSupport,
  { editPositionField, openRailAddForm } = notesTableEditorFlowActionsSupport;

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
