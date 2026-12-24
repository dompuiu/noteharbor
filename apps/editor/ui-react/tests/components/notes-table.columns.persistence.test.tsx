import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsPersistenceSupport from "./notes-table.columns.persistence-support";
import columnsSupport from "./notes-table.columns.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { assertResetKeepsColumnChoice } = columnsAssertionsSupport,
  {
    assertSavedColumnPayloadShape,
    hideSerialInPickerAndWait,
    verifySortPerCollection,
    waitForCollectionColumnState,
  } = columnsPersistenceSupport,
  {
    hideColumnsFromPicker,
    hideSerialAndClosePicker,
    hideSerialInFirstCollection,
    openPicker,
    openPickerFromButton,
    readSavedTableState,
    renderTable,
    setupTest,
    tableScreen,
  } = columnsSupport,
  expectSerialHiddenAndReloaded =
    function expectSerialHiddenAndReloaded(): void {
      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("SER-1")).not.toBeInTheDocument();
    },
  runSavedChoiceTest = async function runSavedChoiceTest(): Promise<void> {
    const { unmount } = renderTable();

    await screen.findByText("AAAA");

    await hideSerialInPickerAndWait(1);

    assertSavedColumnPayloadShape();

    unmount();
    renderTable();

    await screen.findByText("AAAA");

    expectSerialHiddenAndReloaded();
  },
  expectCollectionTwoSerial = async function expectCollectionTwoSerial(
    rerender: ReturnType<typeof renderTable>["rerender"],
  ): Promise<void> {
    rerender(tableScreen(2));

    await expect(
      screen.findByRole("columnheader", { name: "Serial" }),
    ).resolves.toBeInTheDocument();
  },
  expectCollectionOneRestored = async function expectCollectionOneRestored(
    rerender: ReturnType<typeof renderTable>["rerender"],
  ): Promise<void> {
    rerender(tableScreen());

    await waitFor(() => {
      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole("columnheader", { name: "Date" }),
    ).toBeInTheDocument();
  },
  runCollectionChoiceTest =
    async function runCollectionChoiceTest(): Promise<void> {
      const { rerender, user } = await hideSerialInFirstCollection();

      await expectCollectionTwoSerial(rerender);

      await hideColumnsFromPicker(user, ["Date"]);
      await waitForCollectionColumnState(2, {
        excluded: ["issue_date"],
        included: ["serial"],
      });

      expect(readSavedTableState(1).visibleColumnKeys).not.toContain("serial");

      await expectCollectionOneRestored(rerender);
    },
  runSortPerCollectionTest =
    async function runSortPerCollectionTest(): Promise<void> {
      const { rerender } = renderTable();

      await screen.findByText("AAAA");
      {
        const user = userEvent.setup();

        await verifySortPerCollection(rerender, user);
      }
    },
  openPickerThenDismissByClick =
    async function openPickerThenDismissByClick(): Promise<void> {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      expect(
        screen.getByRole("dialog", { name: "Visible columns" }),
      ).toBeInTheDocument();

      await user.click(document.body);

      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();

      await openPicker();
    },
  runPickerCloseTest = async function runPickerCloseTest(): Promise<void> {
    await openPickerThenDismissByClick();

    dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Visible columns" }),
      ).not.toBeInTheDocument();
    });
  },
  runPickerEscapeTest = async function runPickerEscapeTest(): Promise<void> {
    renderTable();

    await screen.findByText("AAAA");
    const user = userEvent.setup(),
      { button, dialog } = await openPickerFromButton(user);

    expect(within(dialog).getAllByRole("checkbox")[0]).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Visible columns" }),
    ).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  },
  hideSerialFromFreshPicker =
    async function hideSerialFromFreshPicker(): Promise<
      ReturnType<typeof userEvent.setup>
    > {
      renderTable();

      await screen.findByText("AAAA");
      const { user } = await openPicker();

      await hideSerialAndClosePicker(user);
      return user;
    },
  runResetKeepsColumnsTest =
    async function runResetKeepsColumnsTest(): Promise<void> {
      const user = await hideSerialFromFreshPicker();

      // Columns are structure, so hiding one is not a view reset on its own.
      expect(
        screen.queryByRole("button", { name: "Reset view" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Company" }));
      await user.click(
        await screen.findByRole("button", { name: "Reset view" }),
      );

      assertResetKeepsColumnChoice();
    },
  registerPersistenceTestsOne = function registerPersistenceTestsOne(): void {
    test("the choice is saved per collection and survives a reload", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSavedChoiceTest);
    });

    test("each collection keeps its own column choice", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCollectionChoiceTest);
    });
  },
  registerPersistenceTestsTwo = function registerPersistenceTestsTwo(): void {
    test("sort is saved per collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runSortPerCollectionTest);
    });

    test("clicking outside or scrolling closes the picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPickerCloseTest);
    });
  },
  registerPersistenceTestsThree =
    function registerPersistenceTestsThree(): void {
      test("escape closes the picker and returns focus to Columns", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runPickerEscapeTest);
      });

      test("reset view leaves the column choice alone", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runResetKeepsColumnsTest);
      });
    };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table columns persistence", () => {
  registerPersistenceTestsOne();
  registerPersistenceTestsTwo();
  registerPersistenceTestsThree();
});
