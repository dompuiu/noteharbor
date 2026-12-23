import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import connectionModule from "../../src/lib/connection";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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

const { ROW_HEIGHT } = vi.hoisted(() => ({ ROW_HEIGHT: 43 })),
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  connectionError = function connectionError(
    message: string,
    reason: ApiTypes.ConnectionReason,
  ): Error & { reason: ApiTypes.ConnectionReason } {
    return Object.assign(new Error(message), { reason });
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

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  const { makeCollection, makeImage, makeNote } = fixturesModule,
    { chooseFilterField } = filterBarModule,
    { CollectionsProvider, useCollections } = collectionsModule,
    { getCollections, getNotes } = apiModule,
    { subscribeConnectionFailure } = connectionModule,
    CATALOG_ONLY_NOTE_ID = 7,
    UNNAMED_NOTE_ID = 12,
    LONG_CHIP_VALUE_LENGTH = 300,
    SLOW_TEST_TIMEOUT_MS = 10_000,
    note = function note(
      id: number,
      overrides: Readonly<Partial<DomainTypes.Note>> = {},
    ): DomainTypes.Note {
      return makeNote({
        denomination: `NOTE-${id}`,
        display_order: id,
        id,
        ...overrides,
      });
    },
    renderTable = function renderTable(): ReturnType<typeof render> {
      return render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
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
    // The shell's live connection state, surfaced the way App reads it.
    ConnectionProbe = function ConnectionProbe(): JSX.Element | undefined {
      const { connectionLostReason } = useCollections();
      if (connectionLostReason) {
        return <p>{`shell:${connectionLostReason}`}</p>;
      }
      return undefined;
    },
    renderTableInsideShell = function renderTableInsideShell(): ReturnType<
      typeof render
    > {
      return render(
        <CollectionsProvider>
          <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
            <NotesTable
              collection={makeCollection({ id: 1, name: "Test" })}
              collectionId={1}
              collections={[makeCollection({ id: 1, name: "Test" })]}
              collectionsError=""
              loadingCollections={false}
            />
            <ConnectionProbe />
          </MemoryRouter>
        </CollectionsProvider>,
      );
    },
    reportedConnectionFailures =
      async function reportedConnectionFailures(): Promise<
        readonly ApiTypes.ConnectionReason[]
      > {
        const reported: ApiTypes.ConnectionReason[] = [],
          unsubscribe = subscribeConnectionFailure((failure) => {
            reported.push(failure);
          });

        try {
          renderTable();

          await waitFor(() => {
            expect(
              screen.queryByText("Loading notes…"),
            ).not.toBeInTheDocument();
          });
        } finally {
          unsubscribe();
        }

        return reported;
      },
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      localStorage.clear();
      vi.mocked(getCollections).mockResolvedValue({
        collections: [makeCollection({ id: 1, name: "Test" })],
      });
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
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
    };

  describe("notes table hardening: a failed load", () => {
    test("names the failure and offers the one recovery instead of a bare error line", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockRejectedValue(new Error("Failed to fetch"));

        renderTable();

        await expect(
          screen.findByRole("heading", {
            name: "Couldn’t load this collection’s notes.",
          }),
        ).resolves.toBeInTheDocument();
        // The raw message stays visible: it is the only diagnostic a local user
        // Has when the server is the thing that is down.
        expect(screen.getByText("Failed to fetch")).toBeInTheDocument();
        expect(
          screen.getByText(
            "Your notes stay on this device and aren’t affected.",
          ),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
      });
    });

    test("the failure is announced, but the retry control is not part of the alert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockRejectedValue(new Error("Failed to fetch"));

        const { container } = renderTable(),
          panelHeading = requireElement(
            container.querySelector<HTMLElement>(".panel-heading"),
            "panel heading",
          ),
          alert = await screen.findByRole("alert");

        expect(alert).toHaveTextContent(
          "Couldn’t load this collection’s notes.",
        );
        expect(alert).not.toContainElement(
          screen.getByRole("button", { name: "Try again" }),
        );

        // The heading above the card holds while the body failed: the screen still
        // Names the collection it could not load.
        expect(within(panelHeading).getByRole("heading")).toHaveTextContent(
          "Test",
        );
      });
    });

    test("try again refetches the collection and puts the table back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        vi.mocked(getNotes)
          .mockRejectedValueOnce(new Error("Failed to fetch"))
          .mockResolvedValue({ notes: [note(1, { denomination: "AAAA" })] });

        renderTable();

        await screen.findByRole("button", { name: "Try again" });
        await user.click(screen.getByRole("button", { name: "Try again" }));

        await expect(screen.findByText("AAAA")).resolves.toBeInTheDocument();
        expect(getNotes).toHaveBeenCalledTimes(2);
        expect(
          screen.queryByRole("heading", {
            name: "Couldn’t load this collection’s notes.",
          }),
        ).not.toBeInTheDocument();
      });
    });

    test("a retry that fails again keeps the panel and its recovery", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        vi.mocked(getNotes)
          .mockRejectedValueOnce(new Error("Failed to fetch"))
          .mockRejectedValueOnce(new Error("Still offline"));

        renderTable();

        await user.click(
          await screen.findByRole("button", { name: "Try again" }),
        );

        await expect(
          screen.findByText("Still offline"),
        ).resolves.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Try again" }),
        ).toBeInTheDocument();
      });
    });

    test.each(["server", "database"] as const)(
      "a %s failure is left to the shell card instead of a second load panel",
      async (reason) => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const error = connectionError("Request failed.", reason);
          vi.mocked(getNotes).mockRejectedValue(error);

          {
            const reported = await reportedConnectionFailures();

            expect(reported).toStrictEqual([reason]);
            expect(
              screen.queryByRole("heading", {
                name: "Couldn’t load this collection’s notes.",
              }),
            ).not.toBeInTheDocument();
          }
        });
      },
    );

    test("a generic failure keeps the table's own panel", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const error = connectionError("The query failed.", "generic");
        vi.mocked(getNotes).mockRejectedValue(error);

        renderTable();

        await expect(
          screen.findByRole("heading", {
            name: "Couldn’t load this collection’s notes.",
          }),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("The query failed.")).toBeInTheDocument();
      });
    });

    test("a notes load that loses the server reaches the shell's live state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const error = connectionError("Request failed.", "server");
        vi.mocked(getNotes).mockRejectedValue(error);

        renderTableInsideShell();

        await expect(
          screen.findByText("shell:server"),
        ).resolves.toBeInTheDocument();
        expect(
          screen.queryByRole("heading", {
            name: "Couldn’t load this collection’s notes.",
          }),
        ).not.toBeInTheDocument();
      });
    });
  });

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

  describe("notes table hardening: a long filter chip", () => {
    test(
      "keeps the whole value in the chip's tooltip and still reads as a control",
      async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup(),
            longValue = `denomination ${"x".repeat(LONG_CHIP_VALUE_LENGTH)}`;
          vi.mocked(getNotes).mockResolvedValue({
            notes: [note(1, { denomination: "AAAA" })],
          });

          renderTable();

          await screen.findByText("AAAA");
          await chooseFilterField(user, "Denomination");
          await user.type(
            screen.getByRole("searchbox", { name: "Filter Denomination" }),
            String.raw`${longValue}{Enter}`,
          );

          // The chip clips to the rail, so the tooltip is the only place the whole
          // Value survives — and it must not lose the hint that the chip is a button.
          {
            const chip = screen.getByRole("button", {
              name: `Edit Denomination filter ${longValue}`,
            });

            expect(chip).toHaveAttribute(
              "title",
              `Edit Denomination filter: ${longValue}`,
            );
          }
        });
      },
      SLOW_TEST_TIMEOUT_MS,
    );
  });

  describe("notes table hardening: the result count", () => {
    test("announces the filtered count politely and counts one note in the singular", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockResolvedValue({
          notes: [note(1, { denomination: "AAAA" })],
        });

        renderTable();

        const summary = await screen.findByText(
          "Showing 1 of 1 note · sorted by # ascending",
        );

        expect(summary).toHaveAttribute("aria-live", "polite");
        expect(summary).toHaveAttribute("aria-atomic", "true");
      });
    });

    test("keeps the plural once the collection holds more than one note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getNotes).mockResolvedValue({
          notes: [note(1), note(2)],
        });

        renderTable();

        await expect(
          screen.findByText("Showing 2 of 2 notes · sorted by # ascending"),
        ).resolves.toBeInTheDocument();
      });
    });
  });
}
