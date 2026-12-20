import { MemoryRouter, useLocation } from "react-router-dom";
import type { Note, ShowcaseNode } from "./types/domain";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  makeCollection,
  makeNote,
  makeShowcase,
  makeShowcaseNode,
} from "./test/fixtures";
import { SHOWCASE_ROUTES } from "./lib/routes";
import userEvent from "@testing-library/user-event";

vi.mock("./lib/api", () => ({
  createCatalogEntry: vi.fn(),
  createCategory: vi.fn(),
  createCollection: vi.fn(),
  createShowcase: vi.fn(),
  createShowcaseNode: vi.fn(),
  deleteCategory: vi.fn(),
  deleteCollection: vi.fn(),
  deleteNode: vi.fn(),
  getCategories: vi.fn(),
  getCollections: vi.fn(),
  getHealth: vi.fn(),
  getShowcaseTree: vi.fn(),
  getShowcases: vi.fn(),
  moveNode: vi.fn(),
  renameCategory: vi.fn(),
  renameCollection: vi.fn(),
  reorderCollections: vi.fn(),
  reorderNodes: vi.fn(),
  replaceCatalogEntryWithNote: vi.fn(),
  updateCatalogEntry: vi.fn(),
  updateNode: vi.fn(),
}));

vi.mock("./components/NotesTable", () => ({
  NotesTable: () => <div>Banknotes screen</div>,
}));
vi.mock("./components/CollectionScreen", () => ({
  CollectionScreen: () => <div>Collection screen</div>,
}));
vi.mock("./components/ImportScreen", () => ({
  ImportScreen: () => <div>Import and export screen</div>,
}));
vi.mock("./components/NoteEditForm", () => ({
  NoteEditForm: () => <div>Note editor screen</div>,
}));

import {
  getCategories,
  getCollections,
  getHealth,
  getShowcaseTree,
  getShowcases,
  moveNode,
} from "./lib/api";
import { CollectionsProvider } from "./lib/collections";
import { ShellContent } from "./App";
import { ShowcasesProvider } from "./lib/showcases";

