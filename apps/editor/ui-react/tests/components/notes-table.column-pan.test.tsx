import { type MockInstance, describe, expect, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";

var { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule;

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

const ROW_HEIGHT = 43,
  SCROLL_CONTENT_WIDTH = 1600,
  PAN_STEP = 200,
  DRAG_PAN_SCROLL_LEFT = 100,
  RESUME_PAN_SCROLL_LEFT = 150,
  OVERFLOW_WINDOW_WIDTH = 900,
  FITTED_WINDOW_WIDTH = 950,
  rectMock: { current: MockInstance<() => DOMRect> | undefined } = {
    current: undefined,
  },
  pointerEvent = function pointerEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    what: string,
  ): T {
    if (!element) {
      throw new Error(`missing ${what}`);
    }

    return element;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  notePayload = function notePayload(
    id: number,
    denomination: string,
  ): DomainTypes.Note {
    return makeNote({ denomination, display_order: id, id });
  },
  armHorizontalOverflow = function armHorizontalOverflow(
    container: LockedHTMLElement,
  ): HTMLElement {
    const scroller = requireElement(
      container.querySelector<HTMLElement>(".table-scroll-x"),
      "table scroller",
    );

    Object.defineProperties(scroller, {
      clientWidth: {
        configurable: true,
        value: 1000,
      },
      scrollWidth: {
        configurable: true,
        value: 1600,
      },
    });
    scroller.scrollLeft = 0;
    return scroller;
  },
  verifyEdgePanKeys = async function verifyEdgePanKeys(
    user: UserEvent,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");

    expect(scroller.scrollLeft).toBe(0);

    await user.keyboard("{Control>}{ArrowRight}{/Control}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");

    expect(scroller.scrollLeft).toBe(0);
  },
  verifyLetterPanKeys = async function verifyLetterPanKeys(
    user: UserEvent,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("l");

    expect(scroller.scrollLeft).toBe(PAN_STEP);

    await user.keyboard("h");

    expect(scroller.scrollLeft).toBe(0);

    await user.keyboard("{Control>}l{/Control}");

    expect(scroller.scrollLeft).toBe(SCROLL_CONTENT_WIDTH);

    await user.keyboard("{Shift>}h{/Shift}");

    expect(scroller.scrollLeft).toBe(0);
  },
  stubCapturingResizeObserver =
    function stubCapturingResizeObserver(): (() => void)[] {
      const observers: (() => void)[] = [];

      vi.stubGlobal(
        "ResizeObserver",
        class {
          public constructor(callback: () => void) {
            observers.push(callback);
          }
          public observe(): void {}
          public unobserve(): void {}
          public disconnect(): void {}
        },
      );

      return observers;
    },
  stubWindowWidth = function stubWindowWidth(width: number): void {
    rectMock.current?.mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    });
  },
  notifyResizeObservers = function notifyResizeObservers(
    observers: readonly (() => void)[],
  ): void {
    act(() => {
      for (const callback of observers) {
        callback();
      }
    });
  },
  footerKeysElement = function footerKeysElement(
    container: LockedHTMLElement,
  ): HTMLElement {
    return requireElement(
      container.querySelector<HTMLElement>(".table-footer-keys"),
      "footer keys",
    );
  },
  verifyPanHintShowsOnOverflow = function verifyPanHintShowsOnOverflow(
    container: LockedHTMLElement,
    observers: readonly (() => void)[],
  ): HTMLElement {
    const scroller = armHorizontalOverflow(container);

    // A narrower window makes the table re-measure, which re-checks whether the
    // Columns still overflow.
    stubWindowWidth(OVERFLOW_WINDOW_WIDTH);
    notifyResizeObservers(observers);

    expect(footerKeysElement(container).textContent).toContain("to pan");

    return scroller;
  },
  verifyPanHintClearsWhenColumnsFit =
    function verifyPanHintClearsWhenColumnsFit(
      container: LockedHTMLElement,
      observers: readonly (() => void)[],
    ): void {
      stubWindowWidth(FITTED_WINDOW_WIDTH);
      notifyResizeObservers(observers);

      expect(footerKeysElement(container).textContent).not.toContain("to pan");
    },
  pointerDragToPan = async function pointerDragToPan(
    user: UserEvent,
    target: LockedHTMLElement,
    scroller: LockedHTMLElement,
  ): Promise<void> {
    await user.pointer([
      {
        coords: { clientX: 900, clientY: 300 },
        keys: "[MouseLeft>]",
        target: domTypeGuards.requireElement(target),
      },
      {
        coords: { clientX: 800, clientY: 300 },
        target: domTypeGuards.requireElement(target),
      },
      { keys: "[/MouseLeft]" },
    ]);

    await waitFor(() => {
      expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
    });
  },
  focusRowAndWaitActive = async function focusRowAndWaitActive(
    row: LockedHTMLElement,
  ): Promise<void> {
    act(() => {
      row.focus();
    });
    await waitFor(() => {
      expect(row).toHaveClass("table-row-link--active");
    });
  },
  assertFirstRowKeepsPanFocus = function assertFirstRowKeepsPanFocus(
    firstRow: LockedHTMLElement,
    secondRow: LockedHTMLElement,
  ): void {
    expect(firstRow).toHaveFocus();
    expect(firstRow).toHaveClass("table-row-link--active");
    expect(secondRow).not.toHaveFocus();
    expect(secondRow).not.toHaveClass("table-row-link--active");
  },
  assertStickyHeaderCell = function assertStickyHeaderCell(
    container: LockedHTMLElement,
  ): void {
    const header = requireElement(
      container.querySelector<HTMLTableCellElement>(
        ":scope thead th.table-sticky-cell--end.table-sticky-end-right",
      ),
      "sticky header cell",
    );

    expect(header.style.getPropertyValue("--table-sticky-right")).toBe("0px");
    // The header cell stays anonymous: the row menu explains itself.
    expect(header.textContent).toBe("");
  },
  assertStickyBodyCell = function assertStickyBodyCell(
    container: LockedHTMLElement,
  ): void {
    const body = requireElement(
      container.querySelector<HTMLTableCellElement>(
        ":scope tbody td.table-sticky-cell--end",
      ),
      "sticky actions cell",
    );

    expect(body.className).toContain("table-actions-cell");
    // It is still the row's last cell, so the row's focus ring and selection
    // Edge keep landing on it.
    expect(body.cellIndex).toBe(
      requireElement(body.closest<HTMLTableRowElement>("tr"), "actions row")
        .cells.length - 1,
    );
  },
  assertRightPinShadow = function assertRightPinShadow(
    container: LockedHTMLElement,
  ): void {
    const scroller = armHorizontalOverflow(container);

    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-overflowing")).toBe(true);
    expect(scroller.classList.contains("is-scrolled-end")).toBe(false);

    scroller.scrollLeft = 600;
    fireEvent.scroll(scroller);

    expect(scroller.classList.contains("is-scrolled-end")).toBe(true);
  },
  verifyNarrowViewMenu = async function verifyNarrowViewMenu(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    const overflow = screen.getByRole("button", { name: "View options" });

    expect(
      container.querySelector(
        ":scope .table-rail-actions .table-overflow-toggle",
      ),
    ).not.toBeNull();

    await user.click(overflow);

    {
      const menu = screen.getByRole("dialog", { name: "View options" });

      // The same column choices the wide rail shows, inside the one menu.
      expect(
        within(menu).getByRole("checkbox", { name: "Tags" }),
      ).toBeInTheDocument();
      expect(
        within(menu).getByRole("checkbox", { name: "Serial" }),
      ).toBeInTheDocument();
    }
  },
  setupTest = function setupTest(): void {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    rectMock.current = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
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
      notes: [makeNote({ denomination: "ZZTEST", display_order: 1, id: 1 })],
    });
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

