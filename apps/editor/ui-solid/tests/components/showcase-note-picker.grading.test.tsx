/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker grading test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { makeCollection, makeNote, makeShowcaseNode } = fixturesModule,
  { getAllNotes } = apiModule,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      collection_name: "Kingdom",
      denomination: `Note ${id}`,
      id,
      images: [],
      issue_date: "1917",
      owned: true,
      tags: [],
      ...overrides,
    });
  },
  collections = [makeCollection({ id: 1, name: "Kingdom" })],
  renderEmbedded = function renderEmbedded(): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          embedded
          node={makeShowcaseNode({ id: 10, name: "Pick 22a" })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
        />
      </MemoryRouter>
    ));
  },
  requireHtmlElement = function requireHtmlElement(
    element: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(element instanceof HTMLElement)) {
      throw new TypeError("expected HTMLElement");
    }

    return element;
  },
  rows = function rows(dialog: LockedHTMLElement): readonly HTMLElement[] {
    return within(domTypeGuards.requireHTMLElement(dialog))
      .getAllByRole("checkbox")
      .filter((box: LockedHTMLElement) => box.closest(".showcase-note-row"))
      .map((box: LockedHTMLElement) =>
        requireHtmlElement(box.closest(".showcase-note-row")),
      );
  },
  gradingSortButton = function gradingSortButton(
    dialog: LockedHTMLElement,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(dialog)).getByRole(
      "button",
      {
        name: /^Sort by Grading/,
      },
    );
  },
  openPicker = async function openPicker(): Promise<HTMLElement> {
    renderEmbedded();
    return screen.findByRole("region", { name: "Add notes" });
  },
  THIRD_GRADED_NOTE_ID = 3,
  PARTIAL_COMPANY_NOTE_ID = 4,
  PARTIAL_GRADE_NOTE_ID = 5,
  gradedNotes = [
    note(1, { grade: "66 EPQ", grading_company: "PMG" }),
    note(2),
    note(THIRD_GRADED_NOTE_ID, { grade: "58", grading_company: "PCGS" }),
  ],
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getAllNotes).mockResolvedValue({ notes: gradedNotes });
  },
  checkPartialRows = function checkPartialRows(
    companyOnly: LockedHTMLElement,
    gradeOnly: LockedHTMLElement,
  ): void {
    const company = domTypeGuards.requireHTMLElement(companyOnly),
      grade = domTypeGuards.requireHTMLElement(gradeOnly);

    expect(within(company).getByText("PMG")).toBeInTheDocument();
    expect(
      within(company).getByRole("checkbox", {
        name: "Note 4 · 1917 22 PMG Kingdom",
      }),
    ).toBeInTheDocument();
    expect(within(grade).getByText("66 EPQ")).toBeInTheDocument();
    expect(
      within(grade).getByRole("checkbox", { name: "Note 5 · 1917 66 EPQ" }),
    ).toBeInTheDocument();
  },
  gradingDisplayScenario =
    async function gradingDisplayScenario(): Promise<void> {
      const dialog = await openPicker(),
        [graded, ungraded, other] = rows(dialog);

      expect(gradingSortButton(dialog)).toBeInTheDocument();
      expect(within(graded).getByText("PMG 66 EPQ")).toBeInTheDocument();
      expect(within(other).getByText("PCGS 58")).toBeInTheDocument();
      expect(within(ungraded).getByText("—")).toBeInTheDocument();
    },
  gradingSortScenario = async function gradingSortScenario(): Promise<void> {
    const user = userEvent.setup(),
      dialog = await openPicker();
    await user.click(gradingSortButton(dialog));

    expect(
      rows(dialog).map(
        (row: LockedHTMLElement) =>
          row.querySelector(".showcase-note-row-grading")?.textContent,
      ),
    ).toStrictEqual(["PCGS 58", "PMG 66 EPQ", "—"]);
  },
  partialGradingScenario =
    async function partialGradingScenario(): Promise<void> {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [
          note(PARTIAL_COMPANY_NOTE_ID, { grading_company: "PMG" }),
          note(PARTIAL_GRADE_NOTE_ID, {
            catalog_number: "",
            collection_name: "",
            grade: "66 EPQ",
          }),
        ],
      });

      const dialog = await openPicker(),
        [companyOnly, gradeOnly] = rows(dialog);

      checkPartialRows(companyOnly, gradeOnly);
    },
  gradingAnnouncementScenario =
    async function gradingAnnouncementScenario(): Promise<void> {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [gradedNotes[0]] });

      const dialog = await openPicker();

      expect(
        within(dialog).getByRole("checkbox", {
          name: "Note 1 · 1917 22 PMG 66 EPQ Kingdom",
        }),
      ).toBeInTheDocument();
    },
  registerGradingTests = function registerGradingTests(): void {
    test("shows each note's company and grade, and a dash for an ungraded note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gradingDisplayScenario);
    });

    test("sorts by grade, leaving an ungraded note last", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gradingSortScenario);
    });
  },
  registerGradingCopyTests = function registerGradingCopyTests(): void {
    test("keeps a partial grading legible", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, partialGradingScenario);
    });

    test("announces the grading with the row's checkbox", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, gradingAnnouncementScenario);
    });
  };

describe("showcase note picker grading column", () => {
  registerGradingTests();
  registerGradingCopyTests();
});
