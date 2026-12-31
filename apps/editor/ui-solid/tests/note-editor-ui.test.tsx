/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/complexity, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/no-unused-vars, eslint/one-var, eslint/prefer-destructuring, eslint/sort-imports, eslint/sort-keys, solid/no-react-specific-props, typescript/explicit-function-return-type, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, typescript/unbound-method, unicorn-js/consistent-arrow-return-style, unicorn-js/no-unnecessary-parameters, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test -- Note editor subcomponents share counter, picker, position, scraped detail, and image slot interaction cases. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import CollectionPositionFields from "../src/components/collection-position-fields";
import NoteCounter from "../src/components/note-counter";
import NoteImageSlots from "../src/components/note-form/note-image-slots";
import ScrapeConflictOverlay from "../src/components/note-form/scrape-conflict-overlay";
import ScrapedDetailsPanel from "../src/components/note-form/scraped-details-panel";
import PositionPicker from "../src/components/position-picker";
import ScrapedSlideDetailsPanel from "../src/components/scraped-details-panel";
import useNoteImages from "../src/lib/use-note-images";
import fixturesModule from "./support/fixtures";
import requireElement from "./support/dom";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites, resolveStagedWrites } = solidHarness,
  { makeCollection, makeImage, makeNote, makeTag } = fixturesModule,
  zeroRect = function zeroRect(): DOMRect {
    return {
      bottom: 0,
      height: 0,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 0,
      width: 0,
      x: 0,
      y: 0,
    };
  },
  rect = function rect(top: number, width: number, height: number): DOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: 0 + width,
      toJSON: () => ({}),
      top,
      width,
      x: 0,
      y: top,
    };
  };

