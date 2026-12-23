import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

// A configurable virtualizer: tests that need an off-screen match shrink the
// Window, and every scroll request is recorded so the align contract is
// Visible.
const {
    virtualizerCalls,
    ROW_HEIGHT,
    THIRD_NOTE_ID,
    FOURTH_NOTE_ID,
    FIFTH_NOTE_ID,
    EXPECTED_MATCH_MARK_COUNT,
    OFFSCREEN_MATCH_INDEX,
  } = vi.hoisted(() => {
    const virtualizerCalls: {
        scrollToIndex: (
          index: number,
          options?: { readonly align?: string },
        ) => void;
        windowed: number[] | undefined;
      } = {
        scrollToIndex:
          vi.fn<
            (index: number, options?: { readonly align?: string }) => void
          >(),
        windowed: undefined,
      },
      THIRD_NOTE_ID = 3,
      FOURTH_NOTE_ID = 4,
      FIFTH_NOTE_ID = 5,
      EXPECTED_MATCH_MARK_COUNT = 6,
      OFFSCREEN_MATCH_INDEX = 99;
    return {
      EXPECTED_MATCH_MARK_COUNT,
      FIFTH_NOTE_ID,
      FOURTH_NOTE_ID,
      OFFSCREEN_MATCH_INDEX,
      ROW_HEIGHT: 43,
      THIRD_NOTE_ID,
      virtualizerCalls,
    };
  }),
  HashProbe = function HashProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    text: string,
  ): HTMLElement {
    const row = [
      ...container.querySelectorAll<HTMLElement>(
        ":scope tbody tr.table-row-link",
      ),
    ].find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(text),
    );

    if (!row) {
      throw new Error(`missing table row: ${text}`);
    }

    return row;
  },
  findBar = function findBar(): HTMLElement {
    return screen.getByRole("search", { name: "Find in this view" });
  },
  findInput = function findInput(): HTMLElement {
    return screen.getByRole("searchbox", { name: "Find notes in this view" });
  },
  currentFindRow = function currentFindRow(
    container: LockedHTMLElement,
  ): HTMLElement | null {
    return container.querySelector<HTMLElement>(
      ":scope tbody tr.table-row-link--find-current",
    );
  },
  closeFindWithEscape = async function closeFindWithEscape(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(
        screen.queryByRole("search", { name: "Find in this view" }),
      ).toBeNull();
    });
  },
  filterField = (): HTMLElement | null =>
    screen.queryByRole("searchbox", { name: /^Filter / });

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
      scrollToIndex: (
        index: number,
        options?: { readonly align?: string },
      ) => void;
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
        scrollToIndex: (
          index: number,
          options?: { readonly align?: string },
        ) => void;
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
            const indices =
              virtualizerCalls.windowed ??
              Array.from({ length: count }, (_, index) => index);

            return indices
              .filter((index) => index < count)
              .map((index) => {
                const returnValue = {
                  end: (index + 1) * ROW_HEIGHT,
                  index,
                  key: index,
                  size: ROW_HEIGHT,
                  start: index * ROW_HEIGHT,
                };
                return returnValue;
              });
          },
          measureElement: (): void => {},
          scrollToIndex: (
            index: number,
            options?: { readonly align?: string },
          ): void => {
            virtualizerCalls.scrollToIndex(index, options);
          },
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

