/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Focused picker coverage tests drive the edit-mode switch and notice through the real picker. */
import { describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";
import { fireEvent, screen, within } from "./support/solid-testing-library";
import pickerSupport from "./components/showcase-note-picker.append.support";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { getAllNotes } = apiModule,
  { collections, note, renderEmbedded } = pickerSupport;

describe("showcase coverage picker: edit mode", () => {
  test("shows the notice and switches from notes to catalog entries", async () => {
    expect.hasAssertions();

    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [note(1, { owned: true })],
    });
    const onModeChange = vi.fn<(mode: string) => void>();
    renderEmbedded({
      mode: "notes",
      notice: "Skipped notes already attached.",
      onModeChange,
    });

    const region = await screen.findByRole("region", { name: "Add notes" });

    expect(
      within(region).getByRole("button", { name: "Notes" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(region).getByText("Skipped notes already attached."),
    ).toBeInTheDocument();

    fireEvent.click(
      within(region).getByRole("button", { name: "Catalog entries" }),
    );

    expect(onModeChange).toHaveBeenCalledWith("catalog");
    expect(collections).toHaveLength(1);
  });
});
