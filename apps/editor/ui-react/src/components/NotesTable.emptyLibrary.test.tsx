import { MemoryRouter, useLocation } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NotesTable } from "./NotesTable";
import { CATALOG_ROUTES, NEW_COLLECTION_ID } from "../lib/routes";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

const ROW_HEIGHT = 43,
  HashProbe = function HashProbe() {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  renderEmptyLibrary = function renderEmptyLibrary() {
    return render(
      <MemoryRouter>
        <HashProbe />
        <NotesTable
          collection={null}
          collectionId={null}
          collections={[]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  };

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
        end: (index + 1) * ROW_HEIGHT,
      })),
    getTotalSize: () => count * ROW_HEIGHT,
    measureElement: () => {},
    scrollToIndex: () => {},
    scrollToOffset: () => {},
  }),
}));

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 1000,
    height: 600,
    top: 0,
    left: 0,
    right: 1000,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
});

describe("NotesTable with no collections", () => {
  test("shows the empty-library prompt instead of a plain empty table", async () => {
    expect.hasAssertions();

    renderEmptyLibrary();

    expect(await screen.findByText(/No collections yet/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Import / Export" }),
    ).toHaveAttribute("href", CATALOG_ROUTES.importExport);
    expect(
      screen.getByRole("link", { name: "Create a collection" }),
    ).toHaveAttribute("href", CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID));
  });

  // Nothing stored means nothing to reorder, so the footer drops the hint
  // Instead of pointing at handles that are not on screen.
  test("the footer names no reorder instruction with an empty library", async () => {
    expect.hasAssertions();

    renderEmptyLibrary();

    await screen.findByText(/No collections yet/);

    expect(
      screen.queryByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/ascending to reorder/)).not.toBeInTheDocument();
  });

  test("shows no collection selector and disables Add note", async () => {
    expect.hasAssertions();

    renderEmptyLibrary();

    await screen.findByText(/No collections yet/);

    expect(
      screen.queryByLabelText("Active collection"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
  });

  test("the a shortcut does not open the create form", async () => {
    expect.hasAssertions();

    renderEmptyLibrary();

    await screen.findByText(/No collections yet/);

    fireEvent.keyDown(document.body, { key: "a" });

    expect(screen.getByTestId("hash").textContent).toBe("");
  });
});
