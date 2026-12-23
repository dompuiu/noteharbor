import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import actionsMenuRevealSupport from "./notes-table.actions-menu.reveal-support";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    REVEALED_SCROLL_LEFT,
    ROW_HEIGHT,
    actionsButton,
    currentHash,
    expectArrowMovesFocusToRow,
    focusRowAndPressO,
    openMenu,
    renderTable,
    setupTest,
  } = actionsMenuSupport,
  {
    expectRevealScrollKeepsMenuOpen,
    scrollingRevealScroller,
    widthConstrainedRevealFixture,
  } = actionsMenuRevealSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => {
        collections: { id: number; is_default: number; name: string }[];
      };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; is_default: number; name: string }[];
        } => {
          const returnValue = {
            collections: [{ id: 1, is_default: 1, name: "Test" }],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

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

describe("row actions menu", () => {
  test("o brings the actions button into view before opening its menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      {
        const button = actionsButton("BBBB"),
          reveal = vi.fn<() => void>();
        // `jsdom` does not implement scrolling; hand the button its own spy so the
        // Test can prove the reveal targets this row's actions button.
        button.scrollIntoView = reveal;

        await focusRowAndPressO(user, "BBBB");

        await screen.findByRole("menu", { name: "Actions for BBBB" });

        expect(reveal).toHaveBeenCalledTimes(1);
      }
    });
  });

  test("clicking the actions button also brings it into view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      {
        const button = actionsButton("AAAA"),
          reveal = vi.fn<() => void>();
        button.scrollIntoView = reveal;

        await user.click(button);

        await screen.findByRole("menu", { name: "Actions for AAAA" });

        expect(reveal).toHaveBeenCalledTimes(1);
      }
    });
  });

  test("the reveal leaves space between the button and the table's edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      {
        const { scroller } = widthConstrainedRevealFixture();

        await focusRowAndPressO(user, "BBBB");
        await screen.findByRole("menu", { name: "Actions for BBBB" });

        // The extra 32px keeps the button clear of the floating scrollbar.
        expect(scroller.scrollLeft).toBe(REVEALED_SCROLL_LEFT);
      }
    });
  });

  test("the reveal's own scroll does not close the menu it just opened", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      {
        const scroller = scrollingRevealScroller();

        await focusRowAndPressO(user, "BBBB");
        await expectRevealScrollKeepsMenuOpen(scroller);
      }
    });
  });

  test("o reopens the menu after Escape returns focus to the actions button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await focusRowAndPressO(user, "AAAA");
      await screen.findByRole("menu", { name: "Actions for AAAA" });

      await user.keyboard("{Escape}");

      expect(actionsButton("AAAA")).toHaveFocus();

      await user.keyboard("o");

      await expect(
        screen.findByRole("menu", { name: "Actions for AAAA" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("enter on the actions button opens the menu instead of the slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      actionsButton("AAAA").focus();
      await user.keyboard("{Enter}");

      await expect(
        screen.findByRole("menu", { name: "Actions for AAAA" }),
      ).resolves.toBeInTheDocument();
      expect(currentHash()).not.toContain("slideshow");
    });
  });

  test("arrow keys from the actions button move to the next or previous row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      await expectArrowMovesFocusToRow(user, "{ArrowDown}", "CCCC");
      await expectArrowMovesFocusToRow(user, "{ArrowUp}", "AAAA");
    });
  });

  test("clicking outside or scrolling the table closes the menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await openMenu(user, "AAAA");
      await user.click(document.body);

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await openMenu(user, "AAAA");
      dispatchEvent(new Event("scroll"));
      await waitFor(() => {
        expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      });
    });
  });
});
