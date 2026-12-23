import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, vi } from "vitest";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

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
  stubGridRects = function stubGridRects(
    cards: readonly LockedElement[],
    columns: number,
    { height = DEFAULT_CARD_HEIGHT }: { readonly height?: number } = {},
  ): void {
    for (const [index, card] of cards.entries()) {
      const row = Math.floor(index / columns),
        column = index % columns;
      Reflect.set(
        card,
        "getBoundingClientRect",
        (): {
          bottom: number;
          height: number;
          left: number;
          right: number;
          toJSON: () => void;
          top: number;
          width: number;
          x: number;
          y: number;
        } => {
          const returnValue = {
            // A fabricated DOM rect is narrowed to the browser's type below.
            bottom: row * height + height,
            height,
            left: column * CARD_WIDTH,
            right: column * CARD_WIDTH + CARD_WIDTH,
            toJSON: (): void => {},
            top: row * height,
            width: CARD_WIDTH,
            x: column * CARD_WIDTH,
            y: row * height,
          };
          return returnValue;
        },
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
  setupManyNotesView = async function setupManyNotesView(): Promise<
    HTMLElement[]
  > {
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
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findAllByRole("button", { name: /^1917 #\d+ · 1 leu$/ });
    const cards = [
      ...document.querySelectorAll<HTMLElement>(
        ".showcase-screen .showcase-card, .showcase-screen .showcase-ghost-add",
      ),
    ];
    stubGridRects(cards, GRID_COLUMN_COUNT, { height: DEFAULT_CARD_HEIGHT });
    Object.defineProperty(globalThis, "innerHeight", {
      configurable: true,
      value: VIEWPORT_HEIGHT,
    });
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
