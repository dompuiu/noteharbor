import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import slideshowSupport from "./slideshow.support";
import testWindow from "../support/window";

const { makeImage } = fixturesModule,
  { expectLastNextTurnInert, note, slideshow } = slideshowSupport,
  header = (): Element | null =>
    document.querySelector(".slideshow-collection-name");

describe("slideshow catalogue page", () => {
  test("the header names the set, the filter and the walk", () => {
    expect.hasAssertions();

    const entries = [
      note({ id: 1 }),
      note({ denomination: "5 Lei", id: 2, issue_date: "1900" }),
      note({ denomination: "10 Lei", id: 3, issue_date: "1910" }),
    ];

    slideshow({
      properties: {
        collectionName: "John's collection",
        currentIndex: 2,
        filterConditions: [
          { field: "grade", id: "chip-1", negated: false, value: "65" },
        ],
        notes: entries,
      },
    });

    expect(
      screen.getByText("Collection · walking 3 notes"),
    ).toBeInTheDocument();
    expect(screen.getByText("John's collection")).toBeInTheDocument();
    expect(document.querySelector(".slideshow-filter-chip")).toHaveTextContent(
      "Grade 65",
    );
    expect(
      screen
        .getByRole("textbox", { name: "Note position" })
        .closest(".note-counter-value"),
    ).toHaveTextContent("3 of 3");
    expect(document.querySelector(".slideshow-progress-fill")).toHaveStyle({
      width: "100%",
    });
  });

  test("all notes' header names the note's own collection over its set label", () => {
    expect.hasAssertions();

    const entries = [
        note({ collection_id: 7, collection_name: "Vault", id: 1 }),
        note({ collection_id: 8, collection_name: "Inflation", id: 2 }),
      ],
      { rerender } = slideshow({
        properties: {
          collectionName: "All notes",
          notes: entries,
          perNoteCollection: true,
        },
      });

    expect(header()).toHaveTextContent("Vault");

    rerender(
      <Slideshow
        collectionName="All notes"
        currentIndex={1}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        perNoteCollection
      />,
    );

    expect(header()).toHaveTextContent("Inflation");
    expect(screen.queryByText("All notes")).toBeNull();
  });

  test("a Showcase's header keeps its set label instead of a note's collection", () => {
    expect.hasAssertions();

    const entries = [
      note({ collection_id: 7, collection_name: "Vault", id: 1 }),
    ];

    slideshow({
      properties: {
        collectionName: "A showcase",
        collectionNames: { 7: "Vault" },
        notes: entries,
      },
    });

    expect(
      document.querySelector(".slideshow-collection-name"),
    ).toHaveTextContent("A showcase");
  });

  test("all notes' header falls back to the caller's collection-name map", () => {
    expect.hasAssertions();

    const entries = [note({ collection_id: 7, id: 1 })];

    slideshow({
      properties: {
        collectionName: "All notes",
        collectionNames: { 7: "Vault" },
        notes: entries,
        perNoteCollection: true,
      },
    });

    expect(
      document.querySelector(".slideshow-collection-name"),
    ).toHaveTextContent("Vault");
  });

  test("the popover names the note's own collection over the screen's set", () => {
    expect.hasAssertions();

    const entries = [
      note({
        collection_id: 7,
        collection_name: "Vault",
        id: 1,
        images: [
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    ];

    render(
      <Slideshow
        collectionName="All notes"
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        previewKind="front"
      />,
    );

    expect(
      document.querySelector(".image-popover-collection-name"),
    ).toHaveTextContent("Vault");
  });

  test("the popover falls back to the caller's collection-name map", () => {
    expect.hasAssertions();

    const entries = [
      note({
        collection_id: 7,
        id: 1,
        images: [
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    ];

    render(
      <Slideshow
        collectionName="A showcase"
        collectionNames={{ 7: "Vault" }}
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        previewKind="front"
      />,
    );

    expect(
      document.querySelector(".image-popover-collection-name"),
    ).toHaveTextContent("Vault");
  });

  test("the foot names the neighbours", () => {
    expect.hasAssertions();

    const entries = [
      note({ denomination: "1 Leu", id: 1, issue_date: "1914" }),
      note({ denomination: "5 Lei", id: 2, issue_date: "1920" }),
      note({ denomination: "10 Lei", id: 3, issue_date: "1930" }),
    ];

    slideshow({ properties: { currentIndex: 1, notes: entries } });

    {
      const turns = document.querySelectorAll(".slideshow-turn-name");

      expect(turns[0]).toHaveTextContent("1 Leu 1914");
      expect(turns[1]).toHaveTextContent("10 Lei 1930");
    }
  });

  test("the last note's next turn is inert and the arrow does not wrap", () => {
    expect.hasAssertions();

    const onChangeIndex = vi.fn((): void => {}),
      entries = [note({ id: 1 }), note({ id: 2 })];

    render(
      <Slideshow
        currentIndex={1}
        notes={entries}
        onChangeIndex={onChangeIndex}
        onClose={() => {}}
      />,
    );

    expectLastNextTurnInert();

    fireEvent.keyDown(testWindow, { key: "ArrowRight" });

    expect(onChangeIndex).not.toHaveBeenCalled();

    // Home still reaches the other edge of the set.
    fireEvent.keyDown(testWindow, { key: "Home" });

    expect(onChangeIndex).toHaveBeenCalledWith(0);
  });

  test("the first note's previous turn is inert and says the set starts", () => {
    expect.hasAssertions();

    slideshow({
      properties: {
        notes: [note({ id: 1 }), note({ id: 2 })],
      },
    });

    const previous = screen.getByRole("button", { name: /^Previous note/ });

    expect(previous).toBeDisabled();
    expect(previous).toHaveTextContent("Start of set");
  });
});
