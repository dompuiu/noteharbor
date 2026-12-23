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
      getTags: vi.fn(),
      moveNote: vi.fn(),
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
    bridge,
    expectBusyScrapeControl,
    expectScrapeButtonIdle,
    findScrapeStatus,
    notePayload,
    renderForm,
    requireElement,
    setupTest,
    startScrape,
  } = autopopulateSupport,
  { verifyFilledScrapeUndo } = autopopulateChecks;

describe("note editor autopopulate browser handling", () => {
  test("names the action and shows progress on the control while scraping", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("reports a filled scrape with its source and count, and marks each field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNote).mockResolvedValue({
        note: {
          ...notePayload(),
          denomination: "",
          grade: "",
          serial: "",
          watermark: "",
        },
      });
      vi.mocked(scrapePreview).mockResolvedValue({
        images: [],
        scraped_data: {
          grade: "65 EPQ",
          serial_number: "123456",
          watermark: "ABC",
        },
      });
      const user = await startScrape();

      await findScrapeStatus("Filled 3 fields from PMG.");

      await verifyFilledScrapeUndo(user);
    });
  });

  test("keeps a PMG catalog prefix that follows the region code", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getNote).mockResolvedValue({
        note: {
          ...notePayload(),
          catalog_number: "",
          denomination: "",
          grade: "",
          issue_date: "",
          serial: "",
        },
      });
      // PMG cert 2268927-003: the note reference is the region code (ROM)
      // Plus the catalog number (M8), so the catalog is M8, not 8.
      vi.mocked(scrapePreview).mockResolvedValue({
        images: [],
        scraped_data: {
          grade: "65 EPQ",
          note: "ROMM8",
          note_description:
            "Romania / German Occupation WWI, 1000 Lei ND (1917)",
          pmg_cert: "2268927-003",
          region: "ROM",
          serial: "A574029",
        },
      });
      {
        const button = await renderForm();

        await waitFor(() => {
          expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
        });
        await user.click(button);
      }

      await findScrapeStatus("Filled 5 fields from PMG.");

      expect(screen.getByLabelText("Catalog #")).toHaveValue("M8");
    });
  });

  test("marks a scraped Notes field too", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNote).mockResolvedValue({
        note: {
          ...notePayload(),
          grade: "",
          grading_company: "PCGS",
          notes: "",
          url: "https://www.pcgs.com/banknotes/cert/123",
        },
      });
      vi.mocked(scrapePreview).mockResolvedValue({
        images: [],
        scraped_data: { banknote_details: "Toning", display_grade: "65" },
      });
      await startScrape();

      await findScrapeStatus("Filled 2 fields from PCGS.");

      expect(screen.getByLabelText("Notes")).toHaveValue("Toning");

      {
        const notesBlock = requireElement(
          screen.getByLabelText("Notes").closest(".field-block"),
          "Notes block",
        );

        expect(within(notesBlock).getByText("Scraped")).toBeInTheDocument();
      }
    });
  });
});
