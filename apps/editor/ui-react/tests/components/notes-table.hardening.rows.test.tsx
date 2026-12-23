import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import hardeningSupport from "./notes-table.hardening.support";
import runWithSetupModule from "../support/run-with-setup";

const ROW_HEIGHT = 43,
  { CATALOG_ONLY_NOTE_ID, UNNAMED_NOTE_ID, note, renderTable, setupTest } =
    hardeningSupport,
  { getNotes } = apiModule,
  { makeImage } = fixturesModule;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getCollections: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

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

describe("notes table hardening: degenerate rows", () => {
  test("a note without a denomination still names itself in every control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(CATALOG_ONLY_NOTE_ID, {
            catalog_number: "Fr. 2300",
            denomination: "",
            images: [],
          }),
        ],
      });

      renderTable();

      await expect(
        screen.findByRole("checkbox", { name: "Select Fr. 2300" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Actions for Fr. 2300" }),
      ).toBeInTheDocument();
    });
  });

  test("a note with no name at all falls back to its id", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(UNNAMED_NOTE_ID, { catalog_number: "", denomination: "" }),
        ],
      });

      renderTable();

      await expect(
        screen.findByRole("checkbox", { name: "Select note 12" }),
      ).resolves.toBeInTheDocument();
    });
  });

  // An archive moved between machines can reference an image file that is no
  // Longer on disk. A broken-image glyph with its alt text spilling out of the
  // 56px cell is noise; the dash every other empty cell shows is the truth.
  test("a thumbnail that fails to load falls back to the empty-cell dash", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, {
            denomination: "AAAA",
            images: [
              makeImage({
                localPath: "/api/images/notes/1/front-thumbnail.webp",
                type: "front",
                variant: "thumbnail",
              }),
            ],
          }),
        ],
      });

      renderTable();

      const image = await screen.findByAltText("AAAA front");
      fireEvent.error(image);

      await waitFor(() => {
        expect(screen.queryByAltText("AAAA front")).not.toBeInTheDocument();
      });
    });
  });

  // The cell clips to one line, so the whole value has to survive somewhere:
  // The title carries it to the pointer.
  test("a long value keeps its full text in the cell's title", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const longDenomination =
        "1,000,000,000 Lei — provisional issue overprinted with a very long descriptive denomination";

      vi.mocked(getNotes).mockResolvedValue({
        notes: [note(1, { denomination: longDenomination })],
      });

      renderTable();

      {
        const cellText = await screen.findByText(longDenomination),
          cell = cellText.closest("td");

        expect(cell).toHaveAttribute("title", longDenomination);
      }
    });
  });
});
