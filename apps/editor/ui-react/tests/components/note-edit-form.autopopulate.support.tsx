import { expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

// Runs before module imports, so appMode detects the desktop runtime.
const { bridge, NOTE_URL, BROWSER_READY_DELAY_MS, SCRAPE_WAIT_ADVANCE_MS } =
    vi.hoisted(() => {
      const value = {
        getScrapeBrowserStatus: vi.fn(),
        openScrapeBrowser: vi.fn(),
        showNoteEditorTextMenu: vi.fn(),
      };
      vi.stubGlobal("noteHarborDesktop", value);
      return {
        BROWSER_READY_DELAY_MS: 15_000,
        NOTE_URL: "https://www.pmgnotes.com/certlookup/123456",
        SCRAPE_WAIT_ADVANCE_MS: 16_000,
        bridge: value,
      };
    }),
  requireElement = function requireElement(
    value: LockedElement | null | undefined,
    message: string,
  ): HTMLElement {
    if (!value) {
      throw new Error(`Missing ${message}`);
    }
    return domTypeGuards.requireHTMLElement(value);
  },
  renderForm = async function renderForm(): Promise<HTMLElement> {
    render(
      <MemoryRouter>
        <NoteEditForm noteId={2} selectedCollectionId={1} />
      </MemoryRouter>,
    );

    return screen.findByRole("button", { name: "Scrape grading page" });
  },
  scrapeReport = function scrapeReport(): HTMLElement | null {
    return document.querySelector(".scrape-result-message");
  },
  expectBusyScrapeControl =
    async function expectBusyScrapeControl(): Promise<void> {
      const busyButton = await screen.findByRole("button", {
        name: "Scraping grading page…",
      });

      expect(busyButton).toBeDisabled();
      expect(busyButton).toHaveAttribute("aria-busy", "true");
      expect(busyButton.querySelector(".scrape-spinner")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    },
  verifyFilledScrapeValues = function verifyFilledScrapeValues(): void {
    expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");
    expect(screen.getByLabelText("Serial")).toHaveValue("123456");
    expect(screen.getByLabelText("Watermark")).toHaveValue("ABC");
  },
  verifyScrapedMarks = function verifyScrapedMarks(blocks: {
    readonly gradeBlock: LockedHTMLElement;
    readonly serialBlock: LockedHTMLElement;
  }): void {
    expect(
      within(domTypeGuards.requireHTMLElement(blocks.gradeBlock)).getByText(
        "Scraped",
      ),
    ).toBeInTheDocument();
    expect(
      within(domTypeGuards.requireHTMLElement(blocks.serialBlock)).getByText(
        "Scraped",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Grade")).toHaveAccessibleDescription(
      "Scraped from PMG",
    );
  },
  notePayload = function notePayload(): DomainTypes.Note {
    return fixturesModule.makeNote({
      denomination: "TWOTEST",
      grading_company: "PMG",
      id: 2,
      url: NOTE_URL,
    });
  },
  findScrapeStatus = async function findScrapeStatus(
    text: string,
  ): Promise<HTMLElement> {
    const status = requireElement(scrapeReport(), "scrape report");

    expect(status).toHaveAttribute("aria-live", "polite");

    await waitFor(() => {
      expect(status).toHaveTextContent(text);
    });
    return status;
  },
  startScrape = async function startScrape(
    beforeClick?: (button: LockedHTMLElement) => void,
  ): Promise<ReturnType<typeof userEvent.setup>> {
    const user = userEvent.setup(),
      button = await renderForm();

    beforeClick?.(button);

    await waitFor(() => {
      expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
    });
    await user.click(button);

    return user;
  },
  expectScrapeButtonIdle = function expectScrapeButtonIdle(
    button: LockedHTMLElement,
  ): void {
    expect(button).toHaveTextContent("Scrape page");
    // The full verb and object stay in the accessible name.
    expect(button).toHaveAccessibleName("Scrape grading page");
    // The report's live region exists before a scrape writes into it.
    expect(scrapeReport()).toBeEmptyDOMElement();
  },
  expectChromeLaunchAndScrape = function expectChromeLaunchAndScrape(): void {
    expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
    expect(apiModule.scrapePreview).toHaveBeenCalledTimes(1);
  },
  availableStatus = {
    available: true,
    error: undefined,
    launching: false,
    supported: true,
  },
  unavailableStatus = {
    available: false,
    error: undefined,
    launching: false,
    supported: true,
  },
  scrapeBrowserStatus = function scrapeBrowserStatus(startedAt: number): {
    available: boolean;
    error: undefined;
    launching: boolean;
    supported: boolean;
  } {
    if (Date.now() - startedAt >= BROWSER_READY_DELAY_MS) {
      return availableStatus;
    }
    return unavailableStatus;
  },
  setupTest = function setupTest(): void {
    vi.stubGlobal("noteHarborDesktop", bridge);
    vi.clearAllMocks();
    bridge.getScrapeBrowserStatus
      .mockReset()
      .mockResolvedValue(availableStatus);
    bridge.openScrapeBrowser.mockReset().mockResolvedValue(availableStatus);
    vi.mocked(apiModule.getNote)
      .mockReset()
      .mockResolvedValue({ note: notePayload() });
    vi.mocked(apiModule.getNotes).mockReset().mockResolvedValue({ notes: [] });
    vi.mocked(apiModule.getTags).mockReset().mockResolvedValue({ tags: [] });
    vi.mocked(apiModule.scrapePreview)
      .mockReset()
      .mockResolvedValue({ images: [], scraped_data: {} });
  },
  autopopulateSupport = {
    NOTE_URL,
    SCRAPE_WAIT_ADVANCE_MS,
    availableStatus,
    bridge,
    expectBusyScrapeControl,
    expectChromeLaunchAndScrape,
    expectScrapeButtonIdle,
    findScrapeStatus,
    notePayload,
    renderForm,
    requireElement,
    scrapeBrowserStatus,
    scrapeReport,
    setupTest,
    startScrape,
    unavailableStatus,
    verifyFilledScrapeValues,
    verifyScrapedMarks,
  };

export default autopopulateSupport;
