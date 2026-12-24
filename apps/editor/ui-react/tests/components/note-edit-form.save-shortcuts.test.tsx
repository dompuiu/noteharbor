import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { SaveSuccessHandler } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import noteEditFormKeyboardSupport from "./note-edit-form.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { updateNote } = apiModule,
  { renderLoadedForm, setupTest } = noteEditFormKeyboardSupport;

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
  (): { default: { useCollections: () => { collections: never[] } } } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: never[] } => ({ collections: [] }),
      },
    };
    return returnValue;
  },
);

const AUTOCOMPLETE_LABELS = [
    "Denomination",
    "Date",
    "Catalog #",
    "Grading Company",
    "Grade",
    "Watermark",
    "Serial",
    "URL",
    "Notes",
  ],
  runCtrlSSave = async function runCtrlSSave(): Promise<void> {
    const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
      input = await renderLoadedForm({ onSaveSuccess }),
      user = userEvent.setup();

    await user.type(input, "!");
    await user.keyboard("{Control>}s{/Control}");

    await waitFor(() => {
      expect(onSaveSuccess).toHaveBeenCalledTimes(1);
    });

    expect(updateNote).toHaveBeenCalled();
    expect(onSaveSuccess.mock.calls[0][0].intent).toBe("stay");
  },
  runCtrlShiftSSave = async function runCtrlShiftSSave(): Promise<void> {
    const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
      input = await renderLoadedForm({ onSaveSuccess }),
      user = userEvent.setup();

    await user.type(input, "!");
    await user.keyboard("{Control>}{Shift>}s{/Shift}{/Control}");

    await waitFor(() => {
      expect(onSaveSuccess).toHaveBeenCalledTimes(1);
    });

    expect(onSaveSuccess.mock.calls[0][0].intent).toBe("return");
  },
  runCommandSSave = async function runCommandSSave(): Promise<void> {
    const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
      input = await renderLoadedForm({ onSaveSuccess }),
      user = userEvent.setup();

    await user.type(input, "!");
    await user.keyboard("{Meta>}s{/Meta}");

    await waitFor(() => {
      expect(onSaveSuccess).toHaveBeenCalledTimes(1);
    });

    expect(onSaveSuccess.mock.calls[0][0].intent).toBe("stay");
  },
  verifyFieldAutocomplete =
    async function verifyFieldAutocomplete(): Promise<void> {
      await Promise.all(
        AUTOCOMPLETE_LABELS.map(async (label) => {
          const field = screen.findByLabelText(label);
          return expect(field).resolves.toHaveAttribute("autocomplete", "off");
        }),
      );
    },
  runAutocompleteOff = async function runAutocompleteOff(): Promise<void> {
    await renderLoadedForm();
    await verifyFieldAutocomplete();

    expect(document.querySelector("#edit-note-form")).toHaveAttribute(
      "autocomplete",
      "off",
    );
  };

describe("note editor save shortcut ctrl s", () => {
  test("ctrl+S saves and keeps editing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCtrlSSave);
  });
});

describe("note editor save shortcut ctrl shift s", () => {
  test("ctrl+shift+S saves and closes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCtrlShiftSSave);
  });
});

describe("note editor save shortcut cmd s", () => {
  test("cmd+S saves and keeps editing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCommandSSave);
  });
});

describe("note editor save shortcut autocomplete", () => {
  test("note fields disable browser autocomplete", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runAutocompleteOff);
  });
});