const CATEGORY_NODE_ID = 10,
  NOTE_A_NODE_ID = 11,
  NOTE_B_NODE_ID = 12,
  DEEP_NOTE_NODE_ID = 13,
  EMPTY_GROUP_NODE_ID = 20,
  GOLD_GROUP_NODE_ID = 21,
  NESTED_NOTE_NODE_ID = 30,
  DEEP_GROUP_NODE_ID = 31,
  MOVE_TO_CATEGORY_POSITION = 4,
  MOVE_WITHIN_CATEGORY_POSITION = 3,
  DEFAULT_RECT_WIDTH = 200,
  DEFAULT_RECT_HEIGHT = 100,
  DRAWER_WIDTH = 240,
  DRAWER_ROW_HEIGHT = 30,
  DRAWER_HEIGHT = 120,
  INTO_ROW_WIDTH = 40,
  INTO_ROW_HEIGHT = 20,
  LEVEL_CHIP_WIDTH = 120,
  LEVEL_CHIP_HEIGHT = 24,
  DEFAULT_CLIENT_X = 100,
  DEFAULT_CLIENT_Y = 50,
  SPRING_HOLD_DELAY_MS = 520,
  NOTE_A = makeNote({ denomination: "1", id: 100, issue_date: "2020" }),
  NOTE_B = makeNote({ denomination: "5", id: 200, issue_date: "1990" }),
  NOTE_C = makeNote({ denomination: "10", id: 300, issue_date: "1910" }),
  requireElement = function requireElement<E>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  noteNode = function noteNode(
    id: number,
    note: Note,
    parent = CATEGORY_NODE_ID,
  ): ShowcaseNode {
    return makeShowcaseNode({
      id,
      node_type: "note",
      note,
      note_id: note.id,
      parent_node_id: parent,
    });
  },
  groupingNode = function groupingNode({
    id,
    name,
    children = [],
  }: {
    id: number;
    name: string;
    children?: ShowcaseNode[];
  }): ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name,
      node_type: "grouping",
      parent_node_id: 10,
    });
  },
  summerTree = function summerTree(): ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children: [
        groupingNode({ id: 20, name: "Empty" }),
        groupingNode({
          children: [
            noteNode(NESTED_NOTE_NODE_ID, NOTE_C, GOLD_GROUP_NODE_ID),
            groupingNode({ children: [], id: 31, name: "Deep" }),
          ],
          id: 21,
          name: "Gold",
        }),
        noteNode(NOTE_A_NODE_ID, NOTE_A),
        noteNode(NOTE_B_NODE_ID, NOTE_B),
      ],
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  renderAt = function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <CollectionsProvider>
          <ShowcasesProvider>
            <ShellContent />
          </ShowcasesProvider>
        </CollectionsProvider>
      </MemoryRouter>,
    );
  },
  LocationProbe = function LocationProbe() {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  dragEvent = function dragEvent(type: string, props: Record<string, unknown>) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, props);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): DataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
    } as unknown as DataTransfer;
  },
  cellFor = function cellFor(label: string): HTMLElement {
    return requireElement(
      screen
        .getByRole("button", { name: label })
        .closest<HTMLElement>(".showcase-reorder-cell"),
    );
  },
  mockRect = function mockRect(
    element: Element,
    width = DEFAULT_RECT_WIDTH,
    height = DEFAULT_RECT_HEIGHT,
  ) {
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      bottom: height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    });
  },
  drag = async function drag(
    source: Element,
    target: Element,
    {
      clientX = DEFAULT_CLIENT_X,
      clientY = DEFAULT_CLIENT_Y,
    }: { clientX?: number; clientY?: number } = {},
  ): Promise<DataTransfer> {
    const dataTransfer = makeDataTransfer();

    await act(async () => {
      source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    await act(async () => {
      target.dispatchEvent(
        dragEvent("dragover", { clientX, clientY, dataTransfer }),
      );
    });

    return dataTransfer;
  },
  drop = async function drop(
    target: Element,
    dataTransfer: DataTransfer,
    {
      clientX = DEFAULT_CLIENT_X,
      clientY = DEFAULT_CLIENT_Y,
    }: { clientX?: number; clientY?: number } = {},
  ) {
    await act(async () => {
      target.dispatchEvent(
        dragEvent("drop", { clientX, clientY, dataTransfer }),
      );
    });
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  window.localStorage.clear();
  vi.mocked(getHealth).mockResolvedValue({ connected: true });
  vi.mocked(getCollections).mockResolvedValue({
    collections: [makeCollection({ id: 1, name: "Default" })],
  });
  vi.mocked(getShowcases).mockResolvedValue({
    showcases: [makeShowcase({ id: 1, name: "My showcase" })],
  });
  vi.mocked(getCategories).mockResolvedValue({ categories: [] });
  vi.mocked(getShowcaseTree).mockResolvedValue({
    nodes: [summerTree()],
    showcase_id: 1,
  });
  vi.mocked(moveNode).mockResolvedValue({ node: makeShowcaseNode() });
});

describe("showcase nesting", () => {
  test("dropping a note on a grouping's middle moves it inside", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Empty" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Empty");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target);

      await drop(target, dataTransfer);
    }
    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        EMPTY_GROUP_NODE_ID,
        0,
      );
    });

    {
      const emptyCell = cellFor("Open grouping Empty");

      expect(within(emptyCell).getByText(/1 note/i)).toBeInTheDocument();
    }

    expect(
      screen.queryByRole("button", { name: "2020 · 1" }),
    ).not.toBeInTheDocument();
  });

  test("holding a grouping's middle opens its children as precise drop rows", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Gold");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target),
        meter = requireElement(
          document.querySelector(".showcase-spring-meter"),
        );

      expect(meter).not.toBeNull();
      // The hold fills under the picture, inside the grouping's photo well.
      expect(meter.closest(".showcase-grouping-well")).not.toBeNull();
      expect(document.querySelector(".showcase-spring-hold")).toHaveTextContent(
        /hold to open/i,
      );

      await act(async () => {
        await new Promise((resolve) =>
          setTimeout(resolve, SPRING_HOLD_DELAY_MS),
        );
      });

      {
        const drawer = requireElement(
          document.querySelector<HTMLElement>(".showcase-spring-drawer"),
        );

        expect(drawer).not.toBeNull();
        expect(within(drawer).getByText(/Inside/)).toBeInTheDocument();

        {
          const row = requireElement(
            drawer.querySelector(".showcase-spring-row"),
          );
          mockRect(row, DRAWER_WIDTH, DRAWER_ROW_HEIGHT);

          act(() => {
            row.dispatchEvent(
              dragEvent("dragover", {
                clientX: 100,
                clientY: 10,
                dataTransfer,
              }),
            );
          });
          act(() => {
            row.dispatchEvent(
              dragEvent("drop", { clientX: 100, clientY: 10, dataTransfer }),
            );
          });
        }
      }
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        GOLD_GROUP_NODE_ID,
        0,
      );
    });
  });

  test("the open spring drawer survives the pointer crossing its card's edge", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Gold");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target);

      await act(async () => {
        await new Promise((resolve) =>
          setTimeout(resolve, SPRING_HOLD_DELAY_MS),
        );
      });

      {
        const drawer = requireElement(
          document.querySelector<HTMLElement>(".showcase-spring-drawer"),
        );

        expect(drawer).not.toBeNull();

        // The card ends above its drawer and a gap separates them; the browser
        // Fires a leave on the cell there, which must not unmount the rows.
        await act(async () => {
          target.dispatchEvent(
            dragEvent("dragleave", {
              dataTransfer,
              relatedTarget: document.body,
            }),
          );
        });

        expect(
          document.querySelector(".showcase-spring-drawer"),
        ).not.toBeNull();

        // The drawer's own surface (its title and padding) is a drop target too:
        // Releasing there appends to the grouping rather than doing nothing.
        mockRect(drawer, DRAWER_WIDTH, DRAWER_HEIGHT);
        act(() => {
          drawer.dispatchEvent(
            dragEvent("dragover", {
              clientX: 100,
              clientY: 10,
              dataTransfer,
            }),
          );
        });
        act(() => {
          drawer.dispatchEvent(
            dragEvent("drop", { clientX: 100, clientY: 10, dataTransfer }),
          );
        });
      }
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        GOLD_GROUP_NODE_ID,
        2,
      );
    });
  });

  test("the open drawer survives a pass over another container's middle", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Gold");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target);

      await act(async () => {
        await new Promise((resolve) =>
          setTimeout(resolve, SPRING_HOLD_DELAY_MS),
        );
      });

      expect(document.querySelector(".showcase-spring-drawer")).toHaveAttribute(
        "data-showcase-spring",
        "21",
      );

      {
        const other = cellFor("Open grouping Empty");
        mockRect(other);
        await act(async () => {
          other.dispatchEvent(
            dragEvent("dragover", {
              clientX: 100,
              clientY: 50,
              dataTransfer,
            }),
          );
        });
      }
    }

    // The new spring is still filling; the rows already open must not unmount
    // Until the 450 ms swap.
    expect(document.querySelector(".showcase-spring-drawer")).toHaveAttribute(
      "data-showcase-spring",
      "21",
    );
  });

  test("Escape closes the open drawer before it ends the drag", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Gold");
    mockRect(target);
    await drag(source, target);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, SPRING_HOLD_DELAY_MS));
    });

    expect(document.querySelector(".showcase-spring-drawer")).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(document.querySelector(".showcase-spring-drawer")).toBeNull();
    expect(document.querySelector(".showcase-drag-outcome")).not.toBeNull();
  });

  test("a nested grouping's Into row appends to the end of that grouping", async () => {
    expect.hasAssertions();

    const tree = summerTree(),
      gold = requireElement(
        tree.children.find((node) => node.id === GOLD_GROUP_NODE_ID),
      );
    gold.children = [
      noteNode(NESTED_NOTE_NODE_ID, NOTE_C, GOLD_GROUP_NODE_ID),
      groupingNode({
        children: [noteNode(DEEP_NOTE_NODE_ID, NOTE_B, DEEP_GROUP_NODE_ID)],
        id: 31,
        name: "Deep",
      }),
    ];
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [tree],
      showcase_id: 1,
    });

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    {
      const source = cellFor("2020 · 1"),
        target = cellFor("Open grouping Gold");
      mockRect(target);
      {
        const dataTransfer = await drag(source, target);

        await act(async () => {
          await new Promise((resolve) =>
            setTimeout(resolve, SPRING_HOLD_DELAY_MS),
          );
        });

        {
          const drawer = requireElement(
              document.querySelector<HTMLElement>(".showcase-spring-drawer"),
            ),
            into = requireElement(
              drawer.querySelector(".showcase-spring-into"),
            );

          expect(into).not.toBeNull();

          mockRect(into, INTO_ROW_WIDTH, INTO_ROW_HEIGHT);

          act(() => {
            into.dispatchEvent(
              dragEvent("dragover", { clientX: 20, clientY: 10, dataTransfer }),
            );
          });
          act(() => {
            into.dispatchEvent(
              dragEvent("drop", { clientX: 20, clientY: 10, dataTransfer }),
            );
          });
        }
      }
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        DEEP_GROUP_NODE_ID,
        1,
      );
    });
  });

  test("the menu moves an item out of its grouping in one level", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });
    await user.click(
      screen.getByRole("button", { name: "Open grouping Gold" }),
    );

    await user.click(
      await screen.findByRole("button", { name: "Actions for 10 1910" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Move out one level" }),
    );

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NESTED_NOTE_NODE_ID,
        CATEGORY_NODE_ID,
        MOVE_TO_CATEGORY_POSITION,
      );
    });
  });

  test("a card already on its level has no Move out action", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    await user.click(
      screen.getByRole("button", { name: "Actions for 1 2020" }),
    );

    expect(
      screen.queryByRole("menuitem", { name: "Move out one level" }),
    ).not.toBeInTheDocument();
  });

  test("the item menu moves a card into another grouping", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    await user.click(
      screen.getByRole("button", { name: "Actions for 1 2020" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Move into…" }));

    {
      const dialog = screen.getByRole("dialog");

      expect(
        within(dialog).getByText(/Move “1 2020” into/),
      ).toBeInTheDocument();

      {
        const option = within(dialog)
          .getAllByRole("radio")
          .find(
            (radio) =>
              radio.closest("label")?.textContent.includes("Gold") ?? false,
          );
        await user.click(requireElement(option));
      }
      await user.click(within(dialog).getByRole("button", { name: "Move" }));
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        GOLD_GROUP_NODE_ID,
        2,
      );
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  test("the move dialog defaults to the current level", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    await user.click(
      screen.getByRole("button", { name: "Actions for 1 2020" }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Move into…" }));

    {
      const dialog = screen.getByRole("dialog"),
        checked = within(dialog).getByRole("radio", { checked: true });

      expect(requireElement(checked.closest("label")).textContent).toContain(
        "Summer",
      );

      await user.click(within(dialog).getByRole("button", { name: "Move" }));
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        CATEGORY_NODE_ID,
        MOVE_WITHIN_CATEGORY_POSITION,
      );
    });
  });

  test("the success toast offers Undo for the previous position", async () => {
    expect.hasAssertions();

    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Empty" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Empty");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target);
      await drop(target, dataTransfer);
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NOTE_A_NODE_ID,
        EMPTY_GROUP_NODE_ID,
        0,
      );
    });

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Undo" }));

    await waitFor(() => {
      expect(moveNode).toHaveBeenLastCalledWith(
        NOTE_A_NODE_ID,
        CATEGORY_NODE_ID,
        2,
      );
    });
  });

  test("the ancestor rail moves a nested note out to its category", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });
    await user.click(
      screen.getByRole("button", { name: "Open grouping Gold" }),
    );
    await screen.findByRole("button", { name: "1910 · 10" });

    {
      const source = cellFor("1910 · 10"),
        dataTransfer = await drag(source, source),
        rail = requireElement(
          document.querySelector<HTMLElement>(".showcase-drag-levels"),
        );

      expect(rail).not.toBeNull();
      expect(within(rail).getByText("Summer")).toBeInTheDocument();

      {
        const chip = requireElement(
          [...rail.querySelectorAll<HTMLElement>(".showcase-drag-level")].find(
            (button) => button.textContent === "Summer",
          ),
        );
        mockRect(chip, LEVEL_CHIP_WIDTH, LEVEL_CHIP_HEIGHT);

        await act(async () => {
          chip.dispatchEvent(
            dragEvent("dragover", { clientX: 60, clientY: 12, dataTransfer }),
          );
        });
        await act(async () => {
          chip.dispatchEvent(
            dragEvent("drop", { clientX: 60, clientY: 12, dataTransfer }),
          );
        });
      }
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        NESTED_NOTE_NODE_ID,
        CATEGORY_NODE_ID,
        MOVE_TO_CATEGORY_POSITION,
      );
    });
  });

  test("a grouping's move dialog enables ancestors and refuses its own subtree", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Gold" });

    await user.click(screen.getByRole("button", { name: "Actions for Gold" }));
    await user.click(screen.getByRole("menuitem", { name: "Move into…" }));

    {
      const dialog = screen.getByRole("dialog"),
        optionFor = (name: string) =>
          requireElement(
            within(dialog)
              .getAllByRole("radio")
              .find(
                (radio) =>
                  radio.closest("label")?.textContent.includes(name) ?? false,
              ),
          );

      expect(optionFor("Summer")).not.toBeDisabled();
      expect(optionFor("Gold")).toBeDisabled();
      expect(optionFor("Deep")).toBeDisabled();

      await user.click(optionFor("Summer"));
      await user.click(within(dialog).getByRole("button", { name: "Move" }));
    }

    await waitFor(() => {
      expect(moveNode).toHaveBeenCalledWith(
        GOLD_GROUP_NODE_ID,
        CATEGORY_NODE_ID,
        MOVE_WITHIN_CATEGORY_POSITION,
      );
    });
  });

  test("a failed move restores the card and reports the error", async () => {
    expect.hasAssertions();

    vi.mocked(moveNode).mockRejectedValueOnce(
      new Error("Parent node not found."),
    );
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Empty" });

    const source = cellFor("2020 · 1"),
      target = cellFor("Open grouping Empty");
    mockRect(target);
    {
      const dataTransfer = await drag(source, target);

      await drop(target, dataTransfer);
    }

    await waitFor(() => {
      expect(
        screen.getAllByText("Parent node not found.").length,
      ).toBeGreaterThan(0);
    });

    expect(
      screen.getByRole("button", { name: "2020 · 1" }),
    ).toBeInTheDocument();
  });
});
