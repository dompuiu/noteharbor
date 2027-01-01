/* oxlint-disable eslint/capitalized-comments, eslint/init-declarations, eslint/max-classes-per-file, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-use-before-define, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-non-null-assertion, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-assignment, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/prefer-global-this, unicorn/prefer-query-selector, vitest/max-expects, vitest/no-conditional-in-test, vitest/no-hooks, vitest/require-top-level-describe -- Note editor integration tests drive router, API mocks, fields, clipboard, scrape, position, images, and saves. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@solidjs/testing-library";
import { useLocation } from "@solidjs/router";
import { createMemo } from "solid-js";
import NoteEditForm from "../src/components/note-edit-form";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import collectionsModule from "../src/lib/collections";
import toastModule from "../src/components/toast";
import fixturesModule from "./support/fixtures";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

const {
    createNote,
    getCollections,
    getNote,
    getNotes,
    getScrapeBrowserStatus,
    getTags,
    moveNote,
    openScrapeBrowser,
    reorderNotes,
    scrapePreview,
    updateNote,
  } = apiModule,
  { makeCollection, makeImage, makeNote, makeTag } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { ToastProvider } = toastModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  collections = [
    makeCollection({ id: 1, name: "Default", note_count: 3 }),
    makeCollection({ id: 2, name: "Archive", note_count: 0 }),
  ],
  baseNotes = [
    makeNote({
      catalog_number: "C1",
      collection_id: 1,
      denomination: "10 Lei",
      id: 1,
      images: [
        makeImage({ localPath: "/front.jpg", type: "front", variant: "full" }),
        makeImage({ localPath: "/back.jpg", type: "back", variant: "full" }),
      ],
      tags: [makeTag({ id: 1, name: "silver" })],
    }),
    makeNote({
      catalog_number: "C2",
      collection_id: 1,
      denomination: "2 Lei",
      id: 2,
    }),
  ],
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = createMemo(() => useLocation()),
      state = (): Readonly<{ readonly toast?: string }> | undefined =>
        location().state as Readonly<{ readonly toast?: string }> | undefined;
    return (
      <>
        <output data-testid="location">
          {location().pathname}
          {location().search}
          {location().hash}
        </output>
        <output data-testid="location-toast">{state()?.toast ?? ""}</output>
      </>
    );
  },
  renderEditor = function renderEditor(
    properties: Readonly<Record<string, unknown>> = {},
  ): ReturnType<typeof renderInRouter> {
    return renderInRouter(() => (
      <CollectionsProvider>
        <ToastProvider>
          <NoteEditForm {...properties} />
          <LocationProbe />
        </ToastProvider>
      </CollectionsProvider>
    ));
  },
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 12; index += 1) {
      await resolveStagedWrites();
    }
    flood();
  },
  flood = function flood(): void {
    flushStagedWrites();
  },
  setDefaultApi = function setDefaultApi(): void {
    vi.mocked(getCollections).mockResolvedValue({ collections });
    vi.mocked(getTags).mockResolvedValue({
      tags: [makeTag({ id: 1, name: "silver" })],
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: baseNotes });
    vi.mocked(getNote).mockResolvedValue({
      note: makeNote({
        catalog_number: "C1",
        collection_id: 1,
        denomination: "10 Lei",
        id: 5,
        images: baseNotes[0]?.images ?? [],
        scraped_data: {
          grade: "VF",
          source_url: "https://example.com/note",
        },
        tags: [makeTag({ id: 1, name: "silver" })],
      }),
    });
    vi.mocked(createNote).mockResolvedValue({
      note: makeNote({
        catalog_number: "C9",
        collection_id: 1,
        denomination: "Created",
        id: 50,
      }),
    });
    vi.mocked(updateNote).mockResolvedValue({
      note: makeNote({
        catalog_number: "C9",
        collection_id: 1,
        denomination: "Updated",
        id: 5,
      }),
    });
    vi.mocked(moveNote).mockResolvedValue({
      note: makeNote({
        catalog_number: "C9",
        collection_id: 2,
        denomination: "Moved",
        id: 5,
      }),
    });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: baseNotes });
    vi.mocked(getScrapeBrowserStatus).mockResolvedValue({
      available: true,
      error: undefined,
      launching: false,
      supported: true,
    });
    vi.mocked(openScrapeBrowser).mockResolvedValue({
      available: true,
      error: undefined,
      launching: false,
      supported: true,
    });
    vi.mocked(scrapePreview).mockResolvedValue({
      images: [],
      scraped_data: {},
    });
  };

beforeEach(() => {
  vi.clearAllMocks();
  setDefaultApi();
});

describe("note edit form create flow", () => {
  test("loads a create form, edits fields, tags, ownership, clipboard, and scrapes", async () => {
    expect.hasAssertions();

    const onReady = vi.fn(),
      onDirtyChange = vi.fn(),
      onImagePreviewChange = vi.fn(),
      onJump = vi.fn(),
      onCancel = vi.fn(),
      onSaveSuccess = vi.fn(),
      { unmount } = renderEditor({
        currentNotePosition: 2,
        nextNoteId: 3,
        onCancel,
        onDirtyChange,
        onImagePreviewChange,
        onJumpToPosition: onJump,
        onReady,
        onSaveSuccess,
        previousNoteId: 1,
        selectedCollectionId: 1,
        totalNotesInView: 5,
      });

    expect(screen.getByText("Preparing form...")).toBeInTheDocument();

    await settle();

    expect(onReady).toHaveBeenCalled();
    expect(screen.queryByText("Preparing form...")).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "Add note" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(document.querySelector(".note-counter-value")).toHaveTextContent(
      "?",
    );

    const fields: readonly (readonly [string, string])[] = [
      ["denomination", "Half Leu"],
      ["issue_date", "1915"],
      ["catalog_number", "C7"],
      ["grading_company", "PMG"],
      ["grade", "VF 30"],
      ["watermark", "WM"],
      ["serial", "S7"],
      ["url", "https://pmgnotes.com/cert/123"],
      ["notes", "A note"],
    ];
    for (const [name, value] of fields) {
      const input = document.getElementById(`edit-note-${name}`) as
        | HTMLInputElement
        | HTMLTextAreaElement;
      fireEvent.input(input, { target: { value } });
    }
    flushStagedWrites();

    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    const owned = document.querySelector<HTMLInputElement>("#edit-note-owned")!;

    expect(owned.checked).toBe(false);

    fireEvent.click(owned);
    flushStagedWrites();

    expect(owned.checked).toBe(true);

    const tags = screen.getByRole("combobox", { name: "Tags" });
    fireEvent.focus(tags);
    fireEvent.input(tags, { target: { value: "new" } });
    flushStagedWrites();
    fireEvent.keyDown(tags, { key: "Enter" });
    flushStagedWrites();

    expect(
      screen.getByRole("button", { name: "Remove new" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove new" }));
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "silver" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "silver" }));
    flushStagedWrites();

    expect(
      screen.getByRole("button", { name: "Remove silver" }),
    ).toBeInTheDocument();

    const writeText = vi.fn(async () => {
        /* empty */
      }),
      readText = vi.fn(() => "TSV");
    vi.stubGlobal("navigator", {
      clipboard: { readText, writeText },
    });
    fireEvent.click(screen.getByRole("button", { name: "Copy note details" }));
    await settle();

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Half Leu"));

    writeText.mockRejectedValueOnce(new Error("copy fail"));
    fireEvent.click(screen.getByRole("button", { name: "Copy note details" }));
    await settle();

    expect(
      screen.getByRole("alert", {
        name: "",
      }),
    ).toHaveTextContent("Could not copy note details to clipboard.");

    const pastedRow = [
      "Pasted",
      "1900",
      "P1",
      "PCGS",
      "XF",
      "WM2",
      "S2",
      "https://example.com",
      "a, b",
      "Pasted notes",
    ].join("\t");
    readText.mockResolvedValueOnce(pastedRow);
    fireEvent.click(screen.getByRole("button", { name: "Paste note details" }));
    await settle();

    expect(
      document.querySelector<HTMLInputElement>("#edit-note-denomination")!
        .value,
    ).toBe("Pasted");
    expect(
      screen.getByRole("button", { name: "Remove a" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove b" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Could not copy note details to clipboard."),
    ).toBeNull();

    readText.mockResolvedValueOnce("not tsv");
    fireEvent.click(screen.getByRole("button", { name: "Paste note details" }));
    await settle();

    expect(
      screen.getByText(
        "Clipboard does not contain note details in the expected format.",
      ),
    ).toBeInTheDocument();

    readText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(screen.getByRole("button", { name: "Paste note details" }));
    await settle();

    expect(
      screen.getByText("Could not read note details from clipboard."),
    ).toBeInTheDocument();

    fireEvent.input(
      document.querySelector<HTMLInputElement>("#edit-note-grade")!,
      {
        target: { value: "" },
      },
    );
    fireEvent.input(
      document.querySelector<HTMLInputElement>("#edit-note-grading_company")!,
      {
        target: { value: "" },
      },
    );
    fireEvent.input(
      document.querySelector<HTMLInputElement>("#edit-note-serial")!,
      {
        target: { value: "" },
      },
    );
    fireEvent.input(
      document.querySelector<HTMLInputElement>("#edit-note-url")!,
      {
        target: { value: "https://pmgnotes.com/cert/123" },
      },
    );
    flushStagedWrites();
    let resolveScrape:
      | ((value: Readonly<Record<string, unknown>>) => void)
      | undefined;
    vi.mocked(scrapePreview).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveScrape = resolve;
      }) as never,
    );
    const scrapeButton = screen.getByRole("button", {
      name: "Scrape grading page",
    });
    fireEvent.click(scrapeButton);
    flushStagedWrites();
    const pendingScrape = screen.getByRole("button", {
      name: "Scraping grading page…",
    });

    expect(pendingScrape).toBeDisabled();
    expect(screen.getByText("Scraping…")).toBeInTheDocument();

    resolveScrape?.({
      images: [
        {
          sourceUrl: "https://example.com/front.jpg",
          type: "front",
          variant: "full",
        },
      ],
      scraped_data: {
        grade: "VF 30",
        serial: "999",
        source_url: "https://example.com/scraped",
      },
    });
    await settle();

    expect(screen.getByText("Filled 3 fields from PMG.")).toBeInTheDocument();
    expect(screen.getByText("source url")).toBeInTheDocument();
    expect(
      document.querySelector<HTMLInputElement>("#edit-note-serial")!.value,
    ).toBe("999");
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();

    const serialInput =
      document.querySelector<HTMLInputElement>("#edit-note-serial")!;
    fireEvent.input(serialInput, { target: { value: "edited" } });
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    flushStagedWrites();

    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>("#edit-note-grade")!.value,
    ).toBe("");

    // Scrape with conflict.
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: {
        denomination: "Conflict Denomination",
        grade: "VF 25",
        issue_date: "1920",
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Scrape grading page" }),
    );
    await settle();

    expect(
      screen.getByRole("heading", { name: "Review scraped conflicts" }),
    ).toBeInTheDocument();

    const group = screen.getByRole("radiogroup", {
      name: "Denomination scrape decision",
    });
    fireEvent.click(within(group).getByRole("radio", { name: "Use scraped" }));
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("button", { name: "Apply selected changes" }),
    );
    flushStagedWrites();

    expect(
      document.querySelector<HTMLInputElement>("#edit-note-denomination")!
        .value,
    ).toBe("Conflict Denomination");

    // No fields scrape result shows toast.
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: {},
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Scrape grading page" }),
    );
    await settle();

    expect(
      screen.getByText(/No fields were found on the page\./),
    ).toBeInTheDocument();

    // Scrape error shows toast.
    vi.mocked(scrapePreview).mockRejectedValueOnce(new Error("scrape failed"));
    fireEvent.click(
      screen.getByRole("button", { name: "Scrape grading page" }),
    );
    await settle();

    expect(screen.getByText("scrape failed")).toBeInTheDocument();

    // Scrape cancel via empty URL disables button.
    fireEvent.input(
      document.querySelector<HTMLInputElement>("#edit-note-url")!,
      {
        target: { value: "" },
      },
    );
    flushStagedWrites();

    expect(
      screen.getByRole("button", { name: "Scrape grading page" }),
    ).toBeDisabled();

    // Position fields: change collection, loading, empty, error, restore.
    const collectionInput = screen.getByRole("combobox", {
      name: "Collection",
    });
    fireEvent.click(collectionInput);
    flushStagedWrites();
    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [] });
    fireEvent.click(screen.getByRole("option", { name: "Archive" }));
    await settle();

    expect(
      screen.getByText(
        "This note will be the only one in the destination collection.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Archive")).toBeInTheDocument();

    const showAfter = screen.getByRole("checkbox", {
      name: "Show Archive after saving",
    });
    fireEvent.click(showAfter);
    flushStagedWrites();

    expect(showAfter).not.toBeChecked();

    fireEvent.click(showAfter);
    flushStagedWrites();

    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Default" }));
    await settle();

    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toBeInTheDocument();

    // Position modes and picker reference.
    const positionInput = screen.getByRole("combobox", {
      name: "Position in collection",
    });
    fireEvent.click(positionInput);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Before a note..." }));
    flushStagedWrites();

    expect(
      screen.getByText("Select a reference note from the list below."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /10 Lei/ }));
    flushStagedWrites();

    expect(
      screen.queryByText("Select a reference note from the list below."),
    ).toBeNull();
    expect(screen.getByRole("button", { name: /10 Lei/ })).toHaveClass(
      "is-selected",
    );

    // Save the form in create mode with destination Archive.
    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Archive" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add & close" }));
    await settle();

    expect(createNote).toHaveBeenCalledWith(
      expect.objectContaining({
        denomination: "Conflict Denomination",
        owned: true,
        tags: ["a", "b"],
      }),
      2,
    );
    await expect(screen.findByTestId("location")).resolves.toHaveTextContent(
      "/catalog/collections/2",
    );

    unmount();
    vi.unstubAllGlobals();
  });

  test("handles missing collection validation, save success landing, and external save success", async () => {
    expect.hasAssertions();

    const onDirtyChange = vi.fn(),
      onImagePreviewChange = vi.fn(),
      onSaveSuccess = vi.fn(),
      { unmount } = renderEditor({
        onDirtyChange,
        onImagePreviewChange,
        onSaveSuccess,
        selectedCollectionId: 1,
      });
    await settle();

    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/catalog/collections/1/view",
    );

    // Create in another collection with show-after disabled calls onSaveSuccess.
    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Archive" }));
    await settle();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Show Archive after saving" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await settle();

    expect(onSaveSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: expect.objectContaining({ id: 2, name: "Archive" }),
        intent: "stay",
        message: "Note added to Archive.",
      }),
    );

    unmount();

    // Missing collection blocks saving with validation error.
    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    const retry = renderEditor({ selectedCollectionId: undefined });
    await settle();

    expect(
      screen.getByText(
        "Select a collection to set the note’s position and save.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();

    fireEvent.submit(
      document.querySelector<HTMLFormElement>("#edit-note-form")!,
    );
    await settle();

    expect(
      screen.getByText("Select a collection before saving the note."),
    ).toBeInTheDocument();

    retry.unmount();
  });
});

