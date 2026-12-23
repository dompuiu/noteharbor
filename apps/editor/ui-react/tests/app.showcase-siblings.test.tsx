import { MemoryRouter, useLocation } from "react-router-dom";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import domTypeGuards from "../src/lib/dom-guards";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";

// The sibling chip and Compare tray drive the real shell with the web API
// Mocked, following the other Showcase app tests. The server owns the sibling
// Key, so the tray's list is a mocked endpoint response.
vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      deleteShowcase: vi.fn(),
      duplicateNode: vi.fn(),
      getAllNotes: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNoteSiblings: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

const {
    getAllNotes,
    getCategories,
    getCollections,
    getHealth,
    getNoteSiblings,
    getShowcaseTree,
    getShowcases,
    updateNode,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  FRONT = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/front.jpg`,
      type: "front",
      variant: "thumbnail",
    });
    return returnValue;
  },
  BACK = (id: number): DomainTypes.ImageRecord => {
    const returnValue = makeImage({
      localPath: `/api/images/notes/${id}/back.jpg`,
      type: "back",
      variant: "thumbnail",
    });
    return returnValue;
  },
  CURRENT_NOTE_ID = 101,
  OWNED_SIBLING_ID = 201,
  IN_SHOWCASE_SIBLING_ID = 202,
  SEEN_SIBLING_ID = 203,
  CURRENT_NOTE_NODE_ID = 30,
  IN_SHOWCASE_SIBLING_NODE_ID = 31,
  OTHER_NOTE_ID = 150,
  SIBLING_COUNT = 3,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22a",
      collection_id: 1,
      denomination: "1 leu",
      grade: "66 EPQ",
      grading_company: "PMG",
      id,
      images: [FRONT(id)],
      issue_date: "1917",
      owned: true,
      serial: "A.1",
      updated_at: `rev-${id}`,
      ...overrides,
    });
  },
  CURRENT = note(CURRENT_NOTE_ID, {
    images: [FRONT(CURRENT_NOTE_ID), BACK(CURRENT_NOTE_ID)],
  }),
  OWNED_SIBLING = note(OWNED_SIBLING_ID, {
    catalog_number: "23b",
    collection_id: 2,
    denomination: "2 lei",
    grade: "67 EPQ",
    images: [FRONT(OWNED_SIBLING_ID), BACK(OWNED_SIBLING_ID)],
    issue_date: "1919",
    owned: true,
    serial: "B.2",
    tags: [{ id: 1, name: "rare" }],
  }),
  IN_SHOWCASE_SIBLING = note(IN_SHOWCASE_SIBLING_ID, {
    catalog_number: "24c",
    collection_id: 1,
    denomination: "5 lei",
    grade: "65 EPQ",
    issue_date: "1920",
    owned: true,
    serial: "C.3",
  }),
  SEEN_SIBLING = note(SEEN_SIBLING_ID, {
    catalog_number: "25d",
    collection_id: 2,
    denomination: "10 lei",
    grade: "64",
    issue_date: "1921",
    owned: false,
    serial: "D.4",
  }),
  noteNode = function noteNode(
    id: number,
    theNote: DomainTypes.Note,
    {
      position = 1,
      siblingCount,
    }: { readonly position?: number; readonly siblingCount?: number } = {},
  ): DomainTypes.ShowcaseNode {
    let value: { sibling_count?: number } = {};
    if (siblingCount !== undefined) {
      value = { sibling_count: siblingCount };
    }
    return makeShowcaseNode({
      id,
      node_type: "note",
      note: theNote,
      note_id: theNote.id,
      parent_node_id: 10,
      position,
      ...value,
    });
  },
  categoryNode = function categoryNode(
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      children,
      id: 10,
      name: "Summer",
      node_type: "category",
    });
  },
  siblingTree = function siblingTree(
    count = SIBLING_COUNT,
  ): readonly DomainTypes.ShowcaseNode[] {
    return [
      categoryNode([
        noteNode(CURRENT_NOTE_NODE_ID, CURRENT, { siblingCount: count }),
        noteNode(IN_SHOWCASE_SIBLING_NODE_ID, IN_SHOWCASE_SIBLING, {
          position: 2,
          siblingCount: 0,
        }),
      ]),
    ];
  },
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <span data-testid="hash">{location.hash}</span>;
  },
  ShowcaseTestApp = function ShowcaseTestApp(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <LocationProbe />
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <ShowcaseTestApp />
      </MemoryRouter>,
    );
  },
  openShowcase = async function openShowcase(
    tree: readonly DomainTypes.ShowcaseNode[] = siblingTree(),
  ): Promise<ReturnType<typeof render>> {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: tree,
      showcase_id: 1,
    });
    const result = renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("heading", { name: "Summer" });
    return result;
  },
  chip = function chip(): HTMLElement {
    return screen.getByRole("button", { name: /^Show 3 sibling notes/ });
  },
  cardButton = function cardButton(): HTMLElement {
    return screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
  },
  openTray = async function openTray(): Promise<{
    tray: HTMLElement;
    user: UserEvent;
  }> {
    await openShowcase();
    const user = userEvent.setup();
    await user.click(chip());
    return {
      tray: await screen.findByRole("dialog", {
        name: "Pick 22a · 1917 · 1 leu",
      }),
      user,
    };
  },
  firstAvailableSibling = function firstAvailableSibling(
    tray: LockedHTMLElement,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
      name: "Select Pick 23b · 1919 · 2 lei",
    });
  },
  waitForFirstSiblingFocus = async function waitForFirstSiblingFocus(
    tray: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(firstAvailableSibling(tray)).toHaveFocus();
    });
  },
  pressKeyAndExpectFocus = async function pressKeyAndExpectFocus(
    user: ReturnType<typeof userEvent.setup>,
    key: string,
    element: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard(key);

    expect(element).toHaveFocus();
  },
  expectSelectedSiblingWalk = async function expectSelectedSiblingWalk(
    tray: LockedHTMLElement,
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const picked = within(domTypeGuards.requireHTMLElement(tray)).getByRole(
      "button",
      {
        name: "Pick 23b · 1919 · 2 lei selected",
      },
    );

    expect(picked).toHaveFocus();

    await user.keyboard("{ArrowRight}");

    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
        name: "Select Pick 25d · 1921 · 10 lei",
      }),
    ).toHaveFocus();

    await user.keyboard("{ArrowLeft}");

    expect(picked).toHaveFocus();
  },
  selectFirstSiblingAndFocusReplace =
    async function selectFirstSiblingAndFocusReplace(
      tray: LockedHTMLElement,
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<HTMLElement> {
      const replace = within(domTypeGuards.requireHTMLElement(tray)).getByRole(
        "button",
        {
          name: "Replace note",
        },
      );

      await waitForFirstSiblingFocus(tray);

      expect(replace).toBeDisabled();

      await user.keyboard("{Enter}");

      expect(replace).toBeEnabled();

      await waitFor(() => {
        expect(replace).toHaveFocus();
      });
      return replace;
    },
  expectSiblingErrorRetryFlow = async function expectSiblingErrorRetryFlow(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const tray = await screen.findByRole("dialog", {
      name: "Pick 22a · 1917 · 1 leu",
    });

    await expect(
      within(tray).findByText("Siblings are offline."),
    ).resolves.toBeInTheDocument();

    await user.click(within(tray).getByRole("button", { name: "Try again" }));

    await waitForFirstSiblingFocus(tray);
  },
  previewCounter = function previewCounter(): HTMLElement {
    return screen.getByRole("spinbutton", { name: "Image position" });
  },
  previewAnnouncer = function previewAnnouncer(): Element | null {
    return document.querySelector(".image-popover-announcer[role='status']");
  },
  expectPreviewPosition = function expectPreviewPosition(
    position: string,
  ): void {
    expect(previewCounter()).toHaveAttribute("aria-valuenow", position);
  },
  expectPreviewAnnouncer = function expectPreviewAnnouncer(text: string): void {
    expect(previewAnnouncer()).toHaveTextContent(text);
  },
  clickPreviewButton = async function clickPreviewButton(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  advanceAndRetreatSiblingPreview =
    async function advanceAndRetreatSiblingPreview(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      expectPreviewPosition("1");
      await clickPreviewButton(user, "Show next image");
      expectPreviewPosition("2");

      expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      expectPreviewAnnouncer("Back");
      await clickPreviewButton(user, "Show previous image");
      expectPreviewPosition("1");
      expectPreviewAnnouncer("Front");
      await clickPreviewButton(user, "Back");
      expectPreviewPosition("2");
    },
  jumpSiblingPreviewToBackImage = async function jumpSiblingPreviewToBackImage(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(previewCounter());
    await user.type(screen.getByLabelText("Image position"), "4{Enter}");
    expectPreviewPosition("4");
    await clickPreviewButton(user, "Show next image");
    expectPreviewPosition("1");
  },
  pressTabAndExpectFocus = async function pressTabAndExpectFocus(
    user: ReturnType<typeof userEvent.setup>,
    element: LockedHTMLElement,
  ): Promise<void> {
    await user.tab();

    expect(element).toHaveFocus();
  },
  pressEscapeAndExpectChipFocus = async function pressEscapeAndExpectChipFocus(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(chip()).toHaveFocus();
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Alpha" }),
        makeCollection({ id: 2, name: "Beta" }),
      ],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({
          catalog_entry_count: 2,
          entry_count: 2,
          id: 1,
          name: "My showcase",
          note_count: 2,
          owned_count: 2,
        }),
      ],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [CURRENT] });
    vi.mocked(getNoteSiblings).mockResolvedValue([
      OWNED_SIBLING,
      IN_SHOWCASE_SIBLING,
      SEEN_SIBLING,
    ]);
    vi.mocked(updateNode).mockImplementation(async (id, payload) => {
      await Promise.resolve();
      const returnValue = {
        node: noteNode(
          id,
          [CURRENT, OWNED_SIBLING, IN_SHOWCASE_SIBLING, SEEN_SIBLING].find(
            (entry) => entry.id === payload.note_id,
          ) ?? CURRENT,
          { siblingCount: SIBLING_COUNT },
        ),
      };
      return returnValue;
    });
  },
  registerCompareTrayTailTests = function registerCompareTrayTailTests(): void {
    test("replaces in place with the selected sibling and undoes it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await user.click(
          within(tray).getByRole("button", {
            name: "Select Pick 23b · 1919 · 2 lei",
          }),
        );
        await user.click(
          within(tray).getByRole("button", { name: "Replace note" }),
        );

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
            note_id: 201,
          });
        });

        await expect(
          screen.findByRole("button", { name: "Pick 23b · 1919 · 2 lei" }),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByText(
            "Replaced Pick 22a · 1917 · 1 leu with Pick 23b · 1919 · 2 lei.",
          ),
        ).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Undo" }));

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
            note_id: 101,
          });
        });
      });
    });

    test("browse all notes closes the tray and opens the existing picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await user.click(
          within(tray).getByRole("button", { name: "Browse all notes…" }),
        );

        expect(
          screen.queryByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
        ).not.toBeInTheDocument();
        await expect(
          screen.findByRole("heading", {
            name: "Replace “Pick 22a · 1917 · 1 leu” with a note",
          }),
        ).resolves.toBeInTheDocument();
      });
    });

    test("the item menu keeps Replace with a note… and adds Siblings (3)…", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await openShowcase();

        await user.click(
          screen.getByRole("button", {
            name: "Actions for 1 leu Pick 22a 1917",
          }),
        );
        {
          const menu = screen.getByRole("menu", {
            name: "Actions for 1 leu Pick 22a 1917",
          });

          expect(
            within(menu).getByRole("menuitem", {
              name: "Replace with a note…",
            }),
          ).toBeInTheDocument();

          await user.click(
            within(menu).getByRole("menuitem", { name: "Siblings (3)…" }),
          );
        }

        await expect(
          screen.findByRole("dialog", { name: "Pick 22a · 1917 · 1 leu" }),
        ).resolves.toBeInTheDocument();
      });
    });

    test("shows an inline error and retries the sibling fetch", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNoteSiblings).mockRejectedValueOnce(
          new Error("Siblings are offline."),
        );
        await openShowcase();
        const user = userEvent.setup();

        await user.click(chip());
        await expectSiblingErrorRetryFlow(user);

        expect(getNoteSiblings).toHaveBeenCalledTimes(2);
      });
    });

    test("all siblings already in the showcase leaves focus on the tray", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNoteSiblings).mockResolvedValue([IN_SHOWCASE_SIBLING]);

        const { tray } = await openTray();

        await waitFor(() => {
          expect(
            within(tray).getByRole("button", {
              name: "Pick 24c · 1920 · 5 lei is in this showcase",
            }),
          ).toBeDisabled();
        });

        expect(tray).toHaveFocus();
      });
    });

    test("enter on the pinned note opens its preview and returns focus to it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          });

        await waitForFirstSiblingFocus(tray);
        await user.keyboard("{ArrowLeft}");

        expect(currentPhoto).toHaveFocus();

        await user.keyboard("{Enter}");

        await expect(
          screen.findByRole("group", { name: "Image side" }),
        ).resolves.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Close preview" }));

        await waitFor(() => {
          expect(currentPhoto).toHaveFocus();
        });
      });
    });

    test("a sibling photo opens the image popover and returns focus on close", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          photo = within(tray).getByRole("button", {
            name: "View images of Pick 23b · 1919 · 2 lei",
          });

        await user.click(photo);

        await expect(
          screen.findByRole("dialog", { name: "2 lei, Pick 23b, 1919" }),
        ).resolves.toBeInTheDocument();
        // The tray spans collections, so the popover names the sibling's own.
        expect(
          screen
            .getByRole("dialog", { name: "2 lei, Pick 23b, 1919" })
            .querySelector(".image-popover-collection-name"),
        ).toHaveTextContent("Beta");

        await user.click(screen.getByRole("button", { name: "Close preview" }));

        await waitFor(() => {
          expect(photo).toHaveFocus();
        });
      });
    });

    test("a sibling preview steps, switches sides, and jumps across the sibling images", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          photo = within(tray).getByRole("button", {
            name: "View images of Pick 23b · 1919 · 2 lei",
          });

        await user.click(photo);
        await screen.findByRole("dialog", { name: "2 lei, Pick 23b, 1919" });
        await advanceAndRetreatSiblingPreview(user);
        await jumpSiblingPreviewToBackImage(user);

        expectPreviewAnnouncer("Front");
      });
    });

    test("tab visits Item actions, then Show back, then the chip and ownership", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await openShowcase();
        const user = userEvent.setup(),
          card = cardButton();

        act(() => {
          card.focus();
        });
        await pressTabAndExpectFocus(
          user,
          screen.getByRole("button", {
            name: "Actions for 1 leu Pick 22a 1917",
          }),
        );
        await pressTabAndExpectFocus(
          user,
          screen.getByRole("button", { name: "Show back" }),
        );
        await pressTabAndExpectFocus(user, chip());
        await pressTabAndExpectFocus(
          user,
          screen.getByRole("button", {
            name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
          }),
        );
      });
    });

    test("esc, Cancel, and the backdrop close the tray and return focus to the chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await pressEscapeAndExpectChipFocus(user);
        await user.click(chip());
        await user.click(
          within(screen.getByRole("dialog")).getByRole("button", {
            name: "Cancel",
          }),
        );
        await waitFor(() => {
          expect(chip()).toHaveFocus();
        });

        await user.click(chip());
        fireEvent.click(
          requireElement(document.querySelector(".showcase-tray-backdrop")),
        );
        await waitFor(() => {
          expect(chip()).toHaveFocus();
        });

        expect(tray).not.toBeInTheDocument();
      });
    });
  };

describe("the sibling chip", () => {
  test("reads 3 siblings and sits outside the card's primary button", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase();

      expect(chip()).toHaveTextContent("3 siblings");
      expect(cardButton()).not.toContainElement(chip());
    });
  });

  test("reads 1 sibling in the singular", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase(siblingTree(1));

      expect(
        screen.getByRole("button", { name: /^Show 1 sibling note/ }),
      ).toHaveTextContent("1 sibling");
    });
  });

  test("is absent when the count is zero or missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const currentNoteNode = noteNode(CURRENT_NOTE_NODE_ID, CURRENT, {
          siblingCount: 0,
        }),
        otherNoteNode = noteNode(
          IN_SHOWCASE_SIBLING_NODE_ID,
          note(OTHER_NOTE_ID),
          {
            position: 2,
          },
        );

      await openShowcase([categoryNode([currentNoteNode, otherNoteNode])]);

      expect(
        screen.queryByRole("button", { name: /sibling notes? with the same/ }),
      ).not.toBeInTheDocument();
    });
  });
});

describe("the compare tray", () => {
  test("opens from the chip with the current note and fresh siblings", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray();

      expect(getNoteSiblings).toHaveBeenCalledWith(CURRENT_NOTE_ID);
      expect(
        within(tray).getByText(
          "3 siblings · 2 available · 1 already in this showcase",
        ),
      ).toBeInTheDocument();
      expect(within(tray).getAllByText("Alpha").length).toBeGreaterThan(0);
      expect(within(tray).getByText("A.1")).toBeInTheDocument();
      expect(within(tray).getByText("66 EPQ PMG")).toBeInTheDocument();
    });
  });

  test("lists the current note and the available sibling choices", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray();

      expect(within(tray).getByText("Current note")).toBeInTheDocument();
      expect(
        within(tray).getByRole("button", {
          name: "Select Pick 23b · 1919 · 2 lei",
        }),
      ).toBeInTheDocument();
      expect(
        within(tray).getByRole("button", {
          name: "Select Pick 25d · 1921 · 10 lei",
        }),
      ).toBeInTheDocument();
    });
  });

  test("the header count comes from the fetched list, not the tree", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNoteSiblings).mockResolvedValue([
        OWNED_SIBLING,
        SEEN_SIBLING,
      ]);

      const { tray } = await openTray();

      expect(
        within(tray).getByText("2 siblings · 2 available"),
      ).toBeInTheDocument();
    });
  });

  test("marks a sibling already in this showcase and disables it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray } = await openTray(),
        here = within(tray).getByRole("button", {
          name: "Pick 24c · 1920 · 5 lei is in this showcase",
        });

      expect(here).toBeDisabled();
      expect(here).toHaveTextContent("In this showcase");
    });
  });

  describe("keyboard selection in the compare tray", () => {
    test("opens with focus on the first available sibling", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray } = await openTray();

        await waitForFirstSiblingFocus(tray);
      });
    });

    test("arrows walk the available siblings, skip in-showcase cards, and reach the pinned note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          owned = within(tray).getByRole("button", {
            name: "Select Pick 23b · 1919 · 2 lei",
          }),
          seen = within(tray).getByRole("button", {
            name: "Select Pick 25d · 1921 · 10 lei",
          }),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          });

        await waitFor(() => {
          expect(owned).toHaveFocus();
        });

        // The in-showcase sibling sits between these two and is not a stop.
        await pressKeyAndExpectFocus(user, "{ArrowRight}", seen);
        await pressKeyAndExpectFocus(user, "{j}", seen);
        await pressKeyAndExpectFocus(user, "{ArrowLeft}", owned);
        // Left from the first sibling reaches the pinned Note for comparison.
        await pressKeyAndExpectFocus(user, "{k}", currentPhoto);
        await pressKeyAndExpectFocus(user, "{End}", seen);
        await pressKeyAndExpectFocus(user, "{Home}", currentPhoto);
      });
    });

    test("arrows enter the filmstrip from the footer at the walking end", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          cancel = within(tray).getByRole("button", { name: "Cancel" }),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          }),
          last = within(tray).getByRole("button", {
            name: "Select Pick 25d · 1921 · 10 lei",
          });

        await waitForFirstSiblingFocus(tray);

        act(() => {
          cancel.focus();
        });
        await user.keyboard("{ArrowLeft}");

        expect(last).toHaveFocus();

        act(() => {
          cancel.focus();
        });
        await user.keyboard("{ArrowDown}");

        expect(currentPhoto).toHaveFocus();
      });
    });

    test("enter selects the focused sibling, then Replace note commits it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = await selectFirstSiblingAndFocusReplace(tray, user);

        // Arrows from the footer return to the selected card without losing the
        // Pick, then keep walking from there.
        await user.keyboard("{ArrowRight}");
        await expectSelectedSiblingWalk(tray, user);
        await user.keyboard("{Enter}");

        expect(replace).toBeEnabled();

        await waitFor(() => {
          expect(replace).toHaveFocus();
        });
        await user.keyboard("{Enter}");

        await waitFor(() => {
          expect(updateNode).toHaveBeenCalledWith(CURRENT_NOTE_NODE_ID, {
            note_id: 201,
          });
        });
      });
    });

    test("space selects the focused sibling too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          replace = within(tray).getByRole("button", { name: "Replace note" });

        await waitForFirstSiblingFocus(tray);

        await user.keyboard(" ");

        expect(replace).toBeEnabled();

        await waitFor(() => {
          expect(replace).toHaveFocus();
        });
      });
    });
  });

  registerCompareTrayTailTests();
});