describe("note counter", () => {
  test("renders light, dark, and add variants with arrows and jump editing", () => {
    expect.hasAssertions();

    const onJump = vi.fn(),
      onNext = vi.fn(),
      onPrevious = vi.fn(),
      { unmount } = render(() => {
        return (
          <NoteCounter
            canGoNext={false}
            canGoPrevious={true}
            countNoun="Image"
            jumpLabel="Current note position"
            onJump={onJump}
            onNext={onNext}
            onPrevious={onPrevious}
            position={3}
            total={5}
          />
        );
      });
    flushStagedWrites();

    expect(screen.getByText("Image")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit previous note" }));

    expect(onPrevious).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Edit next note" }),
    ).toBeDisabled();

    const value = screen.getByRole("textbox", {
      name: "Current note position",
    });
    fireEvent.focus(value);
    flushStagedWrites();
    const input = screen.getByRole("textbox", {
      name: "Current note position",
    }) as HTMLInputElement;

    expect(input.tagName).toBe("INPUT");

    fireEvent.input(input, { target: { value: "1x2" } });
    flushStagedWrites();

    expect(input.value).toBe("12");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Home" });
    fireEvent.keyDown(input, { key: "a" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onJump).toHaveBeenLastCalledWith(5);

    fireEvent.focus(value);
    // Enter commits and closes the edit input.
    fireEvent.click(value);
    flushStagedWrites();
    const input2 = screen.getByRole("textbox", {
      name: "Current note position",
    }) as HTMLInputElement;
    fireEvent.keyDown(input2, { key: "Enter" });

    expect(onJump).toHaveBeenLastCalledWith(5);

    fireEvent.click(value);
    flushStagedWrites();
    fireEvent.focus(
      screen.getByRole("textbox", { name: "Current note position" }),
    );
    fireEvent.keyDown(
      screen.getByRole("textbox", { name: "Current note position" }),
      { key: "Escape" },
    );
    flushStagedWrites();
    fireEvent.click(value);
    flushStagedWrites();
    fireEvent.blur(
      screen.getByRole("textbox", { name: "Current note position" }),
    );
    flushStagedWrites();
    unmount();

    const { unmount: unmountDark } = render(() => {
      return (
        <NoteCounter
          addMode
          position={undefined}
          separator=" of "
          total={0}
          valueRole="spinbutton"
          variant="dark"
        />
      );
    });
    flushStagedWrites();

    expect(document.querySelector(".note-counter-value")).toHaveTextContent(
      "? of 0",
    );
    expect(screen.queryByRole("button", { name: "Edit next note" })).toBeNull();

    unmountDark();

    const noJump = render(() => {
      return (
        <NoteCounter
          position={undefined}
          showArrows={false}
          total={3}
          valueRole="spinbutton"
          jumpLabel="Slide position"
        />
      );
    });
    flushStagedWrites();

    expect(document.querySelector(".note-counter-value")).toHaveTextContent(
      "- / 3",
    );
    expect(
      screen.queryByRole("button", { name: "Edit previous note" }),
    ).toBeNull();

    noJump.unmount();

    const spin = render(() => {
      return (
        <NoteCounter
          onJump={onJump}
          position={2}
          total={4}
          valueRole="spinbutton"
          jumpLabel="Slide position"
        />
      );
    });
    flushStagedWrites();
    const spinValue = screen.getByRole("spinbutton", {
      name: "Slide position",
    });

    expect(spinValue).toHaveAttribute("aria-valuenow", "2");
    expect(spinValue).toHaveAttribute("aria-valuetext", "2 of 4");

    fireEvent.click(spinValue);
    flushStagedWrites();
    fireEvent.blur(screen.getByRole("textbox", { name: "Slide position" }));
    spin.unmount();

    const emptyJump = render(() => {
      return (
        <NoteCounter
          onJump={onJump}
          position={1}
          total={2}
          jumpLabel="Empty jump"
        />
      );
    });
    flushStagedWrites();
    const emptyValue = screen.getByRole("textbox", { name: "Empty jump" });
    fireEvent.click(emptyValue);
    flushStagedWrites();
    const emptyInput = screen.getByRole("textbox", { name: "Empty jump" });
    fireEvent.keyDown(emptyInput, { key: "Enter" });

    expect(onJump).toHaveBeenCalled();

    emptyJump.unmount();
  });
});

describe("position picker", () => {
  test("filters notes, selects a note, scrolls the selection into view once, and handles empty states", () => {
    expect.hasAssertions();

    const onSelect = vi.fn(),
      notes = [
        makeNote({
          catalog_number: "C1",
          denomination: "One Leu",
          grade: "VF",
          id: 1,
          issue_date: "1920",
        }),
        makeNote({
          catalog_number: "C2",
          denomination: "Two Lei",
          id: 2,
          images: [makeImage({ type: "front", variant: "thumbnail" })],
        }),
        makeNote({ catalog_number: "C0", denomination: "", id: 3 }),
      ];
    let itemTop = 120;
    const rectSpy = vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function getRect(this: HTMLElement): DOMRect {
          if (this.classList.contains("position-picker-list")) {
            return rect(0, 200, 100);
          }
          if (this.classList.contains("position-picker-item")) {
            return rect(itemTop, 200, 20);
          }
          return zeroRect();
        }),
      { unmount } = render(() => {
        return (
          <PositionPicker notes={notes} onSelect={onSelect} selectedId={2} />
        );
      });
    flushStagedWrites();
    const list = requireElement(
      document.querySelector<HTMLElement>(".position-picker-list"),
    );

    expect(rectSpy).toHaveBeenCalled();
    expect(list.scrollTop).toBe(40);
    expect(screen.getByText("No denomination")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /One Leu/ }));

    expect(onSelect).toHaveBeenCalledWith(1);

    const filter = screen.getByRole("textbox", {
      name: "Filter by denomination or catalog number",
    });
    fireEvent.input(filter, { target: { value: "zzz" } });
    flushStagedWrites();

    expect(screen.getByText("No notes match.")).toBeInTheDocument();

    fireEvent.input(filter, { target: { value: "c2" } });
    flushStagedWrites();

    expect(screen.getByText("Two Lei")).toBeInTheDocument();

    unmount();

    itemTop = 10;
    const inside = render(() => {
      return (
        <PositionPicker notes={notes} onSelect={onSelect} selectedId={2} />
      );
    });
    flushStagedWrites();

    expect(
      document.querySelector<HTMLElement>(".position-picker-list")?.scrollTop,
    ).toBe(0);

    inside.unmount();

    itemTop = -20;
    const above = render(() => {
      return (
        <PositionPicker notes={notes} onSelect={onSelect} selectedId={2} />
      );
    });
    flushStagedWrites();

    expect(
      document.querySelector<HTMLElement>(".position-picker-list")?.scrollTop,
    ).toBe(-20);

    above.unmount();
    rectSpy.mockRestore();

    const { unmount: missing } = render(() => {
      return (
        <PositionPicker notes={[]} onSelect={onSelect} selectedId={undefined} />
      );
    });
    flushStagedWrites();

    expect(screen.getByText("No notes match.")).toBeInTheDocument();

    missing();
  });
});

