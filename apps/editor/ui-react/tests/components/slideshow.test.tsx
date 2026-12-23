import type { ComponentProps, JSX } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import testWindow from "../support/window";
import toastModule from "../../src/components/toast";
import userEvent from "@testing-library/user-event";

var { makeImage, makeNote } = fixturesModule,
  { ToastProvider } = toastModule;

const NATURAL_WIDTH = 2000,
  NATURAL_HEIGHT = 1000,
  PLATE_WIDTH = 500,
  PLATE_HEIGHT = 250,
  WRAP_WIDTH = 800,
  WRAP_HEIGHT = 600,
  DETAIL_VALUE_COUNT = 4,
  PRESS_COUNT = 5,
  PACED_MOVE_INTERVAL_MS = 200,
  DISCRETE_SETTLE_MS = 120,
  required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected element to be present");
    }
    return value;
  },
  note = function note(
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "P-1",
      denomination: "1 Leu",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1920",
      notes: "Crisp paper.",
      serial: "A1",
      updated_at: "2026-01-01T00:00:00Z",
      ...overrides,
    });
  },
  slideshow = function slideshow({
    noteOverrides = {},
    properties = {},
  }: {
    readonly noteOverrides?: Readonly<Partial<DomainTypes.Note>>;
    readonly properties?: Readonly<Partial<ComponentProps<typeof Slideshow>>>;
  } = {}): ReturnType<typeof render> {
    const entry = note(noteOverrides);

    return render(
      <Slideshow
        currentIndex={0}
        notes={[entry]}
        onChangeIndex={() => {}}
        onClose={() => {}}
        {...properties}
      />,
    );
  },
  plate = function plate(width: number, height: number): DOMRect {
    return {
      bottom: height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    };
  },
  naturalSize = function naturalSize(
    image: LockedHTMLImageElement,
    width: number,
    height: number,
  ): void {
    Object.defineProperties(image, {
      naturalHeight: {
        configurable: true,
        value: height,
      },
      naturalWidth: {
        configurable: true,
        value: width,
      },
    });
  },
  expectScrapedCuratedDetails = function expectScrapedCuratedDetails(
    curated: LockedElement | null,
    expectedTexts: readonly string[],
  ): void {
    for (const text of expectedTexts) {
      expect(curated).toHaveTextContent(text);
    }

    expect(curated).not.toHaveTextContent("Cert No");
  },
  expectScrapedDisclosure = function expectScrapedDisclosure(
    summaryText: string,
    moreTexts: readonly string[],
    excluded: string,
  ): void {
    const more = required(document.querySelector(".scraped-details-more"));

    expect(more.querySelector("summary")).toHaveTextContent(summaryText);

    for (const text of moreTexts) {
      expect(more).toHaveTextContent(text);
    }

    expect(more).not.toHaveTextContent(excluded);
  },
  expectUnloadedFullPlate = function expectUnloadedFullPlate(
    full: LockedElement,
  ): void {
    expect(full).toHaveAttribute(
      "src",
      "/front-full.jpg?v=2026-01-01T00%3A00%3A00Z&w=1600",
    );
    expect(full).not.toHaveClass("slide-plate-full--loaded");
    expect(document.querySelector(".image-loading-spinner")).not.toBeNull();
  },
  expectReloadedNextPlate = function expectReloadedNextPlate(
    firstFull: LockedElement,
  ): void {
    const nextFull = required(document.querySelector(".slide-plate-full"));

    expect(nextFull).not.toBe(firstFull);
    expect(nextFull).toHaveAttribute(
      "src",
      "/next-full.jpg?v=2026-01-01T00%3A00%3A00Z&w=1600",
    );
    expect(nextFull).not.toHaveClass("slide-plate-full--loaded");

    fireEvent.load(nextFull);

    expect(nextFull).toHaveClass("slide-plate-full--loaded");
  },
  zoomPreviewNotes = function zoomPreviewNotes(): readonly DomainTypes.Note[] {
    return [
      note({
        id: 1,
        images: [
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
          makeImage({
            localPath: "/back-full.jpg",
            type: "back",
            variant: "full",
          }),
        ],
      }),
      note({
        id: 2,
        images: [
          makeImage({
            localPath: "/second-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    ];
  },
  zoomPreviewAt = function zoomPreviewAt(
    notes: readonly DomainTypes.Note[],
    currentIndex: number,
    previewKind: string,
  ): JSX.Element {
    return (
      <Slideshow
        currentIndex={currentIndex}
        notes={notes}
        onChangeIndex={() => {}}
        onClose={() => {}}
        previewKind={previewKind}
      />
    );
  },
  configureZoomPlate = function configureZoomPlate(
    image: LockedHTMLImageElement,
  ): void {
    naturalSize(image, NATURAL_WIDTH, NATURAL_HEIGHT);
    Reflect.set(image, "getBoundingClientRect", () =>
      plate(PLATE_WIDTH, PLATE_HEIGHT),
    );
    required(
      document.querySelector<HTMLElement>(".image-popover-image-wrap"),
    ).getBoundingClientRect = (): DOMRect => plate(WRAP_WIDTH, WRAP_HEIGHT);
  },
  expectZoomKeptAcrossFaces = async function expectZoomKeptAcrossFaces(
    notes: readonly DomainTypes.Note[],
  ): Promise<void> {
    const { rerender } = render(zoomPreviewAt(notes, 0, "front")),
      image = required(
        await waitFor(() => {
          const full = document.querySelector<HTMLImageElement>(
            ".image-popover-full",
          );

          expect(full).not.toBeNull();

          return full;
        }),
      );

    configureZoomPlate(image);
    fireEvent.load(image);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));

    expect(image.style.width).toBe("625px");

    // The same note's back face keeps the scale.
    rerender(zoomPreviewAt(notes, 0, "back"));

    expect(image.style.width).toBe("625px");

    // The next note starts again at Fit.
    rerender(zoomPreviewAt(notes, 1, "front"));

    expect(image.style.width).toBe("");
  },
  missingSideEntries =
    function missingSideEntries(): readonly DomainTypes.Note[] {
      return [
        note({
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
    },
  missingSideSlideshow = function missingSideSlideshow({
    entries,
    onClosePreview,
    onEdit,
    onMovePreview,
    previewKind,
  }: {
    readonly entries: readonly DomainTypes.Note[];
    readonly onClosePreview: ComponentProps<typeof Slideshow>["onClosePreview"];
    readonly onEdit: ComponentProps<typeof Slideshow>["onEdit"];
    readonly onMovePreview: ComponentProps<typeof Slideshow>["onMovePreview"];
    readonly previewKind: ComponentProps<typeof Slideshow>["previewKind"];
  }): JSX.Element {
    return (
      <Slideshow
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        onClosePreview={onClosePreview}
        onEdit={onEdit}
        onMovePreview={onMovePreview}
        previewKind={previewKind}
      />
    );
  },
  setupMissingSidePreview =
    function setupMissingSidePreview(): MissingSideController {
      const onClosePreview = vi.fn((_id: number): void => {}),
        onEdit = vi.fn((_id: number): void => {}),
        onMovePreview = vi.fn((_offset: number): void => {}),
        entries = missingSideEntries(),
        rendered = render(
          missingSideSlideshow({
            entries,
            onClosePreview,
            onEdit,
            onMovePreview,
            previewKind: "front",
          }),
        );
      return {
        entries,
        onClosePreview,
        onEdit,
        onMovePreview,
        rerender: rendered.rerender,
      };
    },
  requirePopover = function requirePopover(): PopoverQueries {
    return within(
      required(document.querySelector<HTMLElement>(".image-popover-overlay")),
    );
  },
  expectMissingSideFront = function expectMissingSideFront(
    controller: MissingSideController,
  ): void {
    expect(document.querySelector(".note-counter-value")).toHaveTextContent(
      "1 / 2",
    );

    fireEvent.click(
      requirePopover().getByRole("button", { name: "Show next image" }),
    );

    expect(controller.onMovePreview).toHaveBeenCalledWith(1);
  },
  expectMissingSideBackControl = function expectMissingSideBackControl(
    popover: ReturnType<typeof requirePopover>,
    controller: MissingSideController,
  ): void {
    const back = popover.getByRole("button", { name: "Back" });

    expect(back).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(popover.getByRole("button", { name: "Edit note" }));

    expect(controller.onClosePreview).toHaveBeenCalledWith(1);
    expect(controller.onEdit).toHaveBeenCalledWith(1);
  },
  expectMissingSideBackInert = function expectMissingSideBackInert(
    controller: MissingSideController,
  ): void {
    controller.rerender(
      missingSideSlideshow({
        entries: controller.entries,
        onClosePreview: controller.onClosePreview,
        onEdit: controller.onEdit,
        onMovePreview: controller.onMovePreview,
        previewKind: "back",
      }),
    );

    const popover = requirePopover();

    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(popover.queryByRole("group", { name: "Image zoom" })).toBeNull();

    expectMissingSideBackControl(popover, controller);
  },
  expectLastNextTurnInert = function expectLastNextTurnInert(): void {
    const next = screen.getByRole("button", { name: /^Next note/ });

    expect(next).toBeDisabled();
    expect(next).toHaveTextContent("End of set");
  },
  setupWalkPlate = function setupWalkPlate(): {
    notes: DomainTypes.Note[];
    rerender: (ui: LockedReactNode) => void;
  } {
    vi.useFakeTimers();
    const first = note({
        id: 1,
        images: [
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
      second = note({
        denomination: "5 Lei",
        id: 2,
        images: [
          makeImage({
            localPath: "/next-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/next-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
      rendered = render(
        <Slideshow
          currentIndex={0}
          notes={[first, second]}
          onChangeIndex={() => {}}
          onClose={() => {}}
        />,
      );

    return { notes: [first, second], rerender: rendered.rerender };
  },
  registerSlideCardScrapeTests = function registerSlideCardScrapeTests(): void {
    test("a note without images gets one empty state, not two placeholders", () => {
      expect.hasAssertions();

      slideshow();

      expect(document.querySelectorAll(".slide-empty-state")).toHaveLength(1);
      expect(document.querySelectorAll(".slide-thumb-btn")).toHaveLength(0);
      expect(screen.queryByText("Front")).toBeNull();
      expect(screen.queryByText("Back")).toBeNull();
    });

    test("an empty denomination reads as Untitled note", () => {
      expect.hasAssertions();

      slideshow({ noteOverrides: { denomination: "" } });

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Untitled note",
      );
    });

    test("the curated scraped details sit on the slide and the rest in the disclosure", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          scraped_data: {
            catalog_number: "P-1",
            cert_no: "12345",
            country: "Romania",
            date: "1920",
            grade: "65",
            page_comments: "Guaranteed genuine.",
            population: 12,
            source_url: "https://www.pmgnotes.com/certlookup/12345",
          },
        },
      });

      const curated = document.querySelector(".scraped-details-grid--curated");

      expectScrapedCuratedDetails(curated, [
        "Country: Romania",
        "Catalog: P-1",
        "Date: 1920",
        "Grade: 65",
        "Comment: Guaranteed genuine.",
      ]);
      expectScrapedDisclosure(
        "Scraped details · 3",
        ["Cert No: 12345", "Population: 12", "Source: www.pmgnotes.com"],
        "https://www.pmgnotes.com/certlookup/12345",
      );
    });

    test("a PCGS banknote detail is the curated comment", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          grading_company: "PCGS",
          scraped_data: {
            banknote_details: "Crisp, bright paper.",
            country: "Romania",
            source_url: "https://www.pcgs.com/banknotes/cert/999",
          },
        },
      });

      const curated = document.querySelector(".scraped-details-grid--curated");

      expect(curated).toHaveTextContent("Comment: Crisp, bright paper.");
      expect(document.querySelector(".scraped-details-more")).toHaveTextContent(
        "Scraped details · 1",
      );
    });

    test("a synonym with a different value stays in the disclosure", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          scraped_data: {
            country: "Romania",
            region: "Wallachia",
            source_url: "https://www.pmgnotes.com/certlookup/12345",
          },
        },
      });

      const curated = document.querySelector(".scraped-details-grid--curated");

      expect(curated).toHaveTextContent("Country: Romania");
      expect(curated).not.toHaveTextContent("Wallachia");

      {
        const more = document.querySelector(".scraped-details-more");

        expect(more).toHaveTextContent("Region: Wallachia");
        expect(more).toHaveTextContent("Scraped details · 2");
      }
    });

    test("a note without scraped data shows neither panel nor disclosure", () => {
      expect.hasAssertions();

      slideshow();

      expect(document.querySelector(".scraped-details-panel")).toBeNull();
      expect(document.querySelector(".scraped-details-more")).toBeNull();
    });
  },
  registerSlideCardPlateTests = function registerSlideCardPlateTests(): void {
    test("a front plate paints its thumbnail before the full scan loads", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          images: [
            makeImage({
              localPath: "/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        },
      });

      expect(
        screen.getByRole("img", { name: "1 Leu - P-1, Front" }),
      ).toHaveAttribute("src", "/front-thumb.jpg?v=2026-01-01T00%3A00%3A00Z");

      const full = required(document.querySelector(".slide-plate-full"));
      expectUnloadedFullPlate(full);

      fireEvent.load(full);

      expect(full).toHaveClass("slide-plate-full--loaded");
      expect(document.querySelector(".image-loading-spinner")).toBeNull();

      expect(document.querySelectorAll(".slide-thumb-btn")).toHaveLength(2);
      expect(document.querySelector(".slide-empty-state")).toBeNull();
    });

    test("switching notes returns to the new thumbnail until its full scan loads", () => {
      expect.hasAssertions();

      const first = note({
          id: 1,
          images: [
            makeImage({
              localPath: "/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        }),
        second = note({
          denomination: "5 Lei",
          id: 2,
          images: [
            makeImage({
              localPath: "/next-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/next-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        }),
        { rerender } = render(
          <Slideshow
            currentIndex={0}
            notes={[first, second]}
            onChangeIndex={() => {}}
            onClose={() => {}}
          />,
        ),
        firstFull = required(document.querySelector(".slide-plate-full"));
      fireEvent.load(firstFull);

      rerender(
        <Slideshow
          currentIndex={1}
          notes={[first, second]}
          onChangeIndex={() => {}}
          onClose={() => {}}
        />,
      );

      expectReloadedNextPlate(firstFull);
    });

    test("the popover keeps the full scan while the room paints a preview", async () => {
      expect.hasAssertions();

      const decode = vi.fn(async () => {});
      HTMLImageElement.prototype.decode = decode;

      try {
        slideshow({
          noteOverrides: {
            images: [
              makeImage({
                localPath: "/front-thumb.jpg",
                type: "front",
                variant: "thumbnail",
              }),
              makeImage({
                localPath: "/front-full.jpg",
                type: "front",
                variant: "full",
              }),
            ],
          },
          properties: { previewKind: "front" },
        });

        await waitFor(() => {
          expect(document.querySelector(".image-popover-full")).toHaveAttribute(
            "src",
            "/front-full.jpg?v=2026-01-01T00%3A00%3A00Z",
          );
        });
      } finally {
        Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
      }
    });

    test("an unloaded full plate pauses while the preview covers the room", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          images: [
            makeImage({
              localPath: "/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        },
        properties: { previewKind: "front" },
      });

      expect(document.querySelector(".image-popover-overlay")).not.toBeNull();
      expect(document.querySelector(".slide-plate-thumb")).not.toBeNull();
      expect(document.querySelector(".slide-plate-full")).toBeNull();
    });

    test("enter on the scraped-details summary does not open the preview", () => {
      expect.hasAssertions();

      const onOpenPreview = vi.fn((): void => {});

      slideshow({
        noteOverrides: {
          scraped_data: {
            cert_no: "12345",
            source_url: "https://www.pmgnotes.com/certlookup/12345",
          },
        },
        properties: { onOpenPreview },
      });

      {
        const summary = required(
          document.querySelector<HTMLElement>(".scraped-details-more summary"),
        );
        summary.focus();
        fireEvent.keyDown(summary, { key: "Enter" });
      }

      expect(onOpenPreview).not.toHaveBeenCalled();
    });
  },
  header = (): Element | null =>
    document.querySelector(".slideshow-collection-name"),
  registerCatalogueHeaderTests = function registerCatalogueHeaderTests(): void {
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
      expect(
        document.querySelector(".slideshow-filter-chip"),
      ).toHaveTextContent("Grade 65");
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
  },
  registerCatalogueWalkTests = function registerCatalogueWalkTests(): void {
    test("the End key reaches the last note even though the turns stop there", () => {
      expect.hasAssertions();

      const onChangeIndex = vi.fn((): void => {});

      slideshow({
        properties: {
          notes: [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
          onChangeIndex,
        },
      });

      fireEvent.keyDown(testWindow, { key: "End" });

      expect(onChangeIndex).toHaveBeenCalledWith(2);
    });

    test("enter skips a failed plate and opens the face that still loads", () => {
      expect.hasAssertions();

      const onOpenPreview = vi.fn((): void => {});

      slideshow({
        noteOverrides: {
          images: [
            makeImage({
              localPath: "/missing/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/back-thumb.jpg",
              type: "back",
              variant: "thumbnail",
            }),
          ],
        },
        properties: { onOpenPreview },
      });

      fireEvent.error(required(document.querySelector(".slide-plate-thumb")));
      fireEvent.keyDown(testWindow, { key: "Enter" });

      expect(onOpenPreview).toHaveBeenCalledWith(1, "back");
    });

    test("a read-only room keeps the set header but drops Add and Edit", () => {
      expect.hasAssertions();

      slideshow({
        properties: { collectionName: "All notes", readOnly: true },
      });

      expect(screen.getByText("All notes")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Add before this note" }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();
      expect(
        screen.getByRole("button", { name: "Copy fields" }),
      ).toBeInTheDocument();
    });

    test("copy fields raises the success toast", async () => {
      expect.hasAssertions();

      const user = userEvent.setup(),
        onCopy = vi.fn((): void => {});

      render(
        <ToastProvider>
          <Slideshow
            currentIndex={0}
            notes={[note()]}
            onChangeIndex={() => {}}
            onClose={() => {}}
            onCopy={onCopy}
          />
        </ToastProvider>,
      );

      await user.click(screen.getByRole("button", { name: "Copy fields" }));

      await expect(
        screen.findByText("Note fields copied"),
      ).resolves.toBeInTheDocument();
      // Success confirms with the toast; it must not clear an earlier failure
      // Banner behind the room.
      expect(onCopy).not.toHaveBeenCalled();
    });

    test("a failed copy keeps the danger line", async () => {
      expect.hasAssertions();

      const user = userEvent.setup(),
        onCopy = vi.fn((): void => {}),
        writeText = vi
          .spyOn(navigator.clipboard, "writeText")
          .mockRejectedValue(new Error("denied"));

      try {
        render(
          <Slideshow
            currentIndex={0}
            notes={[note()]}
            onChangeIndex={() => {}}
            onClose={() => {}}
            onCopy={onCopy}
          />,
        );

        await user.click(screen.getByRole("button", { name: "Copy fields" }));

        await waitFor(() => {
          expect(onCopy).toHaveBeenCalledWith(
            "Could not copy note details to clipboard.",
          );
        });
      } finally {
        writeText.mockRestore();
      }
    });

    test("a plate whose image failed keeps its geometry and cannot be previewed", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          images: [
            makeImage({
              localPath: "/missing/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
          ],
        },
      });

      fireEvent.error(required(document.querySelector(".slide-plate-thumb")));

      expect(screen.getByText("Image unavailable")).toBeInTheDocument();
      expect(screen.getByText("front-thumb.jpg")).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Front image unavailable: front-thumb.jpg",
        }),
      ).toBeDisabled();
    });

    test("an empty value reads as the table's muted dash", () => {
      expect.hasAssertions();

      slideshow({
        noteOverrides: {
          catalog_number: "",
          grade: "",
          issue_date: "",
          serial: "",
          watermark: "",
        },
      });

      const values = document.querySelectorAll(".detail-grid p");

      expect(values).toHaveLength(DETAIL_VALUE_COUNT);

      for (const value of values) {
        expect(value.querySelector(".muted")).toHaveTextContent("-");
      }

      expect(document.querySelector(".slide-issue .muted")).toHaveTextContent(
        "-",
      );
    });

    test("a note without a body renders no body line", () => {
      expect.hasAssertions();

      slideshow({ noteOverrides: { notes: "" } });

      expect(document.querySelector(".slide-notes")).toBeNull();
    });
  };

interface MissingSideController {
  readonly entries: readonly DomainTypes.Note[];
  readonly onClosePreview: (id: number) => void;
  readonly onEdit: (id: number) => void;
  readonly onMovePreview: (offset: number) => void;
  readonly rerender: (ui: LockedReactNode) => void;
}

interface PopoverQueries {
  readonly getByRole: typeof screen.getByRole;
  readonly queryByRole: typeof screen.queryByRole;
}

describe("slideshow slide card", () => {
  registerSlideCardScrapeTests();
  registerSlideCardPlateTests();
});

describe("image popover over the slideshow", () => {
  test("keeps the zoom across a note's faces and resets on the next note", async () => {
    expect.hasAssertions();

    const decode = vi.fn(async () => {});
    HTMLImageElement.prototype.decode = decode;

    try {
      await expectZoomKeptAcrossFaces(zoomPreviewNotes());
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
  });

  test("the side toggle pages to the note's other face", async () => {
    expect.hasAssertions();

    const onMovePreview = vi.fn((): void => {}),
      entries = [
        note({
          id: 1,
          images: [
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
            makeImage({
              localPath: "/back-full.jpg",
              type: "back",
              variant: "full",
            }),
          ],
        }),
      ],
      { rerender } = render(
        <Slideshow
          currentIndex={0}
          notes={entries}
          onChangeIndex={() => {}}
          onClose={() => {}}
          onMovePreview={onMovePreview}
          previewKind="front"
        />,
      );

    fireEvent.click(requirePopover().getByRole("button", { name: "Back" }));

    expect(onMovePreview).toHaveBeenCalledWith(1);

    rerender(
      <Slideshow
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        onMovePreview={onMovePreview}
        previewKind="back"
      />,
    );

    fireEvent.click(requirePopover().getByRole("button", { name: "Front" }));

    // A second move inside the pacing interval lands on the trailing edge.
    await waitFor(() => {
      expect(onMovePreview).toHaveBeenLastCalledWith(-1);
    });
  });

  test("a missing side shows the empty state and an inert side toggle", () => {
    expect.hasAssertions();

    const controller = setupMissingSidePreview();

    // The slideshow keeps both flat slots even though the note has one image,
    // So the missing back is still a page the counter and arrows reach.
    expectMissingSideFront(controller);
    expectMissingSideBackInert(controller);
  });
});

describe("slideshow catalogue page", () => {
  registerCatalogueHeaderTests();
  registerCatalogueWalkTests();
});

describe("slideshow walking", () => {
  test("a held arrow key moves at most once per pacing interval", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onChangeIndex = vi.fn((): void => {});

    slideshow({
      properties: {
        notes: [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
        onChangeIndex,
      },
    });

    act(() => {
      for (let press = 0; press < PRESS_COUNT; press += 1) {
        fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      }
    });

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(PACED_MOVE_INTERVAL_MS - 1);
    });

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    // The newest press in the window still runs.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  });

  test("the Home key cancels a pending walk move", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onChangeIndex = vi.fn((): void => {}),
      entries = [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
      { rerender } = render(
        <Slideshow
          currentIndex={0}
          notes={entries}
          onChangeIndex={onChangeIndex}
          onClose={() => {}}
        />,
      );

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    });
    rerender(
      <Slideshow
        currentIndex={1}
        notes={entries}
        onChangeIndex={onChangeIndex}
        onClose={() => {}}
      />,
    );

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      fireEvent.keyDown(testWindow, { key: "Home" });
    });

    expect(onChangeIndex).toHaveBeenLastCalledWith(0);

    act(() => {
      vi.advanceTimersByTime(PACED_MOVE_INTERVAL_MS);
    });

    // The pending ArrowRight must not undo Home.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  });

  test("a full plate waits for the walk to settle", () => {
    expect.hasAssertions();

    const setup = setupWalkPlate();

    expect(document.querySelector(".slide-plate-full")).not.toBeNull();

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    });
    setup.rerender(
      <Slideshow
        currentIndex={1}
        notes={setup.notes}
        onChangeIndex={() => {}}
        onClose={() => {}}
      />,
    );

    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).toBeNull();
    expect(document.querySelector(".slide-plate-thumb")).toHaveAttribute(
      "src",
      "/next-thumb.jpg?v=2026-01-01T00%3A00%3A00Z",
    );

    act(() => {
      vi.advanceTimersByTime(DISCRETE_SETTLE_MS);
    });

    expect(document.querySelector(".slide-plate-full")).toHaveAttribute(
      "src",
      "/next-full.jpg?v=2026-01-01T00%3A00%3A00Z&w=1600",
    );
  });
});