{
  class FakeResizeObserver {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  }

  const { makeCollection, makeNote } = fixturesModule,
    { chooseFilterField } = filterBarModule,
    { getNotes } = apiModule,
    ENTER_KEY = "{Enter}",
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
          <HashProbe />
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
    openFind = async function openFind(user: UserEvent): Promise<HTMLElement> {
      await user.keyboard("{Control>}f{/Control}");

      await waitFor(() => {
        expect(findInput()).toHaveFocus();
      });
      return findInput();
    },
    typeFind = async function typeFind(user: UserEvent): Promise<HTMLElement> {
      const input = findInput();
      await user.clear(input);
      await user.type(input, "2300");
      return input;
    },
    expectFindCount = async function expectFindCount(
      text: string,
    ): Promise<void> {
      await waitFor(() => {
        expect(within(findBar()).getByText(text)).toBeInTheDocument();
      });
    },
    commitChip = async function commitChip(
      user: UserEvent,
      label: string,
      value: string,
    ): Promise<void> {
      await chooseFilterField(user, label);
      await user.type(
        screen.getByRole("searchbox", { name: `Filter ${label}` }),
        `${value}${ENTER_KEY}`,
      );
    },
    renderFindTable = async function renderFindTable(): Promise<HTMLElement> {
      const { container } = renderTable();
      await screen.findByText("Fr. 2,300 Alpha");
      return container;
    },
    openFindAndType = async function openFindAndType(
      user: UserEvent,
      value: string,
    ): Promise<HTMLElement> {
      const input = await openFind(user);
      await user.type(input, value);
      return input;
    },
    expectFindPosition = function expectFindPosition(
      position: string,
      rowText: string,
      container: LockedHTMLElement,
    ): void {
      expect(within(findBar()).getByText(position)).toBeInTheDocument();
      expect(currentFindRow(container)?.textContent).toContain(rowText);
    },
    expectNoMatchesInView =
      async function expectNoMatchesInView(): Promise<void> {
        await waitFor(() => {
          expect(
            within(findBar()).getByText("No matches in this view"),
          ).toBeInTheDocument();
        });
      },
    renderFindLayout = async function renderFindLayout(): Promise<{
      container: HTMLElement;
      rail: Element;
      viewport: Element;
    }> {
      const { container } = renderTable();
      await screen.findByText("Fr. 2,300 Alpha");
      {
        const rail = container.querySelector(".table-rail"),
          viewport = container.querySelector(".table-viewport");
        if (!rail || !viewport) {
          throw new Error("missing table rail or viewport");
        }
        return { container, rail, viewport };
      }
    },
    expectFindOverlayPlacement = function expectFindOverlayPlacement(
      viewport: LockedElement,
      rail: LockedElement,
    ): void {
      const bar = findBar();

      expect(viewport.contains(bar)).toBe(true);
      expect(rail.contains(bar)).toBe(false);
    },
    exerciseFloatingFindOverlay = async function exerciseFloatingFindOverlay(
      user: UserEvent,
    ): Promise<void> {
      const { rail, viewport } = await renderFindLayout();

      expect(filterField()).not.toBeNull();

      await openFind(user);
      expectFindOverlayPlacement(viewport, rail);

      expect(filterField()).not.toBeNull();

      await closeFindWithEscape(user);

      expect(filterField()).not.toBeNull();
    },
    exerciseEnterStepping = async function exerciseEnterStepping(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      const input = await typeFind(user);

      await expectFindCount("1 of 3");

      await user.type(input, "{Enter}");

      expectFindPosition("2 of 3", "Fr. 2,300 Gamma", container);

      await user.type(input, "{Enter}");

      expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);

      await user.type(input, "{Enter}");

      expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);

      await user.type(input, "{Shift>}{Enter}{/Shift}");
    },
    exerciseF3Stepping = async function exerciseF3Stepping(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      const input = await openFindAndType(user, "2300");

      await expectFindCount("1 of 3");

      await user.keyboard("{F3}");

      expect(within(findBar()).getByText("2 of 3")).toBeInTheDocument();
      expect(input).toHaveFocus();
      expect(currentFindRow(container)?.textContent).toContain(
        "Fr. 2,300 Gamma",
      );
    },
    exerciseF3WrapAround = async function exerciseF3WrapAround(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      await user.keyboard("{Shift>}{F3}{/Shift}");

      expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);

      // Both directions wrap.
      await user.keyboard("{Shift>}{F3}{/Shift}");

      expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);

      await user.keyboard("{F3}");

      expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);
    },
    exerciseFindEscape = async function exerciseFindEscape(
      user: UserEvent,
    ): Promise<void> {
      const input = await typeFind(user);

      await expectFindCount("1 of 3");

      await user.type(input, "{Enter}");

      expect(within(findBar()).getByText("2 of 3")).toBeInTheDocument();

      await user.type(input, "{Escape}");
    },
    filterToNoMatches = async function filterToNoMatches(
      user: UserEvent,
    ): Promise<void> {
      renderTable();
      await screen.findByText("Fr. 2,300 Alpha");
      await commitChip(user, "Company", "PMG");
      await waitFor(() => {
        expect(screen.queryByText("Fr. 500 Beta")).not.toBeInTheDocument();
      });
      await openFindAndType(user, "Omega");
      await expectNoMatchesInView();
    },
    exerciseFindKeepsFiltersAndSort =
      async function exerciseFindKeepsFiltersAndSort(
        user: UserEvent,
        container: LockedHTMLElement,
      ): Promise<void> {
        await commitChip(user, "Company", "PMG");
        await user.click(screen.getByRole("button", { name: "Denomination" }));
        const hashBefore = screen.getByTestId("hash").textContent,
          sortedHeader = container.querySelector('th[aria-sort="ascending"]');
        await user.click(
          within(rowFor(container, "Fr. 2,300 Alpha")).getByRole("checkbox"),
        );
        await openFindAndType(user, "2300");
        await expectFindCount("1 of 2");

        expect(
          screen.getByRole("button", { name: "Edit Company filter PMG" }),
        ).toBeInTheDocument();
        expect(container.querySelector('th[aria-sort="ascending"]')).toBe(
          sortedHeader,
        );
        expect(
          within(rowFor(container, "Fr. 2,300 Alpha")).getByRole("checkbox"),
        ).toBeChecked();
        expect(screen.getByTestId("hash").textContent).toBe(hashBefore);
      },
    exerciseFallbackClearsView = async function exerciseFallbackClearsView(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      // PCGS keeps Beta and Omega, so Gamma is hidden by the view.
      await commitChip(user, "Company", "PCGS");
      await openFindAndType(user, "Gamma");
      await expectFindCount("No matches in this view");
      await user.click(
        screen.getByRole("button", { name: "Search all notes" }),
      );
      await expectFindCount("1 of 1");

      expect(findInput()).toHaveValue("Gamma");
      expect(currentFindRow(container)?.textContent).toContain(
        "Fr. 2,300 Gamma",
      );
    },
    exerciseMergedMarks = async function exerciseMergedMarks(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      await commitChip(user, "Company", "PMG");
      await openFindAndType(user, "2300");
      await expectFindCount("1 of 2");
      const marks = [
        ...(currentFindRow(container)?.querySelectorAll("mark") ?? []),
      ].map((mark: LockedElement) => mark.textContent);

      expect(marks).toContain("PMG");
      expect(marks).toContain("2300");
    },
    notes = [
      note(1, {
        catalog_number: "Fr. 2300",
        denomination: "Fr. 2,300 Alpha",
        grading_company: "PMG",
        serial: "SER-1",
      }),
      note(2, {
        catalog_number: "Fr. 500",
        denomination: "Fr. 500 Beta",
        grading_company: "PCGS",
        serial: "SER-2",
      }),
      note(THIRD_NOTE_ID, {
        catalog_number: "Fr. 2300",
        denomination: "Fr. 2,300 Gamma",
        grading_company: "PMG",
        serial: "SER-3",
      }),
      note(FOURTH_NOTE_ID, {
        catalog_number: "Fr. 100",
        denomination: "PMG Delta",
        grading_company: "PMG",
        serial: "HIDDEN-9",
      }),
      note(FIFTH_NOTE_ID, {
        catalog_number: "Fr. 2300",
        denomination: "Fr. 2,300 Omega",
        grading_company: "PCGS",
        serial: "SER-5",
      }),
    ],
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      virtualizerCalls.windowed = undefined;
      localStorage.clear();
      history.replaceState(undefined, "", "/");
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
      vi.mocked(getNotes).mockResolvedValue({ notes });
    };

  test("find floats over the view and leaves the field in place", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await exerciseFloatingFindOverlay(user);
    });
  });

  {
    const registerFindGroupA = function registerFindGroupA(): void {
        test("ctrl/cmd+F opens an empty find bar and focuses its input", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");
              await openFind(user);

              expect(findInput()).toHaveValue("");
              expect(
                within(findBar()).getByText("Type to find"),
              ).toBeInTheDocument();
              // An empty query is idle: no marks and no cursor over the rows.
              expect(
                container.querySelectorAll(":scope tbody mark"),
              ).toHaveLength(0);
              expect(currentFindRow(container)).toBeNull();
            }
          });
        });

        test("the rail's Find button opens the bar too", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await user.click(
              screen.getByRole("button", { name: "Find in this view" }),
            );

            await waitFor(() => {
              expect(findInput()).toHaveFocus();
            });
          });
        });

        test("counts notes, marks every match and tints the current one", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await openFind(user);
            await user.type(findInput(), "2300");

            await expectFindCount("1 of 3");

            expect(
              container.querySelector(".table-footer-summary")?.textContent,
            ).toContain("Find 1 of 3");
            // Three matching rows, each marking the term in both the catalog number
            // (literally) and the denomination (as its normalised `2,300` spelling).
            expect(
              container.querySelectorAll(":scope tbody tr.table-row-link mark"),
            ).toHaveLength(EXPECTED_MATCH_MARK_COUNT);
            expect(currentFindRow(container)?.textContent).toContain(
              "Fr. 2,300 Alpha",
            );
            expect(currentFindRow(container)).toHaveAttribute(
              "aria-current",
              "true",
            );
            // A mounted match is revealed in place, not by asking the virtualizer.
            expect(virtualizerCalls.scrollToIndex).not.toHaveBeenCalled();
          });
        });

        test("the Enter and shift+Enter keys step and wrap the current match", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await openFind(user);
            await exerciseEnterStepping(user, container);
            expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);
          });
        });

        test("the F3 and shift+F3 keys step matches while the input keeps focus", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await exerciseF3Stepping(user, container);
            await exerciseF3WrapAround(user, container);
          });
        });

        test("one match keeps the arrows disabled", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await openFind(user);
            await user.type(findInput(), "Omega");

            await expectFindCount("1 of 1");

            expect(
              screen.getByRole("button", { name: "Previous match" }),
            ).toBeDisabled();
            expect(
              screen.getByRole("button", { name: "Next match" }),
            ).toBeDisabled();
          });
        });

        test("centers a match that is outside the virtualized window", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            virtualizerCalls.windowed = Array.from(
              { length: 10 },
              (_, index) => index,
            );
            vi.mocked(getNotes).mockResolvedValue({
              notes: Array.from({ length: 120 }, (_, index) =>
                note(index + 1, { serial: `SER-${index + 1}` }),
              ),
            });
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("NOTE-1");
            await openFind(user);
            await user.type(findInput(), "SER-100");

            await expectFindCount("1 of 1");

            expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(
              OFFSCREEN_MATCH_INDEX,
              {
                align: "center",
              },
            );
          });
        });

        test("offers to search all notes when filters hide every match", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            await filterToNoMatches(user);
            await user.click(
              screen.getByRole("button", { name: "Search all notes" }),
            );

            // The fallback is the only thing find may change: the chip disappears so
            // The kept query can land on the first match.
            await waitFor(() => {
              expect(
                screen.queryByRole("button", {
                  name: "Edit Company filter PMG",
                }),
              ).not.toBeInTheDocument();
            });

            expect(findInput()).toHaveValue("Omega");

            await expectFindCount("1 of 1");
          });
        });

        test("says no notes match without filters and offers no fallback", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");
              await openFind(user);
              await user.type(findInput(), "nothing-like-this");

              await expectFindCount("No notes match");

              expect(
                container.querySelector(".table-footer-summary")?.textContent,
              ).toContain("Find no matches");
            }

            expect(
              screen.queryByRole("button", { name: "Search all notes" }),
            ).not.toBeInTheDocument();
          });
        });

        test("esc clears the query and hands focus to the current match row", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await openFind(user);
            await exerciseFindEscape(user);

            expect(
              screen.queryByRole("search", { name: "Find in this view" }),
            ).toBeNull();
            expect(
              container.querySelectorAll(":scope tbody mark"),
            ).toHaveLength(0);
            expect(
              container.querySelector("tr.table-row-link--find-current"),
            ).toBeNull();
            expect(rowFor(container, "Fr. 2,300 Gamma")).toHaveFocus();

            // Reopening starts empty; the closed query is not remembered.
            await openFind(user);

            expect(findInput()).toHaveValue("");
          });
        });
      },
      registerFindGroupB = function registerFindGroupB(): void {
        test("leaves filters, sort, selection and the URL untouched", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await exerciseFindKeepsFiltersAndSort(user, container);
          });
        });

        test("searches only the visible columns", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            localStorage.setItem(
              "noteharbor.notesTableState.1",
              JSON.stringify({
                sortDirection: "asc",
                sortKey: "id",
                visibleColumnKeys: [
                  "denomination",
                  "issue_date",
                  "grading_company",
                  "grade",
                  "tags",
                ],
              }),
            );
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await openFind(user);
            await user.type(findInput(), "HIDDEN-9");

            await expectFindCount("No notes match");
          });
        });

        test("narrows to the committed filter and finds again inside it", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");

              // SER-3 keeps only the third note; find opens on the narrowed view.
              await commitChip(user, "Serial", "SER-3");
              await openFind(user);
              await user.type(findInput(), "2300");

              await expectFindCount("1 of 1");

              expect(currentFindRow(container)?.textContent).toContain(
                "Fr. 2,300 Gamma",
              );
            }
          });
        });

        test("a query ANDs whitespace-split terms like the All-fields filter", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await openFind(user);
            await user.type(findInput(), "Fr. 2,300 Alpha");

            await expectFindCount("1 of 1");
          });
        });

        test("a whitespace-only query stays idle", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");
              await openFind(user);
              // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
              await user.type(findInput(), " ".repeat(3));

              expect(
                within(findBar()).getByText("Type to find"),
              ).toBeInTheDocument();
              expect(
                container.querySelectorAll(":scope tbody mark"),
              ).toHaveLength(0);
            }

            expect(virtualizerCalls.scrollToIndex).not.toHaveBeenCalled();
          });
        });

        test("the fallback clears the view and lands on the first match", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await exerciseFallbackClearsView(user, container);
          });
        });

        test("does not offer Search all notes when no note matches at all", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await commitChip(user, "Company", "PMG");
            await openFind(user);
            await user.type(findInput(), "nothing-in-this-collection");

            await expectFindCount("No matches in this view");

            expect(
              screen.queryByRole("button", { name: "Search all notes" }),
            ).not.toBeInTheDocument();
          });
        });

        test("merges find marks with the marks already painted by filters", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup(),
              container = await renderFindTable();
            await exerciseMergedMarks(user, container);
          });
        });

        test("meta+F opens find as well", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await user.keyboard("{Meta>}f{/Meta}");

            await waitFor(() => {
              expect(findInput()).toHaveFocus();
            });
          });
        });

        test("does not intercept ctrl/cmd+F in the slideshow or a row menu", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");
              await user.click(rowFor(container, "Fr. 2,300 Alpha"));
            }
            await waitFor(() => {
              expect(screen.getByTestId("hash").textContent).toContain(
                "slideshow/1",
              );
            });

            await user.keyboard("{Control>}f{/Control}");

            expect(
              screen.queryByRole("search", { name: "Find in this view" }),
            ).not.toBeInTheDocument();
          });
        });
      },
      registerFindGroupC = function registerFindGroupC(): void {
        test("a row menu keeps ctrl/cmd+F to the browser", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const { container } = renderTable();

              await screen.findByText("Fr. 2,300 Alpha");
              await user.click(
                within(rowFor(container, "Fr. 2,300 Alpha")).getByRole(
                  "button",
                  {
                    name: "Actions for Fr. 2,300 Alpha",
                  },
                ),
              );
            }

            await user.keyboard("{Control>}f{/Control}");

            expect(
              screen.queryByRole("search", { name: "Find in this view" }),
            ).not.toBeInTheDocument();
          });
        });

        test("never writes find state to saved table state", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            renderTable();

            await screen.findByText("Fr. 2,300 Alpha");
            await openFind(user);
            await user.type(findInput(), "2300");
            await expectFindCount("1 of 3");

            await user.type(findInput(), "{Escape}");

            expect(
              localStorage.getItem("noteharbor.notesTableState.1"),
            ).toBeNull();
          });
        });
      };

    describe("notes table find", () => {
      registerFindGroupA();
      registerFindGroupB();
      registerFindGroupC();
    });
  }
}
