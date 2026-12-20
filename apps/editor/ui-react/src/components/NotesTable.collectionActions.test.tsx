import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NotesTable } from "./NotesTable";
import type { NotesTableProps } from "./NotesTable";
import { makeCollection, makeNote } from "../test/fixtures";

vi.mock("../lib/api", () => ({
  deleteNote: vi.fn(),
  getNotes: vi.fn(),
  reorderNotes: vi.fn(),
}));

const ROW_HEIGHT = 43,
  note = function note(
    id: number,
    denomination: string,
  ): ReturnType<typeof makeNote> {
    return makeNote({ id, display_order: id, denomination });
  },
  PathnameProbe = function PathnameProbe() {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderTable = function renderTable(overrides: Partial<NotesTableProps> = {}) {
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

import { getNotes } from "../lib/api";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  Object.defineProperty(window.HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
    writable: true,
  });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    toJSON: () => ({}),
  });
  vi.mocked(getNotes).mockResolvedValue({
    notes: [note(1, "AAAA"), note(2, "BBBB")],
  });
});

describe("collection actions in the table header", () => {
  test("the collection title renames in place", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi.fn().mockResolvedValue(undefined);
    renderTable({ onRenameCollection });

    {
      const title = await screen.findByRole("button", {
        name: "Rename collection: Test",
      });
      await user.click(title);
    }

    {
      const field = screen.getByRole("textbox", { name: "Collection name" });

      expect(field).toHaveValue("Test");
      expect(document.activeElement).toBe(field);

      await user.clear(field);
      await user.type(field, "  Renamed  ");
    }
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(onRenameCollection).toHaveBeenCalledWith("Renamed"),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument(),
    );

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Rename collection: Test" }),
    );
  });

  test("the inline rename commits from the Save button beside the name field", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi.fn().mockResolvedValue(undefined);
    renderTable({ onRenameCollection });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );

    {
      const field = screen.getByRole("textbox", { name: "Collection name" });

      // The form owns the only commit pair, right after the field.
      expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
      expect(
        [...(field.closest("form")?.querySelectorAll("button") ?? [])].map(
          (button) => button.textContent.trim(),
        ),
      ).toEqual(["Save", "Cancel"]);

      await user.clear(field);
      await user.type(field, "  Renamed  ");
    }
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(onRenameCollection).toHaveBeenCalledWith("Renamed"),
    );

    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).not.toBeInTheDocument();
  });

  test("the inline rename's Cancel discards the draft without saving", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi.fn();
    renderTable({ onRenameCollection });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Collection name" }),
      "Changed",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onRenameCollection).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).not.toBeInTheDocument();

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Rename collection: Test" }),
      ).toHaveFocus(),
    );
  });

  test("Escape cancels an inline rename without saving", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi.fn();
    renderTable({ onRenameCollection });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Collection name" }),
      "Changed{Escape}",
    );

    expect(onRenameCollection).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Collection name" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Rename collection: Test" }),
    ).toHaveFocus();
  });

  test("an empty collection name is refused", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi.fn();
    renderTable({ onRenameCollection });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
    {
      const field = screen.getByRole("textbox", { name: "Collection name" });
      await user.clear(field);
      await user.keyboard("{Enter}");

      expect(screen.getByRole("alert")).toHaveTextContent(
        "A collection name is required.",
      );
      expect(onRenameCollection).not.toHaveBeenCalled();
      expect(field).toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(
        "A collection name is required.",
      );
    }
  });

  test("Escape cannot abandon a rename that is already saving", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    let finishRename: (() => void) | undefined;
    {
      const onRenameCollection = vi.fn(
        (_name: string) =>
          new Promise<void>((resolve) => {
            finishRename = resolve;
          }),
      );
      renderTable({ onRenameCollection });

      await user.click(
        await screen.findByRole("button", { name: "Rename collection: Test" }),
      );
      {
        const field = screen.getByRole("textbox", { name: "Collection name" });
        await user.clear(field);
        await user.type(field, "Renamed{Enter}");
      }

      await waitFor(() =>
        expect(onRenameCollection).toHaveBeenCalledWith("Renamed"),
      );
    }
    await user.keyboard("{Escape}");

    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();

    if (!finishRename) {
      throw new Error("rename never started");
    }
    finishRename();
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument(),
    );
  });

  test("a rejected rename keeps the field and shows the server's message", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onRenameCollection = vi
        .fn()
        .mockRejectedValue(
          new Error("A collection with that name already exists."),
        );
    renderTable({ onRenameCollection });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
    {
      const field = screen.getByRole("textbox", { name: "Collection name" });
      await user.clear(field);
      await user.type(field, "Taken");
      await user.keyboard("{Enter}");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "A collection with that name already exists.",
      );
      expect(field).toBeInTheDocument();
    }
  });

  test("the collection menu offers rename and delete", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable({
      onRenameCollection: vi.fn(),
      onDeleteCollection: vi.fn(),
    });

    await user.click(
      await screen.findByRole("button", { name: "Collection actions" }),
    );

    expect(
      screen.getByRole("menuitem", { name: "Rename" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Rename" }));

    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();
  });

  test("delete asks first, then runs the action", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onDeleteCollection = vi.fn().mockResolvedValue(undefined);
    renderTable({
      onRenameCollection: vi.fn(),
      onDeleteCollection,
    });

    await user.click(
      await screen.findByRole("button", { name: "Collection actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      'Delete "Test"?',
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(onDeleteCollection).toHaveBeenCalledTimes(1));
  });

  test("cancelling the delete dialog leaves the collection alone", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onDeleteCollection = vi.fn();
    renderTable({
      onRenameCollection: vi.fn(),
      onDeleteCollection,
    });

    await user.click(
      await screen.findByRole("button", { name: "Collection actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Delete collection…" }),
    );
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(onDeleteCollection).not.toHaveBeenCalled();
  });

  test("pressing e starts an inline rename instead of opening a route", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderTable({ onRenameCollection: vi.fn() });

    await screen.findByRole("button", { name: "Add note" });
    await user.keyboard("e");

    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/collections/1/view",
    );
  });

  test("switching collections closes an open rename", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { rerender } = renderTable({ onRenameCollection: vi.fn() });

    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );

    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();

    rerender(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <PathnameProbe />
        <NotesTable
          collection={makeCollection({ id: 2, name: "Other" })}
          collectionId={2}
          collections={[
            makeCollection({ id: 1, name: "Test" }),
            makeCollection({ id: 2, name: "Other" }),
          ]}
          collectionsError=""
          loadingCollections={false}
          onRenameCollection={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument(),
    );
  });
});