describe("collection position fields", () => {
  test("shows selection, loading, error, empty, and ready position states", () => {
    expect.hasAssertions();

    const collections = [
        makeCollection({ id: 1, name: "Default" }),
        makeCollection({ id: 2, name: "Archive" }),
      ],
      noop = function noop(): void {
        return;
      },
      renderFields = function renderFields(
        selectedCollectionId: number | undefined,
        extra: Readonly<Record<string, unknown>> = {},
      ): ReturnType<typeof render> {
        const selected = (): number | undefined => selectedCollectionId;
        return render(() => {
          return (
            <CollectionPositionFields
              collections={collections}
              currentCollectionId={1}
              emptyPositionMessage="Only note"
              onCollectionChange={noop}
              onPositionModeChange={noop}
              onPositionReferenceChange={noop}
              onShowCollectionAfterChange={noop}
              positionMode="end"
              positionNotes={[makeNote({ id: 3, denomination: "Target" })]}
              positionReferenceId={undefined}
              selectedCollectionId={selected()}
              showAfterAction="saving"
              showCollectionAfter={true}
              {...extra}
            />
          );
        });
      };
    {
      const rendered = renderFields(undefined);
      flushStagedWrites();

      expect(
        screen.getByText(
          "Select a collection to set the note’s position and save.",
        ),
      ).toBeInTheDocument();

      rendered.unmount();
    }
    {
      const rendered = renderFields(1, { positionLoading: true });
      flushStagedWrites();

      expect(screen.getByText("Loading notes…")).toBeInTheDocument();

      rendered.unmount();
    }
    {
      const rendered = renderFields(1, { positionError: "load failed" });
      flushStagedWrites();

      expect(screen.getByText("load failed")).toBeInTheDocument();

      rendered.unmount();
    }
    {
      const rendered = renderFields(2, { positionNotes: [] });
      flushStagedWrites();

      expect(screen.getByText("Only note")).toBeInTheDocument();
      expect(screen.getByText("Show Archive after saving")).toBeInTheDocument();

      rendered.unmount();
    }
    {
      const onCollectionChange = vi.fn(),
        onPositionModeChange = vi.fn(),
        onPositionReferenceChange = vi.fn(),
        onShowCollectionAfterChange = vi.fn(),
        rendered = render(() => {
          return (
            <CollectionPositionFields
              collections={collections}
              currentCollectionId={1}
              onCollectionChange={onCollectionChange}
              onPositionModeChange={onPositionModeChange}
              onPositionReferenceChange={onPositionReferenceChange}
              onShowCollectionAfterChange={onShowCollectionAfterChange}
              positionMode="before"
              positionNotes={[makeNote({ id: 3, denomination: "Target" })]}
              positionReferenceId={undefined}
              selectedCollectionId={2}
              showAfterAction="moving"
              showCollectionAfter={false}
              showKeepPosition={true}
            />
          );
        });
      flushStagedWrites();

      expect(
        screen.getByText("Select a reference note from the list below."),
      ).toBeInTheDocument();

      const collectionInput = screen.getByRole("combobox", {
        name: "Collection",
      });
      fireEvent.click(collectionInput);
      flushStagedWrites();
      fireEvent.click(screen.getByRole("option", { name: "Default" }));
      flushStagedWrites();

      expect(onCollectionChange).toHaveBeenCalledWith(1);

      const positionInput = screen.getByRole("combobox", {
        name: "Position in collection",
      });
      fireEvent.click(positionInput);
      flushStagedWrites();
      fireEvent.click(
        screen.getByRole("option", { name: "Keep current position" }),
      );
      flushStagedWrites();

      expect(onPositionModeChange).toHaveBeenCalledWith("keep");

      fireEvent.click(screen.getByRole("button", { name: /Target/ }));

      expect(onPositionReferenceChange).toHaveBeenCalledWith(3);

      const checkbox = screen.getByRole("checkbox", {
        name: "Show Archive after moving",
      });
      fireEvent.click(checkbox);
      flushStagedWrites();

      expect(onShowCollectionAfterChange).toHaveBeenCalledWith(true);

      rendered.unmount();
    }
  });
});

