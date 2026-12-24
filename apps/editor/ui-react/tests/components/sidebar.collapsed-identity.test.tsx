import { type JSX, createRef } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "../../src/components/sidebar";
import runWithSetupModule from "../support/run-with-setup";
import sidebarSupport from "./sidebar.support";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      getCollections: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

const {
    CATALOG_ROUTES,
    LANDED_NOTE_COUNT,
    SidebarProviders,
    getCollections,
    renderSidebar,
    requireElement,
    setupTest,
    useCollections,
    withCollectionNoteCount,
  } = sidebarSupport,
  CountWriter = function CountWriter(): JSX.Element {
    const { setCollectionNoteCount } = useCollections();
    return (
      <button
        onClick={() => {
          setCollectionNoteCount(1, LANDED_NOTE_COUNT);
        }}
        type="button"
      >
        Report count
      </button>
    );
  },
  checkBadgeMarks = function checkBadgeMarks(
    marks: readonly LockedElement[],
  ): void {
    expect(
      marks.map(
        (mark: { readonly textContent: string | null }) => mark.textContent,
      ),
    ).toStrictEqual(["2", "0", "7", "VI"]);

    // The mark is decoration: the link's accessible name stays the name.
    for (const mark of marks) {
      expect(mark).toHaveAttribute("aria-hidden", "true");
    }
  },
  collectionBadgeScenario =
    async function collectionBadgeScenario(): Promise<void> {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // Default (2), Archive (0), Summer (7), then Vienna, whose fixture
        // Carries no count and so falls back to its initials.
        marks = [...container.querySelectorAll(".sidebar-link-mark")];

      checkBadgeMarks(marks);

      expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
    },
  mockInitialsCollections = function mockInitialsCollections(): void {
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        withCollectionNoteCount({ id: 1, name: "Default" }),
        withCollectionNoteCount({ id: 2, name: "Summer Postcards" }, "4"),
      ],
    });
  },
  initialsFallbackScenario =
    async function initialsFallbackScenario(): Promise<void> {
      mockInitialsCollections();
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        catalog = requireElement(
          container.querySelector(
            '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
          ),
        ),
        marks = [...catalog.querySelectorAll(".sidebar-link-mark")];

      expect(
        marks.map(
          (mark: { readonly textContent: string | null }) => mark.textContent,
        ),
      ).toStrictEqual(["DE", "SP"]);
    },
  renderCountSidebar = function renderCountSidebar(): void {
    render(
      <MemoryRouter initialEntries={[CATALOG_ROUTES.collection(1)]}>
        <SidebarProviders>
          <Sidebar pageFocusRef={createRef()} />
          <CountWriter />
        </SidebarProviders>
      </MemoryRouter>,
    );
  },
  landedCountScenario = async function landedCountScenario(): Promise<void> {
    // A screen that owns a collection's notes reports its landed count back
    // Through the provider; the rail must repaint from that one row.
    const user = userEvent.setup();

    renderCountSidebar();
    {
      const defaultRow = await screen.findByRole("link", { name: "Default" }),
        mark = (): Element | null =>
          defaultRow.querySelector(".sidebar-link-mark");

      expect(mark()).toHaveTextContent("2");

      await user.click(screen.getByRole("button", { name: "Report count" }));

      expect(mark()).toHaveTextContent(String(LANDED_NOTE_COUNT));
    }
  };

describe("sidebar collapsed identity", () => {
  test("collection and showcase rows show their note count under the glyph", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, collectionBadgeScenario);
  });

  test("a row without a loaded count falls back to two-character initials", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, initialsFallbackScenario);
  });

  test("a landed count from the table repaints the row's badge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, landedCountScenario);
  });
});
