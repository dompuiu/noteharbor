/* oxlint-disable eslint/sort-imports -- The app showcase-keyboard interactions suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from "./support/solid-testing-library";
import { expect, vi } from "vitest";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

interface GridRect {
  bottom: number;
  height: number;
  left: number;
  right: number;
  toJSON: () => void;
  top: number;
  width: number;
  x: number;
  y: number;
}

const {
    CARD_WIDTH,
    DEFAULT_CARD_HEIGHT,
    GRID_COLUMN_COUNT,
    MANY_NOTES_COUNT,
    SHOWCASE_ROUTES,
    VIEWPORT_HEIGHT,
    categoryNode,
    getShowcaseTree,
    manyNotes,
    renderAt,
    search,
  } = showcaseKeyboardSupport,
  makeGridRect = function makeGridRect(
    row: number,
    column: number,
    height: number,
  ): GridRect {
    const left = column * CARD_WIDTH,
      top = row * height;
    return {
      // A fabricated DOM rect is narrowed to the browser's type below.
      bottom: top + height,
      height,
      left,
      right: left + CARD_WIDTH,
      toJSON: (): void => undefined,
      top,
      width: CARD_WIDTH,
      x: left,
      y: top,
    };
  },
  stubGridRects = function stubGridRects(
    cards: readonly LockedElement[],
    columns: number,
    { height = DEFAULT_CARD_HEIGHT }: { readonly height?: number } = {},
  ): void {
    for (const [index, card] of cards.entries()) {
      const row = Math.floor(index / columns),
        column = index % columns;

      Reflect.set(card, "getBoundingClientRect", () =>
        makeGridRect(row, column, height),
      );
    }
  },
  firstContentCards = async function firstContentCards(): Promise<{
    note: HTMLElement;
    sub: HTMLElement;
  }> {
    const note = await screen.findByRole("button", { name: "1917 · 1 leu" }),
      sub = screen.getByRole("button", { name: "Open grouping Sub" });
    return { note, sub };
  },
  mockManyNotesTree = function mockManyNotesTree(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        categoryNode({
          children: manyNotes(MANY_NOTES_COUNT),
          id: 10,
          name: "Summer",
        }),
      ],
      showcase_id: 1,
    });
  },
  collectShowcaseCards = function collectShowcaseCards(): HTMLElement[] {
    const cards = [
      ...document.querySelectorAll<HTMLElement>(
        ".showcase-screen .showcase-card, .showcase-screen .showcase-ghost-add",
      ),
    ];

    stubGridRects(cards, GRID_COLUMN_COUNT, { height: DEFAULT_CARD_HEIGHT });
    return cards;
  },
  stubViewportHeight = function stubViewportHeight(): void {
    Object.defineProperty(globalThis, "innerHeight", {
      configurable: true,
      value: VIEWPORT_HEIGHT,
    });
  },
  setupManyNotesView = async function setupManyNotesView(): Promise<
    HTMLElement[]
  > {
    mockManyNotesTree();
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findAllByRole("button", { name: /^1917 #\d+ · 1 leu$/ });
    const cards = collectShowcaseCards();

    stubViewportHeight();
    return cards;
  },
  openPreviewWithKey = async function openPreviewWithKey(
    card: LockedHTMLElement,
    keyChord: string,
  ): Promise<void> {
    act(() => {
      card.focus();
    });
    await userEvent.keyboard(keyChord);
    await waitFor(() => {
      expect(search()).toBe("?preview=400%3Afront");
    });
  },
  openDeepGrouping = async function openDeepGrouping(): Promise<HTMLElement> {
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await userEvent.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );
    const deep = await screen.findByRole("button", {
      name: "Open grouping Deep",
    });
    act(() => {
      deep.focus();
    });
    return deep;
  },
  openSummerAddDialog = async function openSummerAddDialog(
    note: LockedHTMLElement,
  ): Promise<void> {
    act(() => {
      note.focus();
    });
    const summer = screen.getByRole("region", { name: "Category Summer" });
    await userEvent.click(
      within(summer).getByRole("button", {
        name: "Add a note or placeholder",
      }),
    );
    await screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  openShowcaseNameAndPressDown = async function openShowcaseNameAndPressDown(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Rename showcase: My showcase" }),
    );
    const field = await screen.findByLabelText("Showcase name");
    act(() => {
      field.focus();
    });
    fireEvent.keyDown(field, { key: "ArrowDown" });
  },
  openShowcaseRename = async function openShowcaseRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.click(
      await screen.findByRole("button", {
        name: "Rename showcase: My showcase",
      }),
    );
    return screen.findByLabelText("Showcase name");
  },
  showcaseKeyboardInteractions = {
    firstContentCards,
    openDeepGrouping,
    openPreviewWithKey,
    openShowcaseNameAndPressDown,
    openShowcaseRename,
    openSummerAddDialog,
    setupManyNotesView,
  };

export default showcaseKeyboardInteractions;