describe("scraped details panels", () => {
  test("renders form details, source links, and slide curated and more sections", () => {
    expect.hasAssertions();

    const empty = render(() => {
      return <ScrapedDetailsPanel scrapeDetails={undefined} />;
    });

    expect(document.querySelector(".scraped-details-panel--form")).toBeNull();

    empty.unmount();
    const emptyValue = render(() => <ScrapedDetailsPanel scrapeDetails={0} />);

    expect(document.querySelector(".scraped-details-panel--form")).toBeNull();

    emptyValue.unmount();
    const form = render(() => {
      return (
        <ScrapedDetailsPanel
          scrapeDetails={{
            grade: "VF",
            nullish: null,
            source_url: "https://example.com/page",
            blank: "",
          }}
        />
      );
    });
    flushStagedWrites();

    expect(screen.getByText("source url")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "https://example.com/page",
    );
    expect(screen.queryByText("nullish")).toBeNull();

    form.unmount();

    const note = makeNote({
        grading_company: "PMG",
        scraped_data: {
          banknote_details: "Comment text",
          catalog_number: "C1",
          country: "France",
          extra_field: ["a", "b"],
          grade: "VF",
          source_url: "https://example.com/note",
        },
      }),
      { unmount } = render(() => <ScrapedSlideDetailsPanel note={note} />);
    flushStagedWrites();

    expect(screen.getByText("PMG scrape")).toBeInTheDocument();
    expect(screen.getByText("France")).toBeInTheDocument();
    expect(screen.getByText("Comment text")).toBeInTheDocument();
    expect(screen.getByText(/Scraped details ·/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "example.com" })).toHaveAttribute(
      "href",
      "https://example.com/note",
    );
    expect(screen.getByText("Extra Field:")).toBeInTheDocument();

    unmount();

    const nonHttp = render(() => {
      return (
        <ScrapedSlideDetailsPanel
          note={makeNote({
            scraped_data: { source_url: "not-a-url", other: "Value" },
          })}
        />
      );
    });
    flushStagedWrites();

    expect(screen.getByText("not-a-url")).toBeInTheDocument();

    nonHttp.unmount();

    const noDetails = render(() => {
      return <ScrapedSlideDetailsPanel note={makeNote()} />;
    });

    expect(document.querySelector(".scraped-details-panel")).toBeNull();

    noDetails.unmount();
  });
});

