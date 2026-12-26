import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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

const { getNote, getNotes, getTags } = apiModule,
  { makeNote } = fixturesModule,
  NOTE = makeNote({
    catalog_number: "Fr. 1",
    denomination: "TWOTEST",
    id: 2,
    notes: "first note",
    serial: "SER-1",
    tags: [{ id: 1, name: "rare" }],
  }),
  setClipboard = function setClipboard(
    value: Readonly<Partial<Clipboard>> | undefined,
  ): void {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value,
    });
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      setClipboard(undefined);
    });
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: NOTE });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  renderLoadedForm = async function renderLoadedForm(): Promise<void> {
    render(
      <MemoryRouter>
        <NoteEditForm noteId={2} selectedCollectionId={1} />
      </MemoryRouter>,
    );

    await screen.findByLabelText("Denomination");
  },
  expectPastedDraft = async function expectPastedDraft(): Promise<void> {
    await waitFor(() => {
      expect(screen.getByLabelText("Denomination")).toHaveValue("20 lei");
    });

    expect(screen.getByLabelText("Catalog #")).toHaveValue("Fr. 2");
    expect(screen.getByLabelText("Serial")).toHaveValue("SER-2");
    expect(screen.getByLabelText("Notes")).toHaveValue("pasted note");
    expect(screen.getByText("silver")).toBeInTheDocument();
  },
  expectPastedDraftTags = function expectPastedDraftTags(): void {
    expect(screen.getByText("proof")).toBeInTheDocument();
    expect(screen.queryByText("rare")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
  COPIED_ROW = [
    "20 lei",
    "",
    "Fr. 1",
    "",
    "",
    "",
    "SER-1",
    "",
    "rare",
    "first note",
  ].join("\t"),
  PASTED_ROW = [
    "20 lei",
    "1917",
    "Fr. 2",
    "PMG",
    "66 EPQ",
    "W",
    "SER-2",
    "https://example.test/note",
    "silver, proof",
    "pasted note",
  ].join("\t"),
  runCopyDraft = async function runCopyDraft(): Promise<void> {
    const user = userEvent.setup(),
      writeText = vi.fn<() => Promise<void>>().mockResolvedValue();
    setClipboard({ writeText });
    await renderLoadedForm();
    {
      const denomination = screen.getByLabelText("Denomination");
      await user.clear(denomination);
      await user.type(denomination, "20 lei");
    }

    await user.click(screen.getByRole("button", { name: "Copy note details" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(COPIED_ROW);
    });
  },
  runCopyFailure = async function runCopyFailure(): Promise<void> {
    const user = userEvent.setup();
    setClipboard({
      writeText: vi.fn().mockRejectedValue(new Error("denied")),
    });
    await renderLoadedForm();

    await user.click(screen.getByRole("button", { name: "Copy note details" }));

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Could not copy note details to clipboard.",
    );
  },
  runPasteDraft = async function runPasteDraft(): Promise<void> {
    const user = userEvent.setup();
    setClipboard({ readText: vi.fn().mockResolvedValue(PASTED_ROW) });
    await renderLoadedForm();

    await user.click(
      screen.getByRole("button", { name: "Paste note details" }),
    );

    await expectPastedDraft();
    expectPastedDraftTags();
  },
  runPasteWrongFormat = async function runPasteWrongFormat(): Promise<void> {
    const user = userEvent.setup();
    setClipboard({ readText: vi.fn().mockResolvedValue("not a note row") });
    await renderLoadedForm();

    await user.click(
      screen.getByRole("button", { name: "Paste note details" }),
    );

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Clipboard does not contain note details in the expected format.",
    );
  },
  runPasteUnreadable = async function runPasteUnreadable(): Promise<void> {
    const user = userEvent.setup();
    setClipboard({
      readText: vi.fn().mockRejectedValue(new Error("denied")),
    });
    await renderLoadedForm();

    await user.click(
      screen.getByRole("button", { name: "Paste note details" }),
    );

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "Could not read note details from clipboard.",
    );
  };

describe("note editor clipboard copy", () => {
  test("copies the current draft fields as a tab-separated row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCopyDraft);
  });
});

describe("note editor clipboard copy failure", () => {
  test("reports a clipboard write failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCopyFailure);
  });
});

describe("note editor clipboard paste", () => {
  test("pastes details and tags into the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPasteDraft);
  });
});

describe("note editor clipboard paste invalid", () => {
  test("reports clipboard text in the wrong format", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPasteWrongFormat);
  });
});

describe("note editor clipboard paste failure", () => {
  test("reports an unreadable clipboard", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPasteUnreadable);
  });
});
