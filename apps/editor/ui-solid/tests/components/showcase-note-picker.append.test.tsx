import { describe, expect, test, vi } from "vitest";
import { screen, within } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import noteFieldsModule from "../../src/lib/note-fields";
import runWithSetupModule from "../support/run-with-setup";
import showcasePickerSupport from "./showcase-note-picker.append.support";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { getAllNotes } = apiModule,
  { showcasePickerFields } = noteFieldsModule,
  {
    THIRD_NOTE_ID,
    chooseNotesAndAdd,
    collections,
    note,
    renderEmbedded,
    setupTest,
  } = showcasePickerSupport,
  rowBoxes = async function rowBoxes(
    container: LockedHTMLElement,
  ): Promise<readonly HTMLElement[]> {
    const checkboxes = await within(
      domTypeGuards.requireHTMLElement(container),
    ).findAllByRole("checkbox");
    return checkboxes.filter((box: LockedHTMLElement) =>
      box.closest(".showcase-note-row"),
    );
  },
  checkExcludedRows = async function checkExcludedRows(
    region: LockedHTMLElement,
  ): Promise<void> {
    const boxes = await rowBoxes(region);

    expect(boxes).toHaveLength(2);
    expect(
      boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
    ).toStrictEqual(["Note 1 · 1917 22 Kingdom", "Note 3 · 1917 22 Kingdom"]);
  },
  mockMixedNotes = function mockMixedNotes(): void {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [
        note(1, { owned: false }),
        note(2, { owned: true }),
        note(THIRD_NOTE_ID, { owned: true }),
      ],
    });
  },
  inlineShellScenario = async function inlineShellScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
    renderEmbedded();
    const region = await screen.findByRole("region", { name: "Add notes" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(region.querySelector(".showcase-picker-backdrop")).toBeNull();
    expect(
      within(region).queryByRole("button", { name: "Add & close" }),
    ).not.toBeInTheDocument();
    expect(
      within(region).queryByRole("button", { name: "Done" }),
    ).not.toBeInTheDocument();
  },
  excludeAttachedScenario =
    async function excludeAttachedScenario(): Promise<void> {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(1), note(2), note(THIRD_NOTE_ID)],
      });
      renderEmbedded({ excludeNoteIds: [2] });
      const region = await screen.findByRole("region", { name: "Add notes" });

      await expect(
        within(region).findByText("2 notes"),
      ).resolves.toBeInTheDocument();

      await checkExcludedRows(region);
    },
  chipSortScenario = async function chipSortScenario(): Promise<void> {
    mockMixedNotes();
    renderEmbedded();
    const region = await screen.findByRole("region", { name: "Add notes" }),
      boxes = await rowBoxes(region);

    expect(
      boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
    ).toStrictEqual([
      "Note 2 · 1917 22 Kingdom",
      "Note 3 · 1917 22 Kingdom",
      "Note 1 · 1917 22 Kingdom",
    ]);
    expect(within(region).getAllByText("Owned")).toHaveLength(2);
    expect(within(region).getAllByText("Seen")).toHaveLength(1);
  },
  multiSelectScenario = async function multiSelectScenario(): Promise<void> {
    const notes = [note(1), note(2), note(THIRD_NOTE_ID)],
      onAdd = vi.fn(
        async (
          _ids: readonly number[],
          _notes: readonly DomainTypes.Note[],
        ) => {
          await Promise.resolve();
        },
      );

    vi.mocked(getAllNotes).mockResolvedValue({ notes });

    await chooseNotesAndAdd(onAdd);

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0][0]).toStrictEqual([1, THIRD_NOTE_ID]);
    expect(onAdd.mock.calls[0][1]).toBe(notes);
  },
  exhaustedScenario = async function exhaustedScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
    renderEmbedded({ excludeNoteIds: [1] });
    const region = await screen.findByRole("region", { name: "Add notes" });

    await expect(
      within(region).findByText("Every note is already on this entry."),
    ).resolves.toBeInTheDocument();
  },
  pickerFieldsScenario = async function pickerFieldsScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
    renderEmbedded();

    await screen.findByRole("region", { name: "Add notes" });

    expect(getAllNotes).toHaveBeenCalledWith(collections, showcasePickerFields);
  },
  registerInlineTests = function registerInlineTests(): void {
    test("embeds inline without its own modal shell or closing actions", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, inlineShellScenario);
    });

    test("excludes the entry's attached notes from the list and the count", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, excludeAttachedScenario);
    });

    test("chips each row Owned or Seen and sorts owned notes first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, chipSortScenario);
    });
  },
  registerActionTests = function registerActionTests(): void {
    test("keeps multi-select and appends every picked note in one call", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, multiSelectScenario);
    });

    test("says the list is exhausted when every note is already attached", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exhaustedScenario);
    });

    test("still loads with the picker fields the draft finder uses", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pickerFieldsScenario);
    });
  };

describe("showcase note picker append mode", () => {
  registerInlineTests();
  registerActionTests();
});
