import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import autopopulateSupport from "./note-edit-form.autopopulate.support";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";

const {
    requireElement,
    scrapeReport,
    verifyFilledScrapeValues,
    verifyScrapedMarks,
  } = autopopulateSupport,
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
    user: UserEvent,
  ): Promise<void> {
    verifyFilledScrapeValues();

    const blocks = scrapedFieldBlocks();

    verifyScrapedMarks(blocks);

    await user.click(screen.getByRole("button", { name: "Undo" }));

    verifyUndoClearsFields(blocks);
  },
  resolveAllScrapeConflicts = async function resolveAllScrapeConflicts(
    user: UserEvent,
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
    user: UserEvent,
  ): Promise<void> {
    expect(screen.getByLabelText("Denomination")).toHaveValue("1 Dollar");
    expect(screen.getByLabelText("Grade")).toHaveValue("65 EPQ");

    const denominationBlock = requireElement(
      screen.getByLabelText("Denomination").closest(".field-block"),
      "denomination block",
    );

    expect(within(denominationBlock).getByText("Scraped")).toBeInTheDocument();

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
  expectUndoButton = function expectUndoButton(): void {
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  },
  expectUndoButtonAbsent = function expectUndoButtonAbsent(): void {
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  },
  verifyEditedFieldDropsScrapeMark =
    async function verifyEditedFieldDropsScrapeMark(
      user: UserEvent,
    ): Promise<void> {
      const gradeBlock = requireElement(
        screen.getByLabelText("Grade").closest(".field-block"),
        "Grade block",
      );

      expect(within(gradeBlock).getByText("Scraped")).toBeInTheDocument();

      expectUndoButton();

      await user.clear(screen.getByLabelText("Grade"));
      await user.type(screen.getByLabelText("Grade"), "66");

      expect(within(gradeBlock).queryByText("Scraped")).not.toBeInTheDocument();

      // The only scraped value is now the user's, so there is nothing to undo.
      expectUndoButtonAbsent();
    },
  autopopulateChecks = {
    resolveAllScrapeConflicts,
    verifyAppliedConflictUndo,
    verifyEditedFieldDropsScrapeMark,
    verifyFilledScrapeUndo,
    verifyScrapeReportInUrlLabelRow,
  };

export default autopopulateChecks;