describe("note edit form edit flow", () => {
  test("loads an existing note, tracks dirty state, edits images and popover, and saves stay or return", async () => {
    expect.hasAssertions();

    const onReady = vi.fn(),
      onDirtyChange = vi.fn(),
      onImagePreviewChange = vi.fn(),
      onDelete = vi.fn(),
      onAddBefore = vi.fn(),
      onNavigateNext = vi.fn(),
      onNavigatePrevious = vi.fn(),
      onSaveSuccess = vi.fn(),
      { unmount } = renderEditor({
        currentNotePosition: 1,
        nextNoteId: 2,
        noteId: 5,
        onAddBefore,
        onDelete,
        onDirtyChange,
        onImagePreviewChange,
        onNavigateNext,
        onNavigatePrevious,
        onReady,
        onSaveSuccess,
        previousNoteId: 1,
        selectedCollectionId: 1,
        showCounter: false,
        totalNotesInView: 2,
      });

    expect(screen.getByText("Loading note...")).toBeInTheDocument();

    await settle();

    expect(onReady).toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { level: 1, name: "10 Lei" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(screen.getByText("Grade")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add before" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add before" }));

    expect(onAddBefore).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete note" }));

    expect(onDelete).toHaveBeenCalled();

    // Dirty tracking baseline and revert.
    expect(onDirtyChange).toHaveBeenCalledWith(false);

    const denomination = screen.getByLabelText(
      "Denomination",
    ) as HTMLInputElement;
    fireEvent.input(denomination, { target: { value: "Changed" } });
    flushStagedWrites();

    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(
      screen.getByRole("heading", { level: 1, name: "Changed" }),
    ).toBeInTheDocument();

    fireEvent.input(denomination, { target: { value: "10 Lei" } });
    flushStagedWrites();

    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    // Image popover.
    class FakeProbeImage extends EventTarget {
      public complete = false;
      public fetchPriority = "";
      public naturalHeight = 50;
      public naturalWidth = 100;
      public src = "";
      public override addEventListener(
        type: string,
        listener: EventListener | null,
        options?: boolean | AddEventListenerOptions,
      ): void {
        super.addEventListener(type, listener, options);
        if (type === "load") {
          queueMicrotask(() => {
            this.complete = true;
            this.dispatchEvent(new Event("load"));
          });
        }
      }
    }
    vi.stubGlobal("Image", FakeProbeImage);
    const viewButton = screen.getByRole("button", {
      name: "View Front full image",
    });
    fireEvent.click(viewButton);
    await settle();

    expect(onImagePreviewChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("dialog", { name: "10 Lei" })).toBeInTheDocument();

    const fullImage = screen.getByRole("img", { name: "10 Lei, Front" });
    Object.defineProperties(fullImage, {
      naturalWidth: {
        configurable: true,
        value: 100,
      },
      naturalHeight: {
        configurable: true,
        value: 50,
      },
    });
    const imageRect = {
        bottom: 50,
        height: 50,
        left: 100,
        right: 200,
        toJSON: () => ({}),
        top: 0,
        width: 100,
        x: 100,
        y: 0,
      } as DOMRect,
      wrapRect = {
        bottom: 200,
        height: 200,
        left: 100,
        right: 400,
        toJSON: () => ({}),
        top: 0,
        width: 300,
        x: 100,
        y: 0,
      } as DOMRect;
    Reflect.set(fullImage, "getBoundingClientRect", () => imageRect);
    const wrap = document.querySelector<HTMLElement>(
      ".image-popover-image-wrap",
    );
    if (wrap) {
      Reflect.set(wrap, "getBoundingClientRect", () => wrapRect);
    }
    fireEvent.load(fullImage);
    await settle();
    const zoomGroup = screen.getByRole("group", { name: "Image zoom" });
    fireEvent.click(within(zoomGroup).getByRole("button", { name: "Zoom in" }));
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Zoom out" })).toBeEnabled();

    fireEvent.click(within(zoomGroup).getByRole("button", { name: "1:1" }));
    flushStagedWrites();
    fireEvent.click(within(zoomGroup).getByRole("button", { name: "Fit" }));
    flushStagedWrites();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    flushStagedWrites();

    expect(screen.getByRole("dialog", { name: "10 Lei" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    flushStagedWrites();

    expect(screen.queryByRole("dialog", { name: "10 Lei" })).toBeNull();

    vi.unstubAllGlobals();

    // Save stay.
    fireEvent.input(denomination, { target: { value: "Updated" } });
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(updateNote).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ denomination: "Updated" }),
      1,
    );
    expect(onSaveSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ intent: "stay" }),
    );
    expect(screen.getByText("Note saved.")).toBeInTheDocument();

    // Save return with position reorder in same collection.
    fireEvent.click(
      screen.getByRole("combobox", { name: "Position in collection" }),
    );
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("option", { name: "Start of collection" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save & close" }));
    await settle();

    expect(getNotes).toHaveBeenCalledWith(1);
    expect(reorderNotes).toHaveBeenCalledWith([5, 1, 2], 1);
    expect(onSaveSuccess).toHaveBeenLastCalledWith(
      expect.objectContaining({ intent: "return" }),
    );

    unmount();
  });

  test("moves an edited note to another collection and supports reference validation and save errors", async () => {
    expect.hasAssertions();

    const onSaveSuccess = vi.fn(),
      { unmount } = renderEditor({
        noteId: 5,
        onSaveSuccess,
        selectedCollectionId: 1,
      });
    await settle();
    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Archive" }));
    await settle();

    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Show Archive after saving")).toBeInTheDocument();

    const position = screen.getByRole("combobox", {
      name: "Position in collection",
    });
    fireEvent.click(position);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "After a note..." }));
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /10 Lei/ }));
    flushStagedWrites();

    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Show Archive after saving" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(moveNote).toHaveBeenCalledWith(
      expect.objectContaining({
        collectionId: 1,
        id: 5,
        position: { mode: "after", referenceId: 1 },
        targetCollectionId: 2,
      }),
    );
    expect(onSaveSuccess).toHaveBeenCalledWith({
      collection: expect.objectContaining({ id: 2, name: "Archive" }),
      intent: "stay",
      message: "Moved to Archive.",
      note: expect.objectContaining({ id: 5 }),
    });

    // Save failure displays error.
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Show Archive after saving" }),
    );
    flushStagedWrites();
    vi.mocked(moveNote).mockRejectedValueOnce(new Error("save exploded"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await settle();

    expect(screen.getByText("save exploded")).toBeInTheDocument();

    unmount();

    // Destination load failure.
    const failed = renderEditor({ noteId: 5, selectedCollectionId: 1 });
    await settle();
    vi.mocked(getNotes).mockRejectedValueOnce(new Error("notes failed"));
    fireEvent.click(screen.getByRole("combobox", { name: "Collection" }));
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Archive" }));
    await settle();

    expect(
      screen.getByText("Could not load this collection’s notes."),
    ).toBeInTheDocument();

    failed.unmount();
  });

  test("covers overlay rendering, counter jump, tag search debounce, save shortcut and popover paging", async () => {
    expect.hasAssertions();

    const onJump = vi.fn(),
      onSaveSuccess = vi.fn(),
      { unmount } = renderEditor({
        currentNotePosition: 1,
        noteId: 5,
        onJumpToPosition: onJump,
        onSaveSuccess,
        overlay: true,
        selectedCollectionId: 1,
        totalNotesInView: 2,
      });
    await settle();

    expect(document.querySelector(".edit-note-overlay-content")).not.toBeNull();

    const counter = screen.getByRole("textbox", {
      name: "Current note position",
    });
    fireEvent.click(counter);
    flushStagedWrites();
    fireEvent.keyDown(
      screen.getByRole("textbox", { name: "Current note position" }),
      { key: "Escape" },
    );
    flushStagedWrites();
    fireEvent.click(
      screen.getByRole("textbox", { name: "Current note position" }),
    );
    flushStagedWrites();
    const jumpInput = screen.getByRole("textbox", {
      name: "Current note position",
    });
    fireEvent.input(jumpInput, { target: { value: "2" } });
    flushStagedWrites();
    fireEvent.keyDown(jumpInput, { key: "Enter" });
    flushStagedWrites();

    expect(onJump).toHaveBeenCalledWith(2);

    const tags = screen.getByRole("combobox", { name: "Tags" });
    fireEvent.focus(tags);
    fireEvent.input(tags, { target: { value: "si" } });
    flushStagedWrites();
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 300);
    });
    await settle();

    const urlInput =
      document.querySelector<HTMLInputElement>("#edit-note-url")!;
    fireEvent.input(urlInput, {
      target: { value: "https://www.pcgs.com/banknotes/cert/123" },
    });
    flushStagedWrites();
    vi.mocked(scrapePreview).mockResolvedValueOnce({
      images: [],
      scraped_data: { banknote_details: "Scraped from page" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Scrape grading page" }),
    );
    await settle();

    expect(
      document.querySelector<HTMLTextAreaElement>("#edit-note-notes")!.value,
    ).toBe("Scraped from page");
    expect(screen.getAllByText("Scraped from PCGS").length).toBeGreaterThan(0);

    fireEvent.keyDown(document.body, { ctrlKey: true, key: "s" });
    await settle();

    expect(updateNote).toHaveBeenCalled();
    expect(onSaveSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ intent: "stay" }),
    );

    class ProbeImage extends EventTarget {
      public complete = true;
      public fetchPriority = "";
      public naturalHeight = 50;
      public naturalWidth = 100;
      public src = "";
    }
    vi.stubGlobal("Image", ProbeImage);
    fireEvent.click(
      screen.getByRole("button", { name: "View Front full image" }),
    );
    await settle();
    const dialog = screen.getByRole("dialog", { name: "10 Lei" }),
      sideGroup = within(dialog).getByRole("group", {
        name: "Image side",
      });
    fireEvent.click(within(sideGroup).getByRole("button", { name: "Back" }));
    flushStagedWrites();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Show next image" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Show previous image" }),
    );
    flushStagedWrites();
    const imagePosition = within(dialog).getByRole("spinbutton", {
      name: "Image position",
    });
    fireEvent.click(imagePosition);
    flushStagedWrites();
    const imageInput = within(dialog).getByRole("textbox", {
      name: "Image position",
    });
    fireEvent.input(imageInput, { target: { value: "1" } });
    flushStagedWrites();
    fireEvent.keyDown(imageInput, { key: "Enter" });
    flushStagedWrites();
    fireEvent.keyDown(window, { key: "End" });
    fireEvent.keyDown(window, { key: "Home" });
    flushStagedWrites();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Close preview" }),
    );
    flushStagedWrites();

    expect(screen.queryByRole("dialog", { name: "10 Lei" })).toBeNull();

    vi.unstubAllGlobals();
    unmount();

    vi.mocked(getNotes).mockResolvedValueOnce({ notes: [] });
    const empty = renderEditor({ noteId: 5, selectedCollectionId: 1 });
    await settle();

    expect(
      screen.queryByText(
        "This note will be the only one in the destination collection.",
      ),
    ).toBeNull();

    empty.unmount();
  });

  test("covers empty string create id, load errors, inactive loads, save landing and field guards", async () => {
    expect.hasAssertions();

    const emptyCreate = renderEditor({
      noteId: "",
      onSaveSuccess: vi.fn(),
      selectedCollectionId: 1,
    });
    await settle();

    expect(
      screen.getByRole("heading", { level: 1, name: "Add note" }),
    ).toBeInTheDocument();

    emptyCreate.unmount();

    vi.mocked(getNote).mockRejectedValueOnce(new Error("load exploded"));
    const loadFailed = renderEditor({ noteId: 5, selectedCollectionId: 1 });
    await settle();

    expect(screen.getByText("load exploded")).toBeInTheDocument();

    loadFailed.unmount();

    const deferred = Promise.withResolvers<{
      readonly note: DomainTypes.Note;
    }>();
    vi.mocked(getNote).mockImplementationOnce(async () => deferred.promise);
    const inactive = renderEditor({ noteId: 5, selectedCollectionId: 1 });
    inactive.unmount();
    deferred.resolve({
      note: makeNote({ denomination: "Late", id: 5 }),
    });
    await settle();

    const writeText = vi.fn(async () => {
      /* empty */
    });
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const guard = renderEditor({ noteId: 5, selectedCollectionId: 1 });
    await settle();
    const denomination = document.querySelector<HTMLInputElement>(
      "#edit-note-denomination",
    )!;
    denomination.name = "not-a-field";
    fireEvent.input(denomination, { target: { value: "Ignored" } });
    flushStagedWrites();

    expect(
      screen.getByRole("heading", { level: 1, name: "10 Lei" }),
    ).toBeInTheDocument();

    denomination.removeAttribute("name");
    fireEvent.click(screen.getByRole("button", { name: "Copy note details" }));
    await settle();

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("10 Lei"));

    fireEvent.keyDown(document.body, { ctrlKey: true, key: "s" });
    await settle();
    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent(
        "/catalog/collections/1",
      );
    });
    guard.unmount();
    vi.unstubAllGlobals();
  });

  test("navigates with the counter arrows and cancels through the button", async () => {
    expect.hasAssertions();

    const onCancel = vi.fn(),
      onNavigateNext = vi.fn(),
      onNavigatePrevious = vi.fn(),
      { unmount } = renderEditor({
        currentNotePosition: 2,
        noteId: 5,
        nextNoteId: 2,
        onCancel,
        onNavigateNext,
        onNavigatePrevious,
        previousNoteId: 1,
        selectedCollectionId: 1,
        totalNotesInView: 5,
      });
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Edit previous note" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit next note" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);
    expect(onNavigateNext).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);

    unmount();
  });
});
