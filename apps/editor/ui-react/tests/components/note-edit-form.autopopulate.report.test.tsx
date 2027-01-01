import autopopulateSupport from "./note-edit-form.autopopulate.support";

import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import apiModule from "../../src/lib/api";
import autopopulateChecks from "./note-edit-form.autopopulate.checks";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getScrapeBrowserStatus: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      openScrapeBrowser: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): { default: { useCollections: () => { collections: never[] } } } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: never[] } => ({ collections: [] }),
      },
    };
    return returnValue;
  },
);

const { getNote, scrapePreview } = apiModule,
  {
    findScrapeStatus,
    notePayload,
    renderForm,
    scrapeReport,
    setupTest,
    startScrape,
  } = autopopulateSupport,
  {
    resolveAllScrapeConflicts,
    verifyAppliedConflictUndo,
    verifyEditedFieldDropsScrapeMark,
    verifyScrapeReportInUrlLabelRow,
  } = autopopulateChecks,
  mockNoteFields = function mockNoteFields(
    fields: Readonly<Partial<ReturnType<typeof notePayload>>>,
  ): void {
    vi.mocked(getNote).mockResolvedValue({
      note: { ...notePayload(), ...fields },
    });
  },
  mockScrapeData = function mockScrapeData(
    scrapedData: ApiTypes.ScrapePreviewResult["scraped_data"],
  ): void {
    vi.mocked(scrapePreview).mockResolvedValue({
      images: [],
      scraped_data: scrapedData,
    });
  },
  renderAndClickScrape = async function renderAndClickScrape(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const button = await renderForm();

    await waitFor(() => {
      expect(vi.mocked(apiModule.getScrapeBrowserStatus)).toHaveBeenCalled();
    });
    await user.click(button);
  },
  runConflictTotalAndUndo =
    async function runConflictTotalAndUndo(): Promise<void> {
      mockNoteFields({ grade: "" });
      mockScrapeData({ denomination: "1 Dollar", grade: "65 EPQ" });
      const user = await startScrape();

      await resolveAllScrapeConflicts(user);

      await findScrapeStatus("Filled 2 fields from PMG.");

      await verifyAppliedConflictUndo(user);
    },
  runNoChangeAnnouncement =
    async function runNoChangeAnnouncement(): Promise<void> {
      const user = userEvent.setup();
      mockNoteFields({ grade: "65 EPQ" });
      mockScrapeData({ grade: "65 EPQ" });
      await renderAndClickScrape(user);

      await findScrapeStatus(
        "No fields changed; the note already matches PMG.",
      );
    },
  runKeepCurrentConflicts =
    async function runKeepCurrentConflicts(): Promise<void> {
      mockScrapeData({ denomination: "1 Dollar" });
      const user = await startScrape();

      await screen.findByRole("heading", {
        name: "Review scraped conflicts",
      });
      await user.click(
        screen.getByRole("button", { name: "Apply selected changes" }),
      );

      await findScrapeStatus(
        "No fields changed; the current values were kept.",
      );

      expect(screen.getByLabelText("Denomination")).toHaveValue("TWOTEST");
      expect(
        screen.queryByRole("button", { name: "Undo" }),
      ).not.toBeInTheDocument();
    },
  runCancelConflictReview =
    async function runCancelConflictReview(): Promise<void> {
      mockNoteFields({ grade: "" });
      mockScrapeData({ denomination: "1 Dollar", grade: "65 EPQ" });
      const user = await startScrape();

      await screen.findByRole("heading", {
        name: "Review scraped conflicts",
      });
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      await findScrapeStatus("Filled 1 field from PMG.");

      expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");
      expect(screen.getByLabelText("Denomination")).toHaveValue("TWOTEST");
      expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    },
  runZeroUpdatesGuidance =
    async function runZeroUpdatesGuidance(): Promise<void> {
      mockNoteFields({ grading_company: "" });
      mockScrapeData({});
      await startScrape();

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
      );
      // The URL alone is not a fill: the company stays empty.
      expect(screen.getByLabelText("Grading Company")).toHaveValue("");
      expect(scrapeReport()).toBeEmptyDOMElement();
    },
  runScrapeKeepsImages = async function runScrapeKeepsImages(): Promise<void> {
    const user = userEvent.setup();
    mockNoteFields({ grading_company: "" });
    vi.mocked(scrapePreview).mockResolvedValue({
      images: [
        {
          sourceUrl: "https://example.com/front.jpg",
          type: "front",
          variant: "full",
        },
      ],
      scraped_data: {},
    });
    await renderAndClickScrape(user);

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "No fields were found on the page.",
    );
    expect(screen.getAllByText("New image ready").length).toBeGreaterThan(0);
  },
  runReportInUrlLabelRow =
    async function runReportInUrlLabelRow(): Promise<void> {
      mockNoteFields({ grade: "" });
      mockScrapeData({ grade: "65 EPQ" });
      await startScrape();

      await findScrapeStatus("Filled 1 field from PMG.");

      verifyScrapeReportInUrlLabelRow();
    },
  runEditedFieldDropsMark =
    async function runEditedFieldDropsMark(): Promise<void> {
      mockNoteFields({ grade: "" });
      mockScrapeData({ grade: "65 EPQ" });
      const user = await startScrape();

      await findScrapeStatus("Filled 1 field from PMG.");

      await verifyEditedFieldDropsScrapeMark(user);
    };

describe("note editor autopopulate conflict undo", () => {
  test("reports the total after conflict decisions and undoes every scraped field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runConflictTotalAndUndo);
  });
});

describe("note editor autopopulate no change", () => {
  test("announces a scrape that changes nothing instead of staying silent", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNoChangeAnnouncement);
  });
});

describe("note editor autopopulate keep current", () => {
  test("reports keeping the current values when every conflict is kept", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runKeepCurrentConflicts);
  });
});

describe("note editor autopopulate cancel conflict", () => {
  test("cancelling the conflict review keeps the filled fields and reports them", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelConflictReview);
  });
});

describe("note editor autopopulate zero updates", () => {
  test("keeps the zero-updates guidance when only the URL infers a company", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runZeroUpdatesGuidance);
  });
});

describe("note editor autopopulate image only", () => {
  test("keeps scraped images when the page yields no text fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runScrapeKeepsImages);
  });
});

describe("note editor autopopulate url report", () => {
  test("keeps the scrape report inside the URL field's label row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runReportInUrlLabelRow);
  });
});

describe("note editor autopopulate edited field", () => {
  test("a field edited after the scrape drops its scraped mark", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEditedFieldDropsMark);
  });
});
