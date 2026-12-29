/* oxlint-disable eslint/sort-imports -- The app showcase-nesting menu support suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../src/lib/dom-guards";
import { expect } from "vitest";
import nestingSupportModule from "./app.showcase-nesting.support";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: () => string;
  readonly setData: () => void;
  readonly setDragImage: () => void;
}

const {
    LEVEL_CHIP_HEIGHT,
    LEVEL_CHIP_WIDTH,
    cellFor,
    drag,
    dragEvent,
    mockRect,
    requireElement,
  } = nestingSupportModule,
  clickActionsMenu = async function clickActionsMenu(
    user: UserEvent,
    rowName: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${rowName}` }),
    );
  },
  openMoveIntoDialog = async function openMoveIntoDialog(
    user: UserEvent,
    rowName: string,
  ): Promise<HTMLElement> {
    await clickActionsMenu(user, rowName);
    await user.click(screen.getByRole("menuitem", { name: "Move into…" }));
    return screen.getByRole("dialog");
  },
  moveOption = function moveOption(
    dialog: LockedHTMLElement,
    name: string,
  ): HTMLElement {
    return requireElement(
      within(domTypeGuards.requireHTMLElement(dialog))
        .getAllByRole("radio")
        .find(
          (radio: LockedHTMLElement) =>
            radio.closest("label")?.textContent.includes(name) ?? false,
        ),
    );
  },
  dispatchDragEvent = function dispatchDragEvent(
    element: LockedElement,
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): void {
    act(() => {
      element.dispatchEvent(dragEvent(type, properties));
    });
  },
  dragNestedNoteToAncestorRail = function dragNestedNoteToAncestorRail(): {
    dataTransfer: TestDataTransfer;
    rail: HTMLElement;
  } {
    const source = cellFor("1910 · 10"),
      dataTransfer = drag(source, source),
      rail = requireElement(
        document.querySelector<HTMLElement>(".showcase-drag-levels"),
      );

    expect(rail).not.toBeNull();
    expect(within(rail).getByText("Summer")).toBeInTheDocument();

    return { dataTransfer, rail };
  },
  dropOnAncestorLevelChip = function dropOnAncestorLevelChip(
    rail: LockedHTMLElement,
    dataTransfer: TestDataTransfer,
  ): void {
    const chip = requireElement(
      [...rail.querySelectorAll<HTMLElement>(".showcase-drag-level")].find(
        (button: LockedHTMLElement) => button.textContent === "Summer",
      ),
    );

    mockRect(chip, LEVEL_CHIP_WIDTH, LEVEL_CHIP_HEIGHT);
    dispatchDragEvent(chip, "dragover", {
      clientX: 60,
      clientY: 12,
      dataTransfer,
    });
    dispatchDragEvent(chip, "drop", { clientX: 60, clientY: 12, dataTransfer });
  },
  showcaseNestingMenuSupport = {
    dragNestedNoteToAncestorRail,
    dropOnAncestorLevelChip,
    moveOption,
    openMoveIntoDialog,
  };

export default showcaseNestingMenuSupport;
