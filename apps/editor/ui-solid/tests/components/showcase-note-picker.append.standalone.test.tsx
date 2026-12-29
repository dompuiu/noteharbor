/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker append standalone test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
} from "../support/solid-testing-library";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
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
  { makeShowcaseNode } = fixturesModule,
  { collections, note, requireElement, setupTest } = showcasePickerSupport,
  renderStandalone = function renderStandalone(
    onClose: () => void = vi.fn<() => void>(),
  ): void {
    render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          node={makeShowcaseNode({
            id: 10,
            name: "Pick 22a",
            node_type: "catalog_entry",
          })}
          onAdd={vi.fn()}
          onClose={onClose}
        />
      </MemoryRouter>
    ));
  },
  clickDialogHeading = async function clickDialogHeading(): Promise<void> {
    const dialog = await screen.findByRole("dialog", { name: "Add notes" });

    fireEvent.click(within(dialog).getByRole("heading", { name: /Add notes/ }));
  },
  closeScrimScenario = async function closeScrimScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
    const onClose = vi.fn<() => void>();
    renderStandalone(onClose);

    await clickDialogHeading();

    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(
      requireElement(document.querySelector(".showcase-manager-backdrop")),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  },
  ownedSortScenario = async function ownedSortScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [note(1, { owned: false }), note(2, { owned: true })],
    });

    renderStandalone();

    const dialog = await screen.findByRole("dialog", { name: "Add notes" }),
      boxes = within(dialog)
        .getAllByRole("checkbox")
        .filter((box: LockedHTMLElement) => box.closest(".showcase-note-row"));

    expect(
      boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
    ).toStrictEqual(["Note 2 · 1917 22 Kingdom", "Note 1 · 1917 22 Kingdom"]);
    expect(within(dialog).getAllByText("Owned")).toHaveLength(1);
    expect(within(dialog).getAllByText("Seen")).toHaveLength(1);
  };

describe("showcase note picker standalone finder", () => {
  test("the standalone finder closes from the scrim but not from its panel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, closeScrimScenario);
  });

  test("the unseen entry's standalone finder also chips and sorts owned first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, ownedSortScenario);
  });
});
