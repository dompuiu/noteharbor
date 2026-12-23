import type { UserEvent } from "@testing-library/user-event";
import columnsAssertionsSupport from "./notes-table.columns.assertions.support";
import columnsSupport from "./notes-table.columns.support";
import { expect } from "vitest";
import { waitFor } from "@testing-library/react";

const { assertSortHeader, toggleDenominationSort, waitForSavedSort } =
    columnsAssertionsSupport,
  {
    columnCheckbox,
    openPicker,
    readSavedTableState,
    renderTable,
    tableScreen,
  } = columnsSupport,
  assertCollectionColumnState = function assertCollectionColumnState(
    collectionId: number,
    expected: {
      readonly excluded?: readonly string[];
      readonly included?: readonly string[];
    },
  ): void {
    const savedState = readSavedTableState(collectionId),
      excluded = expected.excluded ?? [],
      included = expected.included ?? [];

    for (const key of excluded) {
      expect(savedState.visibleColumnKeys).not.toContain(key);
    }
    for (const key of included) {
      expect(savedState.visibleColumnKeys).toContain(key);
    }
  },
  waitForCollectionColumnState = async function waitForCollectionColumnState(
    collectionId: number,
    expected: {
      readonly excluded?: readonly string[];
      readonly included?: readonly string[];
    },
  ): Promise<void> {
    await waitFor(() => {
      assertCollectionColumnState(collectionId, expected);
    });
  },
  hideSerialInPickerAndWait = async function hideSerialInPickerAndWait(
    collectionId: number,
  ): Promise<void> {
    const { user } = await openPicker();

    await user.click(columnCheckbox("Serial"));
    await waitForCollectionColumnState(collectionId, {
      excluded: ["serial"],
    });
  },
  assertSavedColumnPayloadShape =
    function assertSavedColumnPayloadShape(): void {
      const savedState = readSavedTableState(1),
        savedKeys = Object.keys(savedState);
      savedKeys.sort(
        (left, right) => Number(left > right) - Number(left < right),
      );

      expect(savedKeys).toStrictEqual([
        "sortDirection",
        "sortKey",
        "visibleColumnKeys",
      ]);
    },
  verifySortPerCollection = async function verifySortPerCollection(
    rerender: ReturnType<typeof renderTable>["rerender"],
    user: UserEvent,
  ): Promise<void> {
    await toggleDenominationSort(user);
    await assertSortHeader("Denomination", "descending");
    await waitForSavedSort(1);
    rerender(tableScreen(2));
    await assertSortHeader(/^#/, "ascending");
    await assertSortHeader("Denomination", "none");
    rerender(tableScreen());
    await assertSortHeader("Denomination", "descending");
  },
  columnsPersistenceSupport = {
    assertCollectionColumnState,
    assertSavedColumnPayloadShape,
    hideSerialInPickerAndWait,
    verifySortPerCollection,
    waitForCollectionColumnState,
  };

export default columnsPersistenceSupport;