describe("scrape conflict overlay", () => {
  test("renders conflict cards, bulk decisions, and applies selections", () => {
    expect.hasAssertions();

    const scrape = {
        handleApplyScrapeConflictSelections: vi.fn(),
        handleCancelScrapeConflicts: vi.fn(),
        handleKeepAllScrapedConflictsCurrent: vi.fn(),
        handleScrapeConflictSelection: vi.fn(),
        handleUseAllScrapedConflicts: vi.fn(),
        scrapeConflictOverlayOpen: true,
        scrapeConflictSelections: { denomination: "keep" as const },
        scrapeConflicts: [
          {
            currentValue: "Current",
            fieldName: "denomination",
            label: "Denomination",
            scrapedValue: "Scraped",
          },
        ],
        scrapeProgress: { count: 1, source: "PMG" },
      },
      { unmount } = render(() => {
        return <ScrapeConflictOverlay scrape={scrape as never} />;
      });
    flushStagedWrites();

    expect(
      screen.getByText("1 conflicting field need a decision."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 empty field was filled automatically."),
    ).toBeInTheDocument();

    const group = screen.getByRole("radiogroup", {
      name: "Denomination scrape decision",
    });
    fireEvent.click(within(group).getByRole("radio", { name: "Use scraped" }));

    expect(scrape.handleScrapeConflictSelection).toHaveBeenCalledWith(
      "denomination",
      "replace",
    );

    fireEvent.click(screen.getByRole("button", { name: "Keep all current" }));
    fireEvent.click(screen.getByRole("button", { name: "Use all scraped" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Apply selected changes" }),
    );

    expect(scrape.handleKeepAllScrapedConflictsCurrent).toHaveBeenCalled();
    expect(scrape.handleUseAllScrapedConflicts).toHaveBeenCalled();
    expect(scrape.handleCancelScrapeConflicts).toHaveBeenCalled();
    expect(scrape.handleApplyScrapeConflictSelections).toHaveBeenCalled();

    unmount();

    const two = render(() => {
      return (
        <ScrapeConflictOverlay
          scrape={
            {
              ...scrape,
              scrapeConflicts: [
                ...scrape.scrapeConflicts,
                {
                  currentValue: "a",
                  fieldName: "grade",
                  label: "Grade",
                  scrapedValue: "b",
                },
              ],
              scrapeProgress: { count: 0, source: "" },
            } as never
          }
        />
      );
    });
    flushStagedWrites();

    expect(
      screen.getByText("2 conflicting fields need a decision."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/filled automatically/)).toBeNull();

    two.unmount();
  });
});

describe("note image slots", () => {
  test("drives file, drop, paste, menu, preview, delete, undo, and generate actions", async () => {
    expect.hasAssertions();

    const createObjectURL = vi.fn((file: Blob) => `blob:${file.size}`),
      revokeObjectURL = vi.fn(),
      originalCreate = URL.createObjectURL,
      originalRevoke = URL.revokeObjectURL;
    Reflect.set(URL, "createObjectURL", createObjectURL);
    Reflect.set(URL, "revokeObjectURL", revokeObjectURL);
    const state: {
        images?: ReturnType<typeof useNoteImages>;
      } = {},
      Harness = function Harness(): JSX.Element {
        const images = useNoteImages({
          denomination: () => "One Leu",
        });
        state.images = images;
        return (
          <>
            <button
              onClick={() => {
                images.loadNote(
                  makeNote({
                    images: [
                      makeImage({
                        localPath: "/front.jpg",
                        origin: "uploaded",
                        type: "front",
                        variant: "full",
                      }),
                      makeImage({
                        localPath: "/back.jpg",
                        origin: "scraped",
                        type: "back",
                        variant: "full",
                      }),
                    ],
                    updated_at: "v1",
                  }),
                );
              }}
              type="button"
            >
              Load
            </button>
            <NoteImageSlots images={images} imagesGroupId="note-images" />
          </>
        );
      },
      { unmount } = renderInRouter(() => <Harness />);
    flushStagedWrites();

    expect(screen.getAllByText("Choose, drop, or paste an image")).toHaveLength(
      4,
    );

    const emptyFront = screen.getByRole("button", {
      name: "Choose or drop Front full image",
    });
    fireEvent.focus(emptyFront);
    flushStagedWrites();

    expect(
      screen.getByText(
        "Press Ctrl/Cmd+V to paste, or click again to choose a file",
      ),
    ).toBeInTheDocument();

    fireEvent.blur(emptyFront);
    flushStagedWrites();

    expect(emptyFront).not.toHaveClass("image-dropzone--active");
    expect(screen.getAllByText("Choose, drop, or paste an image")).toHaveLength(
      4,
    );

    state.images?.setActivePasteSlot("image_back_full");
    flushStagedWrites();
    fireEvent.blur(emptyFront);
    flushStagedWrites();
    state.images?.setActivePasteSlot(undefined);
    flushStagedWrites();

    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    flushStagedWrites();

    expect(screen.getAllByRole("img", { name: /image preview/ })).toHaveLength(
      2,
    );
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
    expect(screen.getByText("Scraped")).toBeInTheDocument();
    expect(
      screen.getAllByRole("checkbox", { name: "Generate thumbnail" }),
    ).toHaveLength(2);

    const frontGroup = screen.getByRole("group", {
        name: "Front full image",
      }),
      dropzone = within(frontGroup).getByRole("button", {
        name: "Choose or drop Front full image",
      });
    fireEvent.focus(dropzone);
    flushStagedWrites();

    expect(dropzone).toHaveClass("image-dropzone--active");

    fireEvent.dragOver(dropzone);

    expect(dropzone).toHaveClass("image-dropzone--active");

    fireEvent.blur(dropzone);
    flushStagedWrites();

    expect(dropzone).not.toHaveClass("image-dropzone--active");

    const file = new File(["image"], "front.png", { type: "image/png" });
    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });
    flushStagedWrites();

    expect(state.images?.pendingImages.image_front_full).toBe(file);
    expect(screen.getByText("New image ready")).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalled();

    const fileInput =
      frontGroup.querySelector<HTMLInputElement>('input[type="file"]');
    if (fileInput) {
      Object.defineProperty(fileInput, "files", {
        configurable: true,
        value: [new File(["bad"], "bad.txt", { type: "text/plain" })],
      });
      fireEvent.change(fileInput);
      flushStagedWrites();
    }

    expect(state.images?.pendingImages.image_front_full).toBe(file);

    const pasteFile = new File(["p"], "clip.png", { type: "image/png" });
    fireEvent.paste(dropzone, {
      clipboardData: {
        items: [
          {
            getAsFile: () => {
              /* empty */
            },
            type: "text/plain",
          },
          { getAsFile: () => pasteFile, type: "image/png" },
        ],
      },
    });
    await resolveStagedWrites();

    expect(state.images?.pendingImages.image_front_full?.name).toBe("clip.png");

    fireEvent.paste(dropzone, {
      clipboardData: {
        items: [
          {
            getAsFile: () => {
              /* empty */
            },
            type: "text/plain",
          },
        ],
      },
    });
    fireEvent.paste(dropzone, {});

    expect(state.images?.pendingImages.image_front_full?.name).toBe("clip.png");

    // Clicking opens the picker only when keyboard/detail=0 or focused from pointer.
    const inputClick = vi.fn();
    if (fileInput) {
      inputClick.mockReturnValue(undefined);
      Reflect.set(fileInput, "click", inputClick);
    }
    dropzone.focus();
    fireEvent.pointerDown(dropzone);
    fireEvent.click(dropzone, { detail: 1 });

    expect(inputClick).toHaveBeenCalled();

    fireEvent.click(dropzone, { detail: 0 });

    expect(inputClick).toHaveBeenCalledTimes(2);

    fireEvent.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    flushStagedWrites();
    const clearItem = screen.getByRole("menuitem", {
      name: "Clear new file for Front full image",
    });
    fireEvent.click(clearItem);
    flushStagedWrites();

    expect(state.images?.pendingImages.image_front_full).toBeUndefined();

    state.images?.setPendingScrapedImages({
      image_back_thumbnail: "https://scraped/back.jpg",
      image_front_full: "https://scraped/front.jpg",
    });
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("button", { name: "Back thumbnail image actions" }),
    );
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: "Discard scraped file for Back thumbnail image",
      }),
    );
    flushStagedWrites();

    expect(
      state.images?.pendingScrapedImages.image_back_thumbnail,
    ).toBeUndefined();

    fireEvent.click(
      screen.getByRole("button", { name: "View Back full image" }),
    );
    flushStagedWrites();

    expect(state.images?.imagePreviewKey).toBe("image_back_full");

    state.images?.closeImagePreview();
    flushStagedWrites();

    fireEvent.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete Front full image" }),
    );
    flushStagedWrites();

    expect(screen.getByText("Will delete")).toBeInTheDocument();
    expect(screen.getByText("Image will be removed")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Undo delete of Front full image" }),
    );
    flushStagedWrites();

    expect(screen.queryByText("Will delete")).toBeNull();

    const generate = screen.getAllByRole("checkbox", {
      name: "Generate thumbnail",
    })[0];
    fireEvent.click(generate);
    flushStagedWrites();

    expect(state.images?.generatedThumbnails.front).toBe(true);

    state.images?.markSlotDeleted({
      key: "image_back_thumbnail",
      label: "Back thumbnail",
      type: "back",
      variant: "thumbnail",
    });
    flushStagedWrites();

    expect(screen.getByText("Will delete")).toBeInTheDocument();

    state.images?.setSlotFile(
      {
        key: "image_front_thumbnail",
        label: "Front thumbnail",
        type: "front",
        variant: "thumbnail",
      },
      file,
    );
    flushStagedWrites();
    state.images?.setSlotFile(
      {
        key: "image_front_thumbnail",
        label: "Front thumbnail",
        type: "front",
        variant: "thumbnail",
      },
      new File(["letter"], "a.txt", { type: "text/plain" }),
    );
    state.images?.setGeneratedThumbnail("front", false);
    flushStagedWrites();

    expect(state.images?.generatedThumbnails.front).toBe(false);

    state.images?.setPendingScrapedImages((current) => {
      return {
        ...current,
        image_back_thumbnail: undefined,
      };
    });
    flushStagedWrites();
    state.images?.clearScrapedImage("image_back_thumbnail");
    state.images?.setActivePasteSlot((current) => current);
    state.images?.setSlotFile(
      {
        key: "image_front_thumbnail",
        label: "Front thumbnail",
        type: "front",
        variant: "thumbnail",
      },
      undefined,
    );
    state.images?.clearSlotFile({
      key: "image_front_thumbnail",
      label: "Front thumbnail",
      type: "front",
      variant: "thumbnail",
    });
    state.images?.showImagePreview(99);
    state.images?.moveImagePreview(1);
    state.images?.selectImagePreviewSide("back");
    state.images?.reset();
    flushStagedWrites();

    expect(revokeObjectURL).toHaveBeenCalled();

    unmount();
    Reflect.set(URL, "createObjectURL", originalCreate);
    Reflect.set(URL, "revokeObjectURL", originalRevoke);
  });

  test("restores focus to a connected view trigger when closing preview and clears a stale preview key", () => {
    expect.hasAssertions();

    const state: { images?: ReturnType<typeof useNoteImages> } = {},
      Harness = function Harness(): JSX.Element {
        const images = useNoteImages({ denomination: () => "" });
        state.images = images;
        return <div>slots</div>;
      };
    renderInRouter(() => <Harness />);
    flushStagedWrites();
    const { images } = state;
    if (!images) {
      throw new Error("images hook did not initialize");
    }
    images.loadNote(
      makeNote({
        images: [
          makeImage({
            localPath: "/front.jpg",
            type: "front",
            variant: "full",
          }),
          makeImage({
            localPath: "/back.jpg",
            type: "back",
            variant: "full",
          }),
        ],
      }),
    );
    flushStagedWrites();
    const trigger = document.createElement("button");
    document.body.append(trigger);
    const focusSpy = vi.spyOn(trigger, "focus");
    images.openImagePreview(
      {
        key: "image_front_full",
        label: "Front",
        type: "front",
        variant: "full",
      },
      trigger,
    );
    images.openImagePreview(
      {
        key: "image_front_full",
        label: "Front",
        type: "front",
        variant: "full",
      },
      trigger,
    );
    flushStagedWrites();
    images.showImagePreview(1);
    flushStagedWrites();

    expect(images.imagePreviewKey).toBe("image_back_full");

    images.moveImagePreview(-1);
    flushStagedWrites();

    expect(images.imagePreviewKey).toBe("image_front_full");

    images.loadNote(makeNote({ images: [] }));
    flushStagedWrites();

    expect(images.imagePreviewKey).toBeUndefined();

    images.openImagePreview(
      {
        key: "image_front_full",
        label: "Front",
        type: "front",
        variant: "full",
      },
      trigger,
    );
    flushStagedWrites();
    images.closeImagePreview();
    flushStagedWrites();

    expect(focusSpy).toHaveBeenCalled();

    trigger.remove();
  });
});
