import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import routesModule from "../../src/lib/routes";
import runWithSetupModule from "../support/run-with-setup";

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

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { CATALOG_ROUTES, NEW_COLLECTION_ID } = routesModule,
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
  },
  ROW_HEIGHT = 43,
  HashProbe = function HashProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  renderEmptyLibrary = function renderEmptyLibrary(): ReturnType<
    typeof render
  > {
    return render(
      <MemoryRouter>
        <HashProbe />
        <NotesTable
          collection={undefined}
          collectionId={undefined}
          collections={[]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: () => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: () => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (): void => {},
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("notes table with no collections", () => {
  test("shows the empty-library prompt instead of a plain empty table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEmptyLibrary();

      await expect(
        screen.findByText(/No collections yet/),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Import / Export" }),
      ).toHaveAttribute("href", CATALOG_ROUTES.importExport);
      expect(
        screen.getByRole("link", { name: "Create a collection" }),
      ).toHaveAttribute(
        "href",
        CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      );
    });
  });

  // Nothing stored means nothing to reorder, so the footer drops the hint
  // Instead of pointing at handles that are not on screen.
  test("the footer names no reorder instruction with an empty library", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEmptyLibrary();

      await screen.findByText(/No collections yet/);

      expect(
        screen.queryByText(/Drag the handle or press Alt\+Up\/Down to reorder/),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/ascending to reorder/),
      ).not.toBeInTheDocument();
    });
  });

  test("shows no collection selector and disables Add note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEmptyLibrary();

      await screen.findByText(/No collections yet/);

      expect(
        screen.queryByLabelText("Active collection"),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
    });
  });

  test("the A shortcut does not open the create form", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderEmptyLibrary();

      await screen.findByText(/No collections yet/);

      fireEvent.keyDown(document.body, { key: "a" });

      expect(screen.getByTestId("hash").textContent).toBe("");
    });
  });
});
