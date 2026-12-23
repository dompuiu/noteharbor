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
  };

describe("sidebar collapsed identity", () => {
  test("collection and showcase rows show their note count under the glyph", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderSidebar(CATALOG_ROUTES.collection(1)),
        // Default (2), Archive (0), Summer (7), then Vienna, whose fixture carries
        // No count and so falls back to its initials. All notes, Import / Export
        // And the create actions stay plain icons.
        marks = [...container.querySelectorAll(".sidebar-link-mark")];

      expect(
        marks.map(
          (mark: { readonly textContent: string | null }) => mark.textContent,
        ),
      ).toStrictEqual(["2", "0", "7", "VI"]);

      // The mark is decoration: the link's accessible name stays the name.
      for (const mark of marks) {
        expect(mark).toHaveAttribute("aria-hidden", "true");
      }

      expect(screen.getByRole("link", { name: "Default" })).toBeInTheDocument();
    });
  });

  test("a row without a loaded count falls back to two-character initials", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getCollections).mockResolvedValue({
        collections: [
          withCollectionNoteCount({ id: 1, name: "Default" }),
          withCollectionNoteCount({ id: 2, name: "Summer Postcards" }, "4"),
        ],
      });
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
    });
  });

  test("a landed count from the table repaints the row's badge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      // A screen that owns a collection's notes reports its landed count back
      // Through the provider; the rail must repaint from that one row rather than
      // Keep the boot-time number.
      const user = userEvent.setup();

      render(
        <MemoryRouter initialEntries={[CATALOG_ROUTES.collection(1)]}>
          <SidebarProviders>
            <Sidebar pageFocusRef={createRef()} />
            <CountWriter />
          </SidebarProviders>
        </MemoryRouter>,
      );

      {
        const defaultRow = await screen.findByRole("link", { name: "Default" }),
          mark = (): Element | null =>
            defaultRow.querySelector(".sidebar-link-mark");

        expect(mark()).toHaveTextContent("2");

        await user.click(screen.getByRole("button", { name: "Report count" }));

        expect(mark()).toHaveTextContent(String(LANDED_NOTE_COUNT));
      }
    });
  });
});
