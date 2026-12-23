import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import actionsMenuSupport from "./notes-table.actions-menu.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
  ROW_HEIGHT,
  currentHash,
  expectCreateAfter,
  openMenu,
  renderTable,
  setupTest,
} = actionsMenuSupport;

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
  test("the Open action opens the note slideshow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        await user.click(within(menu).getByRole("menuitem", { name: "Open" }));
      }

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1");
      });
    });
  });

  test("the Edit action opens the note editor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "BBBB");

        await user.click(within(menu).getByRole("menuitem", { name: "Edit" }));
      }

      await expect(
        screen.findByLabelText("Denomination"),
      ).resolves.toBeInTheDocument();
      expect(currentHash()).toContain("edit/2");
    });
  });

  test("the Copy details action copies the note's fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        writeText = vi.spyOn(navigator.clipboard, "writeText");
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        await user.click(
          within(menu).getByRole("menuitem", { name: "Copy details" }),
        );
      }

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledTimes(1);
      });

      expect(writeText.mock.calls[0][0].split("\t")).toStrictEqual([
        "AAAA",
        "",
        "Fr. 1",
        "",
        "",
        "",
        "",
        "https://example.test/aaaa",
        "",
        "",
      ]);
    });
  });

  test("insert note below positions the new note after this one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "AAAA");

        await user.click(
          within(menu).getByRole("menuitem", { name: "Insert note below" }),
        );
      }

      await waitFor(() => {
        expect(currentHash()).toContain("after=1");
      });
      expectCreateAfter("AAAA");
    });
  });

  test("insert note below on the last row inserts after it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      {
        const menu = await openMenu(user, "CCCC");

        await user.click(
          within(menu).getByRole("menuitem", { name: "Insert note below" }),
        );
      }

      await waitFor(() => {
        expect(currentHash()).toContain("after=3");
      });
      expectCreateAfter("CCCC");
    });
  });
});
