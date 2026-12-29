import { describe, expect, test, vi } from "vitest";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import pickerSupport from "./showcase-note-picker.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";
import { within } from "../support/solid-testing-library";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { notes, openPicker, openReplaceDialog, setupTest } = pickerSupport,
  { makeShowcaseNode } = fixturesModule,
  checkReplaceShell = function checkReplaceShell(
    dialog: LockedHTMLElement,
  ): void {
    expect(dialog).toHaveClass(
      "showcase-manager",
      "showcase-add-dialog",
      "showcase-picker-dialog",
    );
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("heading", {
        name: "Replace “Pick M5” with a note",
      }),
    ).toBeInTheDocument();
    expect(dialog.querySelector(".showcase-picker-body")).not.toBeNull();
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).queryByRole("checkbox", {
        name: "Select all visible notes",
      }),
    ).not.toBeInTheDocument();
  },
  openCatalogReplaceDialog =
    async function openCatalogReplaceDialog(): Promise<HTMLElement> {
      const { dialog } = await openPicker(
        {
          node: makeShowcaseNode({
            id: 10,
            name: "Pick M5",
            node_type: "catalog_entry",
          }),
          singleSelect: true,
        },
        "Replace note",
      );
      return dialog;
    },
  replaceShellScenario = async function replaceShellScenario(): Promise<void> {
    const onClose = vi.fn<() => void>(),
      user = userEvent.setup(),
      dialog = await openReplaceDialog(onClose);

    checkReplaceShell(dialog);

    await user.click(
      within(dialog).getByRole("button", { name: "Close note picker" }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  },
  alignedRowsScenario = async function alignedRowsScenario(): Promise<void> {
    const dialog = await openCatalogReplaceDialog(),
      rows = dialog.querySelectorAll(".showcase-note-row");

    expect(rows).toHaveLength(notes.length);

    for (const row of rows) {
      expect(row).toHaveClass("showcase-note-row--catalog");
      expect(row.querySelector(".showcase-note-row-catalog")).not.toBeNull();
      expect(row.querySelector(".showcase-note-row-collection")).not.toBeNull();
      expect(row.querySelector(".showcase-note-row-status")).not.toBeNull();
    }
  };

describe("showcase note picker shell", () => {
  test("the replace finder wears the Add dialog's shell and closes with X", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, replaceShellScenario);
  });

  test("rows keep their columns aligned in the catalog finder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, alignedRowsScenario);
  });
});
