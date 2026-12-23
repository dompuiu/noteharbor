import { type JSX, type RefObject, createRef } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import Sidebar from "../../src/components/sidebar";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import showcasesModule from "../../src/lib/showcases";
import userEvent from "@testing-library/user-event";

var { getCollections, getNotes, getShowcases } = apiModule,
  { makeCollection, makeNote } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      deleteNote: vi.fn(),
      deleteShowcase: vi.fn(),
      getCollections: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNotes: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const ROW_HEIGHT = 43,
  TestProviders = function TestProviders({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>{children}</ShowcasesProvider>
      </CollectionsProvider>
    );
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
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
    vi.mocked(getNotes).mockResolvedValue({
      notes: [1, 2].map((id) => {
        let denominationValue = "BBBB";
        if (id === 1) {
          denominationValue = "AAAA";
        }
        return makeNote({
          catalog_number: "",
          denomination: denominationValue,
          display_order: id,
          grade: "",
          grading_company: "",
          id,
          images: [],
          issue_date: "",
          serial: "",
          tags: [],
          url: undefined,
        });
      }),
    });
  },
  TableRegion = function TableRegion({
    pageFocusRef,
  }: {
    readonly pageFocusRef: { readonly current: LockedHTMLSpanElement | null };
  }): JSX.Element {
    return (
      <main>
        <span
          ref={(element: LockedHTMLSpanElement | null): void => {
            Reflect.set(pageFocusRef, "current", element);
          }}
          tabIndex={-1}
        />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Default" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Default" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </main>
    );
  },
  renderApp = async function renderApp(): Promise<
    ReturnType<typeof render> & {
      readonly pageFocusRef: RefObject<HTMLSpanElement | null>;
    }
  > {
    const pageFocusReference = createRef<HTMLSpanElement>(),
      view = render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <TestProviders>
            <Sidebar pageFocusRef={pageFocusReference} />
            <TableRegion pageFocusRef={pageFocusReference} />
          </TestProviders>
        </MemoryRouter>,
      );

    await screen.findByRole("link", { name: "Default" });
    return { ...view, pageFocusRef: pageFocusReference };
  },
  selectRowAndOpenRail = async function selectRowAndOpenRail(
    user: ReturnType<typeof userEvent.setup>,
    row: LockedHTMLElement,
  ): Promise<HTMLElement> {
    const checkbox = screen.getByRole("checkbox", { name: "Select AAAA" });
    row.focus();
    await user.keyboard(" ");

    expect(checkbox).toBeChecked();
    expect(row).toHaveClass("table-row-link--active");

    await user.keyboard("{b}");
    return checkbox;
  },
  expectRailOpenWithSelection = function expectRailOpenWithSelection(
    row: LockedHTMLElement,
    checkbox: LockedHTMLElement,
  ): void {
    expect(
      screen.getByRole("region", { name: "Selection actions" }),
    ).toBeInTheDocument();
    expect(checkbox).toBeChecked();
    expect(document.activeElement).toHaveTextContent("Default");
    // The last-touched row keeps its cursor paint while the rail is open.
    expect(row).toHaveClass("table-row-link--active");
  },
  closeRailWithEscape = async function closeRailWithEscape(
    user: ReturnType<typeof userEvent.setup>,
    row: LockedHTMLElement,
    checkbox: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(row).toHaveFocus();
    });

    expect(row).toHaveClass("table-row-link--active");
    expect(checkbox).toBeChecked();
  },
  expectCursorPaintCleared = async function expectCursorPaintCleared(
    row: LockedHTMLElement,
  ): Promise<void> {
    // Leaving the row for the page content still drops the cursor paint.
    screen.getByRole("searchbox").focus();
    await waitFor(() => {
      expect(row).not.toHaveClass("table-row-link--active");
    });
  },
  selectCheckboxWithMouse = async function selectCheckboxWithMouse(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    const checkbox = await screen.findByRole("checkbox", {
      name: "Select AAAA",
    });
    await user.click(checkbox);

    expect(checkbox).toBeChecked();

    return checkbox;
  },
  openRailWithB = async function openRailWithB(
    user: ReturnType<typeof userEvent.setup>,
    checkbox: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{b}");

    expect(
      screen.getByRole("region", { name: "Selection actions" }),
    ).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  },
  closeRailToCheckbox = async function closeRailToCheckbox(
    user: ReturnType<typeof userEvent.setup>,
    checkbox: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(checkbox).toHaveFocus();
    });

    expect(checkbox).toBeChecked();
  },
  renderAndOpenNoteRowRail =
    async function renderAndOpenNoteRowRail(): Promise<{
      checkbox: HTMLElement;
      row: HTMLElement;
      user: ReturnType<typeof userEvent.setup>;
    }> {
      const user = userEvent.setup();
      await renderApp();
      {
        const rowText = await screen.findByText("AAAA"),
          row = rowText.closest("tr");
        if (!row) {
          throw new Error("Expected the note row");
        }
        {
          const checkbox = await selectRowAndOpenRail(user, row);
          return { checkbox, row, user };
        }
      }
    },
  renderAndSelectCheckbox = async function renderAndSelectCheckbox(): Promise<{
    checkbox: HTMLElement;
    user: ReturnType<typeof userEvent.setup>;
  }> {
    const user = userEvent.setup();
    await renderApp();
    {
      const checkbox = await selectCheckboxWithMouse(user);
      return { checkbox, user };
    }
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
            const returnValue = Array.from(
              { length: count },
              (
                _,
                index,
              ): {
                end: number;
                index: number;
                key: number;
                size: number;
                start: number;
              } => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              },
            );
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

describe("sidebar selection", () => {
  test("b opens the rail without dropping the selection or the row focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { checkbox, row, user } = await renderAndOpenNoteRowRail();
      expectRailOpenWithSelection(row, checkbox);
      await closeRailWithEscape(user, row, checkbox);
      await expectCursorPaintCleared(row);
    });
  });

  test("mouse selection survives b and Escape returns to its checkbox", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { checkbox, user } = await renderAndSelectCheckbox();
      await openRailWithB(user, checkbox);
      await closeRailToCheckbox(user, checkbox);
    });
  });
});
