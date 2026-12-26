import { expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import noop from "../support/noop";

const { makeImage, makeNote } = fixturesModule,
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
        onChangeIndex={noop}
        onClose={noop}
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
  expectLastNextTurnInert = function expectLastNextTurnInert(): void {
    const next = screen.getByRole("button", { name: /^Next note/ });

    expect(next).toBeDisabled();
    expect(next).toHaveTextContent("End of set");
  },
  makeWalkImage = function makeWalkImage(
    path: string,
    variant: "full" | "thumbnail",
  ): ReturnType<typeof makeImage> {
    return makeImage({ localPath: path, type: "front", variant });
  },
  makeWalkNote = function makeWalkNote(
    id: number,
    denomination: string,
    prefix: string,
  ): ReturnType<typeof note> {
    return note({
      denomination,
      id,
      images: [
        makeWalkImage(`/${prefix}-thumb.jpg`, "thumbnail"),
        makeWalkImage(`/${prefix}-full.jpg`, "full"),
      ],
    });
  },
  setupWalkPlate = function setupWalkPlate(): {
    notes: DomainTypes.Note[];
    rerender: (ui: LockedReactNode) => void;
  } {
    vi.useFakeTimers();
    const first = makeWalkNote(1, "1 Leu", "front"),
      second = makeWalkNote(2, "5 Lei", "next"),
      rendered = render(
        <Slideshow
          currentIndex={0}
          notes={[first, second]}
          onChangeIndex={vi.fn<() => void>()}
          onClose={vi.fn<() => void>()}
        />,
      );

    return { notes: [first, second], rerender: rendered.rerender };
  },
  slideshowSupport = {
    DETAIL_VALUE_COUNT,
    DISCRETE_SETTLE_MS,
    PACED_MOVE_INTERVAL_MS,
    PRESS_COUNT,
    expectLastNextTurnInert,
    expectReloadedNextPlate,
    expectScrapedCuratedDetails,
    expectScrapedDisclosure,
    expectUnloadedFullPlate,
    naturalSize,
    note,
    plate,
    required,
    setupWalkPlate,
    slideshow,
  };

export default slideshowSupport;
