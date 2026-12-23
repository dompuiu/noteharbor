import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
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
  };

{
  const { getNote, getNotes, getTags, scrapePreview } = apiModule,
    { makeNote } = fixturesModule,
    notePayload = function notePayload(): DomainTypes.Note {
      return makeNote({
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
    scrapedFieldBlocks = function scrapedFieldBlocks(): {
      gradeBlock: HTMLElement;
      serialBlock: HTMLElement;
    } {
      const gradeBlock = requireElement(
          screen.getByLabelText("Grade").closest(".field-block"),
          "Grade block",
        ),
        serialBlock = requireElement(
          screen.getByLabelText("Serial").closest(".field-block"),
          "Serial block",
        );

      return { gradeBlock, serialBlock };
    },
    verifyUndoClearsFields = function verifyUndoClearsFields(blocks: {
      readonly gradeBlock: LockedHTMLElement;
    }): void {
      expect(screen.getByLabelText("Grade")).toHaveValue("");
      expect(screen.getByLabelText("Serial")).toHaveValue("");
      expect(screen.getByLabelText("Watermark")).toHaveValue("");
      expect(scrapeReport()).toBeEmptyDOMElement();
      expect(
        within(domTypeGuards.requireHTMLElement(blocks.gradeBlock)).queryByText(
          "Scraped",
        ),
      ).not.toBeInTheDocument();
    },
    verifyFilledScrapeUndo = async function verifyFilledScrapeUndo(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      verifyFilledScrapeValues();

      const blocks = scrapedFieldBlocks();

      verifyScrapedMarks(blocks);

      await user.click(screen.getByRole("button", { name: "Undo" }));

      verifyUndoClearsFields(blocks);
    },
    resolveAllScrapeConflicts = async function resolveAllScrapeConflicts(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      await expect(
        screen.findByRole("heading", {
          name: "Review scraped conflicts",
        }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");
      expect(screen.getByLabelText("Denomination")).toHaveValue("TWOTEST");
      expect(scrapeReport()).toBeEmptyDOMElement();

      await user.click(screen.getByRole("button", { name: "Use all scraped" }));
      await user.click(
        screen.getByRole("button", { name: "Apply selected changes" }),
      );
    },
    verifyAppliedConflictUndo = async function verifyAppliedConflictUndo(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      expect(screen.getByLabelText("Denomination")).toHaveValue("1 Dollar");
      expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");

      const denominationBlock = requireElement(
        screen.getByLabelText("Denomination").closest(".field-block"),
        "denomination block",
      );

      expect(
        within(denominationBlock).getByText("Scraped"),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Undo" }));

      expect(screen.getByLabelText("Denomination")).toHaveValue("TWOTEST");
      expect(screen.getByLabelText("Grade")).toHaveValue("");
    },
    verifyScrapeReportInUrlLabelRow =
      function verifyScrapeReportInUrlLabelRow(): void {
        const urlBlock = requireElement(
            screen.getByLabelText("URL").closest(".field-block"),
            "URL block",
          ),
          labelRow = requireElement(
            within(urlBlock).getByText("URL").closest(".field-label-row"),
            "url label row",
          );

        // The report shares the label row instead of adding a row under the URL
        // Input, so the paired cell beside it is never stretched.
        expect(labelRow).toContainElement(scrapeReport());
        expect(
          within(labelRow).getByRole("button", { name: "Undo" }),
        ).toBeInTheDocument();
      },
    verifyEditedFieldDropsScrapeMark =
      async function verifyEditedFieldDropsScrapeMark(
        user: ReturnType<typeof userEvent.setup>,
      ): Promise<void> {
        const gradeBlock = requireElement(
          screen.getByLabelText("Grade").closest(".field-block"),
          "Grade block",
        );

        expect(within(gradeBlock).getByText("Scraped")).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Undo" }),
        ).toBeInTheDocument();

        await user.clear(screen.getByLabelText("Grade"));
        await user.type(screen.getByLabelText("Grade"), "66");

        expect(
          within(gradeBlock).queryByText("Scraped"),
        ).not.toBeInTheDocument();

        // The only scraped value is now the user's, so there is nothing to undo.
        expect(
          screen.queryByRole("button", { name: "Undo" }),
        ).not.toBeInTheDocument();
      },
    expectChromeLaunchAndScrape = function expectChromeLaunchAndScrape(): void {
      expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
      expect(scrapePreview).toHaveBeenCalledTimes(1);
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
      vi.mocked(getNote).mockReset().mockResolvedValue({ note: notePayload() });
      vi.mocked(getNotes).mockReset().mockResolvedValue({ notes: [] });
      vi.mocked(getTags).mockReset().mockResolvedValue({ tags: [] });
      vi.mocked(scrapePreview)
        .mockReset()
        .mockResolvedValue({ images: [], scraped_data: {} });
    },
    registerBrowserHandlingTests =
      function registerBrowserHandlingTests(): void {
        test("uses an already-available browser without launching Chrome", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            {
              const button = await renderForm();

              await waitFor(() => {
                expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
              });
              await user.click(button);
            }

            await waitFor(() => {
              expect(scrapePreview).toHaveBeenCalledTimes(1);
            });

            expect(scrapePreview).toHaveBeenCalledWith(
              NOTE_URL,
              expect.objectContaining({ timeoutMs: 45_000 }),
            );
            expect(bridge.openScrapeBrowser).not.toHaveBeenCalled();
          });
        });

        test("launches Chrome when it is not available, then scrapes", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            bridge.getScrapeBrowserStatus.mockResolvedValue(unavailableStatus);
            {
              const button = await renderForm();

              await waitFor(() => {
                expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
              });
              await user.click(button);
            }

            await waitFor(() => {
              expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
            });
            await waitFor(() => {
              expect(scrapePreview).toHaveBeenCalledTimes(1);
            });
          });
        });

        test("keeps waiting for Chrome past the old 10-second gate", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const button = await renderForm();
            await waitFor(() => {
              expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
            });

            vi.useFakeTimers();
            {
              const startedAt = Date.now(),
                browserStatus = function browserStatus(): {
                  available: boolean;
                  error: undefined;
                  launching: boolean;
                  supported: boolean;
                } {
                  return scrapeBrowserStatus(startedAt);
                };
              bridge.getScrapeBrowserStatus.mockImplementation(browserStatus);
              bridge.openScrapeBrowser.mockResolvedValue(unavailableStatus);

              act(() => {
                fireEvent.click(button);
              });

              await act(async () => {
                await vi.advanceTimersByTimeAsync(SCRAPE_WAIT_ADVANCE_MS);
              });

              expectChromeLaunchAndScrape();
            }
          });
        });

        test("does not scrape when Chrome fails to launch", async () => {
          expect.hasAssertions();

          await runWithSetupModule(setupTest, async () => {
            const user = userEvent.setup();
            bridge.getScrapeBrowserStatus.mockResolvedValue(unavailableStatus);
            bridge.openScrapeBrowser.mockResolvedValue({
              available: false,
              error: "Chrome could not be found.",
              launching: false,
              supported: true,
            });
            {
              const button = await renderForm();

              await waitFor(() => {
                expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
              });
              await user.click(button);
            }

            await waitFor(() => {
              expect(bridge.openScrapeBrowser).toHaveBeenCalledTimes(1);
            });

            expect(scrapePreview).not.toHaveBeenCalled();
          });
        });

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

              expect(
                within(notesBlock).getByText("Scraped"),
              ).toBeInTheDocument();
            }
          });
        });
      },
    registerScrapeReportTests = function registerScrapeReportTests(): void {
      test("reports the total after conflict decisions and undoes every scraped field", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grade: "" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { denomination: "1 Dollar", grade: "65 EPQ" },
          });
          const user = await startScrape();

          await resolveAllScrapeConflicts(user);

          await findScrapeStatus("Filled 2 fields from PMG.");

          await verifyAppliedConflictUndo(user);
        });
      });

      test("announces a scrape that changes nothing instead of staying silent", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grade: "65 EPQ" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { grade: "65 EPQ" },
          });
          {
            const button = await renderForm();

            await waitFor(() => {
              expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
            });
            await user.click(button);
          }

          await findScrapeStatus(
            "No fields changed; the note already matches PMG.",
          );
        });
      });

      test("reports keeping the current values when every conflict is kept", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { denomination: "1 Dollar" },
          });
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
        });
      });

      test("cancelling the conflict review keeps the filled fields and reports them", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grade: "" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { denomination: "1 Dollar", grade: "65 EPQ" },
          });
          const user = await startScrape();

          await screen.findByRole("heading", {
            name: "Review scraped conflicts",
          });
          await user.click(screen.getByRole("button", { name: "Cancel" }));

          await findScrapeStatus("Filled 1 field from PMG.");

          expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");
          expect(screen.getByLabelText("Denomination")).toHaveValue("TWOTEST");
          expect(
            screen.getByRole("button", { name: "Undo" }),
          ).toBeInTheDocument();
        });
      });

      test("keeps the zero-updates guidance when only the URL infers a company", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grading_company: "" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: {},
          });
          await startScrape();

          await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
            "No fields were found on the page. If Chrome is showing a CAPTCHA or a setup screen, complete it and try Auto Populate again.",
          );
          // The URL alone is not a fill: the company stays empty.
          expect(screen.getByLabelText("Grading Company")).toHaveValue("");
          expect(scrapeReport()).toBeEmptyDOMElement();
        });
      });

      test("keeps scraped images when the page yields no text fields", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const user = userEvent.setup();
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grading_company: "" },
          });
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
          {
            const button = await renderForm();

            await waitFor(() => {
              expect(bridge.getScrapeBrowserStatus).toHaveBeenCalled();
            });
            await user.click(button);
          }

          await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
            "No fields were found on the page.",
          );
          expect(screen.getAllByText("New image ready").length).toBeGreaterThan(
            0,
          );
        });
      });

      test("keeps the scrape report inside the URL field's label row", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grade: "" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { grade: "65 EPQ" },
          });
          await startScrape();

          await findScrapeStatus("Filled 1 field from PMG.");

          verifyScrapeReportInUrlLabelRow();
        });
      });

      test("a field edited after the scrape drops its scraped mark", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          vi.mocked(getNote).mockResolvedValue({
            note: { ...notePayload(), grade: "" },
          });
          vi.mocked(scrapePreview).mockResolvedValue({
            images: [],
            scraped_data: { grade: "65 EPQ" },
          });
          const user = await startScrape();

          await findScrapeStatus("Filled 1 field from PMG.");

          await verifyEditedFieldDropsScrapeMark(user);
        });
      });
    };

  describe("note editor autopopulate browser handling", () => {
    registerBrowserHandlingTests();
    registerScrapeReportTests();
  });
}