describe("notes table column keyboard panning", () => {
  test("shift/ctrl/cmd + Left/Right jump to the first and last column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");

      {
        const scroller = armHorizontalOverflow(container);

        scroller.scrollLeft = 400;

        await verifyEdgePanKeys(user, scroller);
      }
    });
  });

  test("keyboard pans use the smooth scroll path when the platform has one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");
      {
        const scroller = armHorizontalOverflow(container),
          scrollTo = vi.fn();

        Object.defineProperty(scroller, "scrollTo", {
          configurable: true,
          value: scrollTo,
        });

        await user.keyboard("{Control>}{ArrowRight}{/Control}");

        expect(scrollTo).toHaveBeenLastCalledWith({
          behavior: "smooth",
          left: 1600,
        });

        await user.keyboard("{ArrowRight}");

        expect(scrollTo).toHaveBeenLastCalledWith({
          behavior: "smooth",
          left: 200,
        });
      }
    });
  });

  test("h/l pan one step and with a modifier jump to the edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");

      {
        const scroller = armHorizontalOverflow(container);

        await verifyLetterPanKeys(user, scroller);

        // Caps Lock spells the alias uppercase without a held Shift; it still pans.
        fireEvent.keyDown(testWindow, { key: "L" });

        expect(scroller.scrollLeft).toBe(PAN_STEP);

        fireEvent.keyDown(testWindow, { key: "H" });

        expect(scroller.scrollLeft).toBe(0);
      }
    });
  });

  test("the footer offers the arrow keys only while the columns overflow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const observers = stubCapturingResizeObserver(),
        // The real observer is replaced by a capturing one so the test can fire the
        // Table's re-measure itself: `jsdom` reports no layout, and the pan hint is
        // Driven by the same measurement the pan gesture reads.
        { container } = renderTable();

      await screen.findByText("ZZTEST");

      expect(footerKeysElement(container).textContent).not.toContain("to pan");

      {
        const scroller = verifyPanHintShowsOnOverflow(container, observers);

        // Once the columns fit, the hint stops offering a gesture that would do
        // Nothing.
        Object.defineProperty(scroller, "scrollWidth", {
          configurable: true,
          value: 900,
        });

        verifyPanHintClearsWhenColumnsFit(container, observers);
      }
    });
  });

  test("column keys are left for the platform when the columns fit the window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("ZZTEST");

      // The mocked scroller reports no horizontal overflow, so the edge jump
      // And the one-step pan both decline to consume the key.
      expect(
        fireEvent.keyDown(testWindow, { key: "ArrowRight", shiftKey: true }),
      ).toBe(true);
      expect(fireEvent.keyDown(testWindow, { ctrlKey: true, key: "l" })).toBe(
        true,
      );
    });
  });
});

