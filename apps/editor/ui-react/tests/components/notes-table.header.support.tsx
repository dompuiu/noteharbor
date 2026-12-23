import { MemoryRouter, useLocation } from "react-router-dom";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import { render } from "@testing-library/react";
import { vi } from "vitest";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  THIRD_NOTE_ID = 3,
  note = function note(id: number, denomination: string): DomainTypes.Note {
    return makeNote({
      denomination,
      display_order: id,
      id,
    });
  },
  PathnameProbe = function PathnameProbe(): JSX.Element {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderTable = function renderTable(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <PathnameProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
          {...overrides}
        />
      </MemoryRouter>,
    );
  },
  buttonLabelsIn = function buttonLabelsIn(
    container: LockedElement | null | undefined,
    label: string,
  ): readonly string[] {
    if (container === null || container === undefined) {
      throw new Error(`missing ${label}`);
    }
    const buttons = domTypeGuards
        .requireElement(container)
        .querySelectorAll("button"),
      labels: string[] = [];
    for (const button of buttons) {
      labels.push(button.textContent.trim());
    }
    return labels;
  },
  sortButtonLabels = function sortButtonLabels(
    container: LockedElement | null | undefined,
  ): readonly string[] {
    if (container === null || container === undefined) {
      throw new Error("missing table container");
    }
    const labels: string[] = [];
    for (const button of domTypeGuards
      .requireElement(container)
      .querySelectorAll(":scope thead tr:first-child .sort-button")) {
      labels[labels.length] = button.textContent.trim();
    }
    return labels;
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, "AAAA"), note(2, "BBBB"), note(THIRD_NOTE_ID, "CCCC")],
    });
  },
  headerSupport = {
    buttonLabelsIn,
    makeCollection,
    renderTable,
    setupTest,
    sortButtonLabels,
  };

export default headerSupport;
