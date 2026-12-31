/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, typescript/prefer-readonly-parameter-types, vitest/max-expects, vitest/no-conditional-in-test -- Deletion confirmation tests assert title, body, details, thumbnail and preview together. */
import { describe, expect, test } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import fixturesModule from "./support/fixtures";
import noteDeletionConfirmModule from "../src/lib/table-note-deletion-confirm";
import requireElement from "./support/dom";

const {
    bulkDeleteConfirmationOptions,
    noteDisplayName,
    noteIdentityDetails,
    singleDeleteConfirmationOptions,
  } = noteDeletionConfirmModule,
  { makeImage, makeNote } = fixturesModule,
  renderDetail = function renderDetail(options: {
    readonly children?: () => JSX.Element;
  }): void {
    render(() => options.children?.());
  };

describe("table note deletion confirmations", () => {
  test("a single delete names the note and shows its details and picture", () => {
    expect.hasAssertions();

    const note = makeNote({
        catalog_number: "M2",
        denomination: "1 Leu",
        grade: "65 EPQ",
        grading_company: "PMG",
        id: 2,
        images: [
          makeImage({
            localPath: "/api/images/notes/2/front-thumbnail.webp",
            type: "front",
            variant: "thumbnail",
          }),
        ],
        issue_date: "03/12/1915",
        serial: "A.1773 0862",
        updated_at: "v2",
      }),
      options = singleDeleteConfirmationOptions(note, 2);

    expect(options.title).toBe("Delete M2 · 1 Leu?");
    expect(options.body).toBe("This cannot be undone.");
    expect(options.confirmLabel).toBe("Delete");

    renderDetail(options);

    expect(
      screen.getByText("PMG · 65 EPQ · serial A.1773 0862 · 03/12/1915"),
    ).toBeInTheDocument();

    const thumbnail = requireElement(
      document.querySelector(".confirm-note-thumb"),
    );

    if (!(thumbnail instanceof HTMLImageElement)) {
      throw new TypeError("Expected confirm note thumbnail");
    }

    expect(thumbnail.getAttribute("src")).toContain(
      "front-thumbnail.webp?v=v2",
    );

    fireEvent.error(thumbnail);

    expect(thumbnail.hidden).toBe(true);
  });

  test("a single delete falls back when the note is missing or has no details", () => {
    expect.hasAssertions();

    const missing = singleDeleteConfirmationOptions(undefined, 7);

    expect(missing.title).toBe("Delete note 7?");
    expect(missing.children).toBeUndefined();

    const bareNote = makeNote({ id: 8 });

    expect(noteDisplayName(bareNote)).toBe("Note 8");
    expect(noteIdentityDetails(bareNote)).toBe("");

    const bare = singleDeleteConfirmationOptions(bareNote, 8);

    expect(bare.title).toBe("Delete Note 8?");

    renderDetail(bare);

    expect(
      screen.getByText("No grade, serial or date recorded."),
    ).toBeInTheDocument();
    expect(document.querySelector(".confirm-note-thumb")).toBeNull();
  });

  test("a bulk delete previews the first three notes in display order", () => {
    expect.hasAssertions();

    const notes: readonly DomainTypes.Note[] = [
        makeNote({
          catalog_number: "M1",
          denomination: "1 Leu",
          display_order: 1,
          grade: "66 EPQ",
          grading_company: "PMG",
          id: 1,
          serial: "F23003895",
        }),
        makeNote({
          catalog_number: "M2",
          denomination: "1 Leu",
          display_order: 2,
          id: 2,
          serial: "A.1773 0862",
        }),
        makeNote({
          catalog_number: "M3",
          denomination: "1 Leu",
          display_order: 3,
          id: 3,
        }),
        makeNote({
          catalog_number: "M4",
          denomination: "1 Leu",
          display_order: 4,
          id: 4,
        }),
      ],
      options = bulkDeleteConfirmationOptions(
        [4, 2, 1, 3],
        notes,
        new Set([1, 2, 3, 4]),
      );

    expect(options.title).toBe("Delete 4 selected notes?");
    expect(options.body).toBe("This cannot be undone.");
    expect(options.confirmLabel).toBe("Delete");

    renderDetail(options);

    const items = [...document.querySelectorAll(".confirm-note-list li")];

    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("M1 · 1 Leu");
    expect(items[0]).toHaveTextContent("PMG · 66 EPQ · serial F23003895");
    expect(items[1]).toHaveTextContent("M2 · 1 Leu");
    expect(items[2]).toHaveTextContent("M3 · 1 Leu");
    expect(screen.getByText("and 1 more")).toBeInTheDocument();
  });

  test("bulk titles use singular wording and omit the preview for no listed notes", () => {
    expect.hasAssertions();

    const notes = [
        makeNote({ catalog_number: "M1", denomination: "1 Leu", id: 1 }),
      ],
      single = bulkDeleteConfirmationOptions([1], notes, new Set([1]));

    expect(single.title).toBe("Delete 1 selected note?");

    renderDetail(single);

    expect(document.querySelectorAll(".confirm-note-list li")).toHaveLength(1);
    expect(screen.queryByText(/more$/u)).toBeNull();

    const empty = bulkDeleteConfirmationOptions([], notes, new Set());

    expect(empty.title).toBe("Delete 0 selected notes?");
    expect(empty.children).toBeUndefined();
  });
});
