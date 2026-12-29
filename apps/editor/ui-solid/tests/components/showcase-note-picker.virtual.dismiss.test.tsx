import { describe, expect, test, vi } from "vitest";
import { screen, within } from "../support/solid-testing-library";
import apiModule from "../../src/lib/api";
import pickerSupportModule from "./showcase-note-picker.virtual.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualWindowData } =
    await import("./showcase-note-picker.virtual-window");

  return { default: virtualWindowData.virtualizer };
});

const { getAllNotes } = apiModule,
  { note, renderAndOpenPicker, renderPicker, requireHtmlElement, setupTest } =
    pickerSupportModule,
  escapeScenario = async function escapeScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
    const onClose = vi.fn<() => void>();
    {
      const user = userEvent.setup();

      renderPicker({ onClose });

      await screen.findByRole("dialog", { name: "Add notes" });
      await user.keyboard("{Escape}");
    }

    expect(onClose).toHaveBeenCalledTimes(1);
  },
  backdropScenario = async function backdropScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });

    const onClose = vi.fn<() => void>(),
      user = userEvent.setup(),
      dialog = await renderAndOpenPicker({ onClose });

    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Select all visible notes",
      }),
    );

    expect(onClose).not.toHaveBeenCalled();

    await user.click(requireHtmlElement(dialog.parentElement));

    expect(onClose).toHaveBeenCalledTimes(1);
  };

describe("showcase note picker thumbnails and virtualization", () => {
  test("escape dismisses the picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, escapeScenario);
  });

  test("clicking the backdrop dismisses the picker but clicking inside does not", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, backdropScenario);
  });
});
