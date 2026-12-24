import { expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../../src/lib/dom-guards";

const {
    MEDIUM_ACTIONS_WIDTH,
    MEDIUM_RAIL_WIDTH,
    NARROW_ACTIONS_WIDTH,
    NARROW_RAIL_WIDTH,
    THIRD_NOTE_ID,
    WIDE_ACTIONS_WIDTH,
    WIDE_RAIL_WIDTH,
    WRAPPING_UNIT_COUNT,
  } = vi.hoisted(() => {
    const returnValue = {
      MEDIUM_ACTIONS_WIDTH: 380,
      MEDIUM_RAIL_WIDTH: 900,
      NARROW_ACTIONS_WIDTH: 260,
      NARROW_RAIL_WIDTH: 640,
      THIRD_NOTE_ID: 3,
      WIDE_ACTIONS_WIDTH: 200,
      WIDE_RAIL_WIDTH: 1200,
      WRAPPING_UNIT_COUNT: 3,
    };
    return returnValue;
  }),
  requireElement = function requireElement<T>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  filterInput = function filterInput(label: string): HTMLElement {
    return screen.getByLabelText(`Filter ${label}`);
  },
  // Replace clears the rail, so any commit that must keep the earlier chips
  // Latches Add first.
  latchAdd = async function latchAdd(user: UserEvent): Promise<void> {
    await user.keyboard("{Shift>}{Enter}{/Shift}");
  },
  // The mode control's name gains a `Flip:` prefix while the field has a draft,
  // So both states are found by the part that names the target mode.
  filterModeButton = function filterModeButton(target: string): HTMLElement {
    return screen.getByRole("button", {
      name: new RegExp(`switch commit mode to ${target} \\(currently`, "i"),
    });
  },
  pressKeyAndExpectFocus = async function pressKeyAndExpectFocus(
    user: UserEvent,
    key: string,
    element: LockedHTMLElement | undefined,
  ): Promise<void> {
    await user.keyboard(key);

    expect(element).toHaveFocus();
  },
  expectUnitLabelsAndConnectors = function expectUnitLabelsAndConnectors(
    units: readonly LockedElement[],
  ): void {
    const [first, second] = units;

    expect(first.querySelector(".table-filter-facet-label")).toHaveTextContent(
      "Company",
    );
    expect(first.querySelector(".table-filter-or")).toBeNull();
    expect(first.querySelector(".table-filter-and")).toBeNull();
    expect(second.querySelector(".table-filter-or")).not.toBeNull();
    expect(second.querySelector(".table-filter-chip-value")).toHaveTextContent(
      "PCGS",
    );
  },
  expectThirdUnitLabelAndConnector = function expectThirdUnitLabelAndConnector(
    units: readonly LockedElement[],
  ): void {
    const [third] = units.slice(2);

    expect(third.querySelector(".table-filter-and")).not.toBeNull();
    expect(third.querySelector(".table-filter-facet-label")).toHaveTextContent(
      "Serial",
    );
  },
  openTagSuggestions = async function openTagSuggestions(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.keyboard("{ArrowDown}");
    const list = await screen.findByRole("listbox", {
      name: "Tag suggestions",
    });
    return list;
  },
  openChipEditor = async function openChipEditor(
    user: UserEvent,
    buttonName: string,
    inputLabel: string,
  ): Promise<HTMLInputElement> {
    await user.click(screen.getByRole("button", { name: buttonName }));
    return screen.getByLabelText<HTMLInputElement>(inputLabel);
  },
  expectChipEditorFocus = function expectChipEditorFocus(
    editor: LockedHTMLInputElement,
    value: string,
  ): void {
    expect(editor).toHaveFocus();
    expect(editor.selectionStart).toBe(0);
    expect(editor.selectionEnd).toBe(value.length);
    expect(editor.closest(".table-filter-chip")).not.toBeNull();
  },
  openFindSearch = async function openFindSearch(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.keyboard("{Control>}f{/Control}");
    const input = screen.getByRole("searchbox", {
      name: "Find notes in this view",
    });
    await waitFor(() => {
      expect(input).toHaveFocus();
    });
    return input;
  },
  expectTypingCommitHint = function expectTypingCommitHint(
    hint: LockedHTMLElement,
  ): void {
    const keycaps = hint.querySelectorAll("kbd");

    expect(hint).toHaveTextContent("replace");
    expect(hint).toHaveTextContent("·");
    expect(hint).toHaveTextContent("flip");
    expect(hint).toHaveTextContent("⇧⏎");
    expect(keycaps[0]).toHaveTextContent("⏎");
  },
  expectTypingCommitHintKeycapsAndButton =
    function expectTypingCommitHintKeycapsAndButton(
      hint: LockedHTMLElement,
    ): void {
      const keycaps = hint.querySelectorAll("kbd"),
        button = hint.querySelector("button");

      expect(keycaps[1]).toHaveTextContent("⇧⏎");
      expect(button).toHaveTextContent("flip");
      expect(button).toHaveAccessibleName(
        "Flip: switch commit mode to Add (currently Replace)",
      );
    },
  expectHiddenDenominationFilter =
    function expectHiddenDenominationFilter(): void {
      expect(
        screen.queryByRole("button", {
          name: "Edit Denomination filter 100",
        }),
      ).toBeNull();
    },
  expectDenominationFilterInMorePanel =
    async function expectDenominationFilterInMorePanel(
      user: UserEvent,
      more: LockedHTMLElement,
    ): Promise<void> {
      await user.click(domTypeGuards.requireElement(more));
      const panel = screen.getByRole("dialog", { name: "More filters" });
      await user.click(
        within(panel).getByRole("button", {
          name: "Edit Denomination filter 100",
        }),
      );

      expect(
        within(panel).getByRole("textbox", {
          name: "Edit Denomination filter",
        }),
      ).toBeInTheDocument();
    },
  expectTabOrder = async function expectTabOrder(
    user: UserEvent,
    expectedElements: readonly LockedHTMLElement[],
  ): Promise<void> {
    for (const element of expectedElements) {
      // eslint-disable-next-line eslint/no-await-in-loop -- Tab order is checked one focus step at a time.
      await user.tab();

      expect(element).toHaveFocus();
    }
  },
  expectShiftTabOrder = async function expectShiftTabOrder(
    user: UserEvent,
    expectedElements: readonly LockedHTMLElement[],
  ): Promise<void> {
    for (const element of expectedElements) {
      // eslint-disable-next-line eslint/no-await-in-loop -- Tab order is checked one focus step at a time.
      await user.tab({ shift: true });

      expect(element).toHaveFocus();
    }
  },
  filterHint = function filterHint(): HTMLElement | null {
    return document.querySelector<HTMLElement>(".table-filter-hint");
  },
  addNoteButton = function addNoteButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  columnsButton = function columnsButton(): HTMLElement {
    return screen.getByRole("button", { name: "Columns" });
  },
  supportModule = {
    MEDIUM_ACTIONS_WIDTH,
    MEDIUM_RAIL_WIDTH,
    NARROW_ACTIONS_WIDTH,
    NARROW_RAIL_WIDTH,
    THIRD_NOTE_ID,
    WIDE_ACTIONS_WIDTH,
    WIDE_RAIL_WIDTH,
    WRAPPING_UNIT_COUNT,
    addNoteButton,
    columnsButton,
    expectChipEditorFocus,
    expectDenominationFilterInMorePanel,
    expectHiddenDenominationFilter,
    expectShiftTabOrder,
    expectTabOrder,
    expectThirdUnitLabelAndConnector,
    expectTypingCommitHint,
    expectTypingCommitHintKeycapsAndButton,
    expectUnitLabelsAndConnectors,
    filterHint,
    filterInput,
    filterModeButton,
    latchAdd,
    openChipEditor,
    openFindSearch,
    openTagSuggestions,
    pressKeyAndExpectFocus,
    requireElement,
  };

export default supportModule;
