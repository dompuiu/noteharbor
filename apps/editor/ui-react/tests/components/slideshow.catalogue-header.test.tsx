import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import slideshowSupport from "./slideshow.support";
import testWindow from "../support/window";

const { makeImage } = fixturesModule,
  { expectLastNextTurnInert, note, slideshow } = slideshowSupport,
  header = (): Element | null =>
    document.querySelector(".slideshow-collection-name"),
  filterWalkEntries = function filterWalkEntries(): readonly ReturnType<
    typeof note
  >[] {
    return [
      note({ id: 1 }),
      note({ denomination: "5 Lei", id: 2, issue_date: "1900" }),
      note({ denomination: "10 Lei", id: 3, issue_date: "1910" }),
    ];
  },
  setupFilterWalkSlideshow = function setupFilterWalkSlideshow(): void {
    slideshow({
      properties: {
        collectionName: "John's collection",
        currentIndex: 2,
        filterConditions: [
          { field: "grade", id: "chip-1", negated: false, value: "65" },
        ],
        notes: filterWalkEntries(),
      },
    });
  },
  filterWalkScenario = function filterWalkScenario(): void {
    setupFilterWalkSlideshow();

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
  },
  perNoteEntries = function perNoteEntries(): readonly ReturnType<
    typeof note
  >[] {
    return [
      note({ collection_id: 7, collection_name: "Vault", id: 1 }),
      note({ collection_id: 8, collection_name: "Inflation", id: 2 }),
    ];
  },
  renderAllNotesSlideshow = function renderAllNotesSlideshow(
    entries: readonly ReturnType<typeof note>[],
    currentIndex: number,
  ): ReturnType<typeof Slideshow> {
    return (
      <Slideshow
        collectionName="All notes"
        currentIndex={currentIndex}
        notes={entries}
        onChangeIndex={vi.fn<() => void>()}
        onClose={vi.fn<() => void>()}
        perNoteCollection
      />
    );
  },
  perNoteCollectionScenario = function perNoteCollectionScenario(): void {
    const entries = perNoteEntries(),
      { rerender } = slideshow({
        properties: {
          collectionName: "All notes",
          notes: entries,
          perNoteCollection: true,
        },
      });

    expect(header()).toHaveTextContent("Vault");

    rerender(renderAllNotesSlideshow(entries, 1));

    expect(header()).toHaveTextContent("Inflation");
    expect(screen.queryByText("All notes")).toBeNull();
  },
  showcaseLabelScenario = function showcaseLabelScenario(): void {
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
  },
  collectionMapScenario = function collectionMapScenario(): void {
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
  },
  frontFullImage = function frontFullImage(): ReturnType<typeof makeImage> {
    return makeImage({
      localPath: "/front-full.jpg",
      type: "front",
      variant: "full",
    });
  },
  renderPopoverSlideshow = function renderPopoverSlideshow(
    collectionName: string,
    entries: readonly ReturnType<typeof note>[],
    collectionNames?: Readonly<Record<number, string>>,
  ): ReturnType<typeof render> {
    return render(
      <Slideshow
        collectionName={collectionName}
        collectionNames={collectionNames}
        currentIndex={0}
        notes={entries}
        onChangeIndex={vi.fn<() => void>()}
        onClose={vi.fn<() => void>()}
        previewKind="front"
      />,
    );
  },
  popoverCollectionScenario = function popoverCollectionScenario(): void {
    const entries = [
      note({
        collection_id: 7,
        collection_name: "Vault",
        id: 1,
        images: [frontFullImage()],
      }),
    ];

    renderPopoverSlideshow("All notes", entries);

    expect(
      document.querySelector(".image-popover-collection-name"),
    ).toHaveTextContent("Vault");
  },
  popoverMapScenario = function popoverMapScenario(): void {
    const entries = [
      note({
        collection_id: 7,
        id: 1,
        images: [frontFullImage()],
      }),
    ];

    renderPopoverSlideshow("A showcase", entries, { 7: "Vault" });

    expect(
      document.querySelector(".image-popover-collection-name"),
    ).toHaveTextContent("Vault");
  },
  expectTurnNames = function expectTurnNames(): void {
    const turns = document.querySelectorAll(".slideshow-turn-name");

    expect(turns[0]).toHaveTextContent("1 Leu 1914");
    expect(turns[1]).toHaveTextContent("10 Lei 1930");
  },
  turnNamesScenario = function turnNamesScenario(): void {
    const entries = [
      note({ denomination: "1 Leu", id: 1, issue_date: "1914" }),
      note({ denomination: "5 Lei", id: 2, issue_date: "1920" }),
      note({ denomination: "10 Lei", id: 3, issue_date: "1930" }),
    ];

    slideshow({ properties: { currentIndex: 1, notes: entries } });

    expectTurnNames();
  },
  renderLastNoteSlideshow = function renderLastNoteSlideshow(
    onChangeIndex: (updater: number | ((current: number) => number)) => void,
  ): ReturnType<typeof render> {
    const entries = [note({ id: 1 }), note({ id: 2 })];

    return render(
      <Slideshow
        currentIndex={1}
        notes={entries}
        onChangeIndex={onChangeIndex}
        onClose={vi.fn<() => void>()}
      />,
    );
  },
  inertNextScenario = function inertNextScenario(): void {
    const onChangeIndex = vi.fn<() => void>();
    renderLastNoteSlideshow(onChangeIndex);

    expectLastNextTurnInert();

    fireEvent.keyDown(testWindow, { key: "ArrowRight" });

    expect(onChangeIndex).not.toHaveBeenCalled();

    // Home still reaches the other edge of the set.
    fireEvent.keyDown(testWindow, { key: "Home" });

    expect(onChangeIndex).toHaveBeenCalledWith(0);
  },
  inertPreviousScenario = function inertPreviousScenario(): void {
    slideshow({
      properties: {
        notes: [note({ id: 1 }), note({ id: 2 })],
      },
    });

    const previous = screen.getByRole("button", { name: /^Previous note/ });

    expect(previous).toBeDisabled();
    expect(previous).toHaveTextContent("Start of set");
  },
  registerHeaderTests = function registerHeaderTests(): void {
    test("the header names the set, the filter and the walk", () => {
      expect.hasAssertions();

      filterWalkScenario();
    });

    test("all notes' header names the note's own collection over its set label", () => {
      expect.hasAssertions();

      perNoteCollectionScenario();
    });

    test("a Showcase's header keeps its set label instead of a note's collection", () => {
      expect.hasAssertions();

      showcaseLabelScenario();
    });
  },
  registerCollectionTests = function registerCollectionTests(): void {
    test("all notes' header falls back to the caller's collection-name map", () => {
      expect.hasAssertions();

      collectionMapScenario();
    });

    test("the popover names the note's own collection over the screen's set", () => {
      expect.hasAssertions();

      popoverCollectionScenario();
    });

    test("the popover falls back to the caller's collection-name map", () => {
      expect.hasAssertions();

      popoverMapScenario();
    });
  },
  registerTurnTests = function registerTurnTests(): void {
    test("the foot names the neighbours", () => {
      expect.hasAssertions();

      turnNamesScenario();
    });

    test("the last note's next turn is inert and the arrow does not wrap", () => {
      expect.hasAssertions();

      inertNextScenario();
    });

    test("the first note's previous turn is inert and says the set starts", () => {
      expect.hasAssertions();

      inertPreviousScenario();
    });
  };

describe("slideshow catalogue page", () => {
  registerHeaderTests();
  registerCollectionTests();
  registerTurnTests();
});
