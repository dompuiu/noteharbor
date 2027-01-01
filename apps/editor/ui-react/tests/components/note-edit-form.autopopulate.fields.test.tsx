import autopopulateSupport from "./note-edit-form.autopopulate.support";

import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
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
    expectBusyScrapeControl,
    expectScrapeButtonIdle,
    findScrapeStatus,
    notePayload,
    renderForm,
    requireElement,
    setupTest,
    startScrape,
  } = autopopulateSupport,
  { verifyFilledScrapeUndo } = autopopulateChecks,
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
  mockRegionScrape = function mockRegionScrape(): void {
    mockScrapeData({
      grade: "65 EPQ",
      note: "ROMM8",
      note_description: "Romania / German Occupation WWI, 1000 Lei ND (1917)",
      pmg_cert: "2268927-003",
      region: "ROM",
      serial: "A574029",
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
  expectScrapedNotesBlock = function expectScrapedNotesBlock(): void {
    const notesBlock = requireElement(
      screen.getByLabelText("Notes").closest(".field-block"),
      "Notes block",
    );

    expect(within(notesBlock).getByText("Scraped")).toBeInTheDocument();
  },
  runBusyScrapeControl = async function runBusyScrapeControl(): Promise<void> {
    const previewResolver: {
      resolve?: (value: ApiTypes.ScrapePreviewResult) => void;
    } = {};
    vi.mocked(scrapePreview).mockReturnValue(
      new Promise((resolve) => {
        previewResolver.resolve = resolve;
      }),
    );
    await startScrape((button) => {
      expectScrapeButtonIdle(button);
    });

    await expectBusyScrapeControl();

    act(() => {
      previewResolver.resolve?.({ images: [], scraped_data: {} });
    });
  },
  runFilledScrape = async function runFilledScrape(): Promise<void> {
    mockNoteFields({
      denomination: "",
      grade: "",
      serial: "",
      watermark: "",
    });
    mockScrapeData({
      grade: "65 EPQ",
      serial_number: "123456",
      watermark: "ABC",
    });
    const user = await startScrape();

    await findScrapeStatus("Filled 3 fields from PMG.");

    await verifyFilledScrapeUndo(user);
  },
  runRegionCatalogPrefix =
    async function runRegionCatalogPrefix(): Promise<void> {
      const user = userEvent.setup();
      mockNoteFields({
        catalog_number: "",
        denomination: "",
        grade: "",
        issue_date: "",
        serial: "",
      });
      // PMG cert 2268927-003: the note reference is the region code (ROM)
      // Plus the catalog number (M8), so the catalog is M8, not 8.
      mockRegionScrape();
      await renderAndClickScrape(user);

      await findScrapeStatus("Filled 5 fields from PMG.");

      expect(screen.getByLabelText("Catalog #")).toHaveValue("M8");
    },
  runScrapedNotes = async function runScrapedNotes(): Promise<void> {
    mockNoteFields({
      grade: "",
      grading_company: "PCGS",
      notes: "",
      url: "https://www.pcgs.com/banknotes/cert/123",
    });
    mockScrapeData({ banknote_details: "Toning", display_grade: "65" });
    await startScrape();

    await findScrapeStatus("Filled 2 fields from PCGS.");

    expect(screen.getByLabelText("Notes")).toHaveValue("Toning");

    expectScrapedNotesBlock();
  };

describe("note editor autopopulate busy control", () => {
  test("names the action and shows progress on the control while scraping", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runBusyScrapeControl);
  });
});

describe("note editor autopopulate filled fields", () => {
  test("reports a filled scrape with its source and count, and marks each field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFilledScrape);
  });
});

describe("note editor autopopulate region prefix", () => {
  test("keeps a PMG catalog prefix that follows the region code", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRegionCatalogPrefix);
  });
});

describe("note editor autopopulate notes field", () => {
  test("marks a scraped Notes field too", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runScrapedNotes);
  });
});