describe("notes table column panning", () => {
  test("dragging a row pans the table instead of selecting text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        cell = await screen.findByText("ZZTEST"),
        scroller = armHorizontalOverflow(container);

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(DRAG_PAN_SCROLL_LEFT);
      });

      cell.dispatchEvent(
        pointerEvent("pointerup", {
          button: 0,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
    });
  });

  test("panning from another row keeps the active row's focus and highlight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [notePayload(1, "AAAA"), notePayload(2, "BBBB")],
      });
      const { container } = renderTable(),
        user = userEvent.setup(),
        first = await screen.findByText("AAAA"),
        firstRow = requireElement(
          first.closest<HTMLElement>("tr"),
          "first row",
        ),
        second = await screen.findByText("BBBB"),
        secondRow = requireElement(
          second.closest<HTMLElement>("tr"),
          "second row",
        ),
        scroller = armHorizontalOverflow(container);

      await focusRowAndWaitActive(firstRow);
      await pointerDragToPan(user, second, scroller);
      assertFirstRowKeepsPanFocus(firstRow, secondRow);

      // The pan captured the pointer, so the dragged row's own mouseup never
      // Ran: keyboard focus after the pan must still paint the cursor.
      await focusRowAndWaitActive(secondRow);

      expect(firstRow).not.toHaveClass("table-row-link--active");
    });
  });

  // A window switch mid-pan never delivers pointerup to the scroller, and the
  // Capture can outlive the gesture. Blur ends the pan so the grabbing cursor
  // Does not stick, and the next gesture starts clean.
  test("switching windows mid-pan ends the pan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        cell = await screen.findByText("ZZTEST"),
        scroller = armHorizontalOverflow(container);

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 800,
          clientY: 300,
          pointerId: 7,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller).toHaveClass("is-panning");
      });

      fireEvent.blur(testWindow);

      expect(scroller).not.toHaveClass("is-panning");

      cell.dispatchEvent(
        pointerEvent("pointerdown", {
          button: 0,
          clientX: 900,
          clientY: 300,
          pointerId: 8,
          pointerType: "mouse",
        }),
      );
      cell.dispatchEvent(
        pointerEvent("pointermove", {
          button: -1,
          clientX: 850,
          clientY: 300,
          pointerId: 8,
          pointerType: "mouse",
        }),
      );

      await waitFor(() => {
        expect(scroller.scrollLeft).toBe(RESUME_PAN_SCROLL_LEFT);
      });
    });
  });

  test("pins the row actions to the right edge, header and body", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      assertStickyHeaderCell(container);
      assertStickyBodyCell(container);
    });
  });

  test("shows the right pin's shadow only while content is panned under it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      assertRightPinShadow(container);
    });
  });

  test("reserves the bulk pill's height in the scroll range", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("ZZTEST");

      {
        const content = requireElement(
          container.querySelector(".table-scroll-content"),
          "scroll content",
        );

        expect(content.classList.contains("has-bulk-bar")).toBe(false);
      }

      await user.click(screen.getByRole("checkbox", { name: "Select ZZTEST" }));

      expect(
        container
          .querySelector(".table-scroll-content")
          ?.classList.contains("has-bulk-bar"),
      ).toBe(true);
    });
  });

  test("folds the view controls into one menu on a narrow card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubWindowWidth(OVERFLOW_WINDOW_WIDTH);
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("ZZTEST");

      await verifyNarrowViewMenu(container, user);
    });
  });
});
