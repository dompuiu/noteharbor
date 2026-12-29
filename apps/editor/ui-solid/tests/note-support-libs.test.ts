/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/one-var, eslint/sort-imports, import/no-named-as-default-member, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/require-await, typescript/strict-void-return, typescript/unbound-method, unicorn-js/consistent-arrow-return-style, unicorn-js/no-keyword-prefix, unicorn-js/no-unnecessary-global-this, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test, vitest/no-hooks, vitest/require-top-level-describe -- Note helper and scrape library tests exercise pure helpers, clipboard parsing, image conversion, and scrape requests together. */
import { afterEach, describe, expect, test, vi } from "vitest";
import apiModule from "../src/lib/api";
import apiScrapeModule from "../src/lib/api-scrape";
import archiveFilesModule from "../src/lib/archive-files";
import desktopBridgeModule from "../src/lib/desktop-bridge";
import editableElementModule from "../src/lib/editable-element";
import errorsModule from "../src/lib/errors";
import noteClipboardModule from "../src/lib/note-clipboard";
import noteImagePreviewModule from "../src/lib/note-image-preview";
import noteLabelsModule from "../src/lib/note-labels";
import noteScrapeModule from "../src/lib/note-scrape";
import noteScrapeBrowserModule from "../src/lib/note-scrape-browser";
import pastedImagesModule from "../src/lib/pasted-images";
import scrapedDetailsModule from "../src/lib/scraped-details";
import fixturesModule from "./support/fixtures";

const apiMocks = vi.hoisted(() => {
  return {
    scrapePreview: vi.fn(),
  };
});

vi.mock("../src/lib/api", () => ({ default: apiMocks }));

const { makeNote } = fixturesModule,
  fileLike = function fileLike(
    name: string,
    type: string,
    size = 100,
    content = "x",
  ): File {
    return new File([content], name, { type });
  },
  makeCanvas = function makeCanvas(
    options: {
      readonly context?: CanvasRenderingContext2D | null;
      readonly blob?: Blob | null;
      readonly throwLegacy?: boolean;
      readonly convert?: (blob: unknown) => Promise<Blob>;
      readonly legacy?: boolean;
    } = {},
  ): {
    readonly canvas: LockedHTMLCanvasElement;
    readonly fillRect: ReturnType<typeof vi.fn>;
    readonly drawImage: ReturnType<typeof vi.fn>;
    readonly convertToBlob: ReturnType<typeof vi.fn>;
    readonly toBlob: ReturnType<typeof vi.fn>;
  } {
    const fillRect = vi.fn(),
      drawImage = vi.fn(),
      convertToBlob = vi.fn(
        options.convert ??
          (() => options.blob ?? new Blob(["j"], { type: "image/jpeg" })),
      ),
      toBlob = vi.fn((callback: (blob: Blob | null) => void) => {
        if (options.throwLegacy === true) {
          throw new Error("legacy boom");
        }
        callback(options.blob ?? null);
      }),
      context =
        options.context === undefined
          ? ({
              drawImage,
              fillRect,
              fillStyle: "",
            } as unknown as CanvasRenderingContext2D)
          : options.context,
      canvasRecord: Record<string, unknown> = {
        getContext: vi.fn(() => context),
        height: 0,
        toBlob,
        width: 0,
      };
    if (options.legacy === true) {
      delete canvasRecord.convertToBlob;
    }
    return {
      canvas: canvasRecord as unknown as LockedHTMLCanvasElement,
      convertToBlob,
      drawImage,
      fillRect,
      toBlob,
    };
  };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("errors, bridge, labels, and desktop text menus", () => {
  test("shapes error messages from all supported inputs", () => {
    expect.hasAssertions();

    expect(errorsModule.errorDetail(new Error("boom"))).toBe("boom");
    expect(errorsModule.errorDetail("text")).toBe("text");
    expect(errorsModule.errorDetail({ message: "object" })).toBe("object");
    expect(errorsModule.errorDetail({ message: 3 })).toBe("");
    expect(errorsModule.errorMessage({ message: "object" })).toBe("object");
    expect(errorsModule.errorMessage("fallback")).toBe("fallback");
    expect(errorsModule.errorMessage(undefined)).toBe("");
    expect(errorsModule.errorMessage(42)).toBe("42");
  });

  test("resolves the desktop bridge and handles text context menus", () => {
    expect.hasAssertions();

    expect(desktopBridgeModule.getDesktopBridge()).toBeUndefined();

    const showNoteEditorTextMenu = vi.fn(),
      bridge = {
        getScrapeBrowserStatus: vi.fn(),
        openScrapeBrowser: vi.fn(),
        showNoteEditorTextMenu,
      };
    vi.stubGlobal("noteHarborDesktop", bridge);

    expect(desktopBridgeModule.getDesktopBridge()).toBe(bridge);

    const input = document.createElement("input");
    input.value = "hello";
    input.setSelectionRange(0, 2);
    const event = {
        preventDefault: vi.fn(),
        target: input,
      } as unknown as LockedDOMMouseEvent,
      menuHandler = desktopBridgeModule.handleNoteEditorTextContextMenu;
    menuHandler(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(showNoteEditorTextMenu).toHaveBeenCalledWith({ hasSelection: true });

    input.setSelectionRange(1, 1);
    menuHandler(event);

    expect(showNoteEditorTextMenu).toHaveBeenLastCalledWith({
      hasSelection: false,
    });

    const divEvent = {
      preventDefault: vi.fn(),
      target: document.createElement("div"),
    } as unknown as LockedDOMMouseEvent;
    menuHandler(divEvent);

    expect(showNoteEditorTextMenu).toHaveBeenLastCalledWith({
      hasSelection: false,
    });

    vi.stubGlobal("noteHarborDesktop", {
      getScrapeBrowserStatus: vi.fn(),
      openScrapeBrowser: vi.fn(),
    });
    const noMenuEvent = {
      preventDefault: vi.fn(),
      target: document.createElement("div"),
    } as unknown as LockedDOMMouseEvent;
    menuHandler(noMenuEvent);

    expect(noMenuEvent.preventDefault).not.toHaveBeenCalled();

    vi.stubGlobal("noteHarborDesktop", {});

    expect(desktopBridgeModule.getDesktopBridge()).toBeUndefined();
  });

  test("derives note display labels and titles", () => {
    expect.hasAssertions();

    expect(
      noteLabelsModule.getNoteDisplayLabel(
        makeNote({ catalog_number: "C1", denomination: "One" }),
      ),
    ).toBe("One - C1");
    expect(
      noteLabelsModule.getNoteDisplayLabel(makeNote({ denomination: "One" })),
    ).toBe("One");
    expect(
      noteLabelsModule.getNoteDisplayLabel(makeNote({ catalog_number: "C1" })),
    ).toBe("C1");
    expect(noteLabelsModule.getNoteDisplayLabel(undefined)).toBe(
      "Untitled note",
    );
    expect(
      noteLabelsModule.getNoteTitle(makeNote({ denomination: "One" })),
    ).toBe("One");
    expect(noteLabelsModule.getNoteTitle(undefined)).toBe("Untitled note");
    expect(
      noteLabelsModule.getNeighbourLabel(
        makeNote({ denomination: "One", issue_date: "2020" }),
      ),
    ).toBe("One 2020");
    expect(
      noteLabelsModule.getNeighbourLabel(makeNote({ denomination: "One" })),
    ).toBe("One");
    expect(
      noteLabelsModule.getNeighbourLabel(makeNote({ issue_date: "2020" })),
    ).toBe("2020");
    expect(noteLabelsModule.getNeighbourLabel(undefined)).toBe("Untitled note");
  });

  test("detects editable elements and modal surfaces", () => {
    expect.hasAssertions();

    const input = document.createElement("input"),
      checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    const textarea = document.createElement("textarea"),
      select = document.createElement("select"),
      div = document.createElement("div"),
      overlay = document.createElement("div");
    overlay.className = "edit-note-overlay";
    const inputInOverlay = document.createElement("input");
    overlay.append(inputInOverlay);
    const editable = document.createElement("div");
    Reflect.set(editable, "contentEditable", "true");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    const contentInOverlay = document.createElement("div");
    Reflect.set(contentInOverlay, "contentEditable", "true");
    Object.defineProperty(contentInOverlay, "isContentEditable", {
      value: true,
    });
    overlay.append(contentInOverlay);

    expect(editableElementModule.isEditableElement(input)).toBe(true);
    expect(editableElementModule.isEditableElement(textarea)).toBe(true);
    expect(editableElementModule.isEditableElement(select)).toBe(true);
    expect(editableElementModule.isEditableElement(editable)).toBe(true);
    expect(editableElementModule.isEditableElement(div)).toBe(false);
    expect(editableElementModule.isEditableElement(undefined)).toBe(false);

    expect(editableElementModule.ownsPrintableShortcut(input)).toBe(true);
    expect(editableElementModule.ownsPrintableShortcut(checkbox)).toBe(false);
    expect(editableElementModule.ownsPrintableShortcut(textarea)).toBe(true);
    expect(editableElementModule.ownsPrintableShortcut(select)).toBe(true);
    expect(editableElementModule.ownsPrintableShortcut(div)).toBe(false);
    expect(editableElementModule.ownsPrintableShortcut(editable)).toBe(true);
    expect(editableElementModule.ownsPrintableShortcut(undefined)).toBe(false);
    expect(editableElementModule.ownsPrintableShortcut(inputInOverlay)).toBe(
      true,
    );
    expect(editableElementModule.ownsPrintableShortcut(contentInOverlay)).toBe(
      true,
    );
    expect(editableElementModule.MODAL_SURFACE_SELECTOR).toContain("dialog");
    expect(editableElementModule.TABLE_RAIL_SELECTOR).toBe(".table-rail");
  });
});

describe("note clipboard", () => {
  test("parses TSV clipboard rows, normalizes line endings, and handles errors", () => {
    expect.hasAssertions();

    const row =
      "One Leu\t2020-01-02\tC1\tPMG\tVF 20\tWmk\tS1\thttps://x\trare, silver\tnote";

    expect(
      noteClipboardModule.parseNoteDetailsFromClipboardText(`${row}\r\n`),
    ).toStrictEqual({
      catalog_number: "C1",
      denomination: "One Leu",
      grade: "VF 20",
      grading_company: "PMG",
      issue_date: "2020-01-02",
      notes: "note",
      serial: "S1",
      tags: ["rare", "silver"],
      url: "https://x",
      watermark: "Wmk",
    });
    expect(
      noteClipboardModule.parseNoteDetailsFromClipboardText(
        `One\tTwo\tC1\tPMG\tVF\t\t\t\t\t`,
      ).tags,
    ).toStrictEqual([]);

    expect(() =>
      noteClipboardModule.parseNoteDetailsFromClipboardText(""),
    ).toThrow("Clipboard does not contain note details");
    expect(() =>
      noteClipboardModule.parseNoteDetailsFromClipboardText(`${row}\nextra`),
    ).toThrow("Clipboard does not contain note details");
    expect(() =>
      noteClipboardModule.parseNoteDetailsFromClipboardText("only\tthree"),
    ).toThrow("Clipboard does not contain note details");
  });

  test("reads from the Clipboard API and reports unsupported browsers", async () => {
    expect.hasAssertions();

    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn(() => "row") },
    });

    await expect(noteClipboardModule.readTextFromClipboard()).resolves.toBe(
      "row",
    );

    vi.stubGlobal("navigator", {});

    await expect(noteClipboardModule.readTextFromClipboard()).rejects.toThrow(
      "Clipboard read is not supported.",
    );
    expect(noteClipboardModule.noteField).toBeTypeOf("function");
    expect(noteClipboardModule.copyTextToClipboard).toBeTypeOf("function");
    expect(noteClipboardModule.formatNoteAsTsvRow).toBeTypeOf("function");
  });
});

describe("pasted image normalization", () => {
  test("builds jpeg names and skips non-PNGs or missing bitmap support", async () => {
    expect.hasAssertions();

    expect(pastedImagesModule.shouldConvertPastedImage(undefined)).toBe(false);
    expect(
      pastedImagesModule.shouldConvertPastedImage(
        fileLike("a.jpg", "image/jpeg"),
      ),
    ).toBe(false);
    expect(
      pastedImagesModule.shouldConvertPastedImage(
        fileLike("a.PNG", "image/png"),
      ),
    ).toBe(true);
    expect(pastedImagesModule.pastedFileNameToJpeg(undefined)).toBe(
      "pasted-image.jpg",
    );
    expect(pastedImagesModule.pastedFileNameToJpeg(".png")).toBe(
      "pasted-image.jpg",
    );
    expect(pastedImagesModule.pastedFileNameToJpeg("photo.png")).toBe(
      "photo.jpg",
    );

    const png = fileLike("photo.png", "image/png");

    await expect(
      pastedImagesModule.normalizePastedImageFile(png, {
        createImageBitmap: undefined,
      }),
    ).resolves.toBe(png);
    await expect(
      pastedImagesModule.normalizePastedImageFile(png, {
        createImageBitmap: vi.fn(async () => {
          throw new Error("decode");
        }),
      }),
    ).resolves.toBe(png);
    await expect(
      pastedImagesModule.normalizePastedImageFile(png, {
        createCanvas: () => {
          /* empty */
        },
        createImageBitmap: vi.fn(async () => ({
          close: vi.fn(),
          height: 1,
          width: 1,
        })),
      }),
    ).resolves.toBe(png);
  });

  test("converts PNG bitmaps to smaller JPEG files and falls back on failures", async () => {
    expect.hasAssertions();

    const png = fileLike("photo.png", "image/png", 20, "a".repeat(20)),
      bitmap = {
        close: vi.fn(),
        height: 2,
        width: 2,
      } as unknown as ImageBitmap,
      { canvas, drawImage, fillRect } = makeCanvas({
        blob: new Blob(["j"], { type: "image/jpeg" }),
      }),
      converted = await pastedImagesModule.normalizePastedImageFile(png, {
        createCanvas: () => canvas,
        createImageBitmap: vi.fn(async () => bitmap),
      });

    expect(converted.name).toBe("photo.jpg");
    expect(converted.type).toBe("image/jpeg");
    expect(fillRect).toHaveBeenCalledWith(0, 0, 2, 2);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    expect(bitmap.close).toHaveBeenCalled();

    {
      const largeBlob = new Blob([".".repeat(50)], { type: "image/jpeg" }),
        result = await pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => makeCanvas({ blob: largeBlob }).canvas,
          createImageBitmap: vi.fn(async () => bitmap),
        });

      expect(result).toBe(png);
    }
    {
      const noContext = makeCanvas({ context: null });

      await expect(
        pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => noContext.canvas,
          createImageBitmap: vi.fn(async () => bitmap),
        }),
      ).resolves.toBe(png);
    }
    {
      const throwingBitmap = {
        close: vi.fn(),
        height: 2,
        width: 2,
      } as unknown as ImageBitmap;

      await expect(
        pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => {
            throw new Error("canvas");
          },
          createImageBitmap: vi.fn(async () => throwingBitmap),
        }),
      ).resolves.toBe(png);
      expect(throwingBitmap.close).toHaveBeenCalled();
    }
    {
      const { canvas: convertCanvas } = makeCanvas({
        convert: () => {
          throw new Error("encode");
        },
      });

      await expect(
        pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => convertCanvas,
          createImageBitmap: vi.fn(async () => bitmap),
        }),
      ).resolves.toBe(png);
    }
    {
      const { canvas: noConvert, toBlob } = makeCanvas({
        blob: new Blob(["j"], { type: "image/jpeg" }),
        legacy: true,
      });

      await expect(
        pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => noConvert,
          createImageBitmap: vi.fn(async () => bitmap),
        }),
      ).resolves.toBeInstanceOf(File);
      expect(toBlob).toHaveBeenCalled();
    }
    {
      const { canvas: throwLegacy } = makeCanvas({
        legacy: true,
        throwLegacy: true,
      });

      await expect(
        pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => throwLegacy,
          createImageBitmap: vi.fn(async () => bitmap),
        }),
      ).resolves.toBe(png);
    }
    {
      const smallBlob = new Blob(["j"], { type: "image/jpeg" }),
        result = await pastedImagesModule.normalizePastedImageFile(png, {
          createCanvas: () => {
            return makeCanvas({
              blob: smallBlob,
            }).canvas;
          },
          createImageBitmap: vi.fn(async () => bitmap),
        });

      expect(result.name).toBe("photo.jpg");
    }
  });
});

describe("pasted image fallback branches", () => {
  test("uses global bitmap support and handles missing documents and non-PNG files", async () => {
    expect.hasAssertions();

    const png = fileLike("photo.png", "image/png"),
      jpeg = fileLike("photo.jpg", "image/jpeg");

    await expect(
      pastedImagesModule.normalizePastedImageFile(jpeg),
    ).resolves.toBe(jpeg);
    await expect(
      pastedImagesModule.normalizePastedImageFile(png, {
        createImageBitmap: vi.fn(async () => {
          return {
            close: vi.fn(),
            height: 2,
            width: 2,
          };
        }),
      }),
    ).resolves.toBe(png);

    const bitmap = {
        close: vi.fn(),
        height: 2,
        width: 2,
      } as unknown as ImageBitmap,
      createBitmap = vi.fn(async () => bitmap),
      originalCreateBitmap = globalThis.createImageBitmap;
    Reflect.set(globalThis, "createImageBitmap", createBitmap);
    const { canvas, convertToBlob } = makeCanvas({
      blob: new Blob(["j"], { type: "image/jpeg" }),
    });
    Reflect.set(canvas, "convertToBlob", convertToBlob);

    await expect(
      pastedImagesModule.normalizePastedImageFile(png, {
        createCanvas: () => canvas,
      }),
    ).resolves.toBeInstanceOf(File);
    expect(createBitmap).toHaveBeenCalled();
    expect(convertToBlob).toHaveBeenCalled();

    Reflect.set(globalThis, "createImageBitmap", originalCreateBitmap);
  });
});

describe("note image preview data", () => {
  test("builds preview items for full slots, pending fulls, thumbs, and empty labels", () => {
    expect.hasAssertions();

    expect(noteImagePreviewModule.emptyGeneratedThumbnails()).toStrictEqual({
      back: false,
      front: false,
    });
    expect(
      noteImagePreviewModule.firstNonEmptyString(undefined, ""),
    ).toBeUndefined();
    expect(noteImagePreviewModule.firstNonEmptyString("", "b")).toBe("b");
    expect(noteImagePreviewModule.firstNonEmptyString("a", "b")).toBe("a");

    const previews: Record<string, string> = {
        image_back_full: "back.jpg",
        image_back_thumbnail: "back-thumb.jpg",
        image_front_full: "front.jpg",
        image_front_thumbnail: "front-thumb.jpg",
      },
      data = noteImagePreviewModule.buildImagePreviewData(
        " One Leu ",
        "image_back_full",
        {
          imagePreviews: {},
          pendingScrapedImages: {},
          slotPreviewSrc: (slot) => (slot ? (previews[slot.key] ?? "") : ""),
        },
      );

    expect(data.previewNoteLabel).toBe("One Leu");
    expect(data.canPageImagePreview).toBe(true);
    expect(data.imagePreviewIndex).toBe(1);
    expect(data.imagePreviewItem).toStrictEqual({
      alt: "One Leu, Back",
      key: "image_back_full",
      src: "back.jpg",
      thumb: "back-thumb.jpg",
      type: "back",
    });

    const pending = noteImagePreviewModule.buildImagePreviewData(
      "",
      "image_front_full",
      {
        imagePreviews: { image_front_full: "blob:front" },
        pendingScrapedImages: { image_front_full: "https://scraped" },
        slotPreviewSrc: (slot) =>
          slot?.key === "image_front_full" ? "blob:front" : "",
      },
    );

    expect(pending.previewNoteLabel).toBe("Untitled note");
    expect(pending.imagePreviewItem).toMatchObject({
      alt: "Untitled note, Front",
      src: "blob:front",
      thumb: "blob:front",
    });

    const scrapedOnly = noteImagePreviewModule.buildImagePreviewData(
      "One",
      "image_back_full",
      {
        imagePreviews: {},
        pendingScrapedImages: {
          image_back_full: "https://scraped",
        },
        slotPreviewSrc: (slot) =>
          slot?.key === "image_back_full" ? "https://scraped" : "",
      },
    );

    expect(scrapedOnly.imagePreviewItem?.thumb).toBe("https://scraped");

    const empty = noteImagePreviewModule.buildImagePreviewData("One", "x", {
      imagePreviews: {},
      pendingScrapedImages: {},
      slotPreviewSrc: () => "",
    });

    expect(empty).toMatchObject({
      canPageImagePreview: false,
      imagePreviewIndex: -1,
      imagePreviewItem: undefined,
      imagePreviewItems: [],
    });
  });
});

describe("scraped detail curation", () => {
  test("formats labels, finds curated sections, and filters empty entries", () => {
    expect.hasAssertions();

    expect(scrapedDetailsModule.formatScrapedLabel("issue_date")).toBe(
      "Issue Date",
    );
    expect(scrapedDetailsModule.formatScrapedLabel("a__b")).toBe("A B");
    expect(scrapedDetailsModule.isHttpUrl(" https://example.com ")).toBe(true);
    expect(scrapedDetailsModule.isHttpUrl("htp://x")).toBe(false);
    expect(
      scrapedDetailsModule.getScrapePanelTitle(
        makeNote({ grading_company: "PMG" }),
      ),
    ).toBe("PMG scrape");
    expect(scrapedDetailsModule.getScrapePanelTitle(makeNote())).toBe(
      "Scraped details",
    );
    expect(scrapedDetailsModule.getScrapePanelTitle(undefined)).toBe(
      "Scraped details",
    );
    expect(scrapedDetailsModule.getSourceHost("https://example.com/a")).toBe(
      "example.com",
    );
    expect(scrapedDetailsModule.getSourceHost("not a url")).toBe(
      "View source page",
    );
    expect(scrapedDetailsModule.getSourceHost(undefined)).toBe(
      "View source page",
    );
    expect(scrapedDetailsModule.getSourceHost("mailto:x@y")).toBe(
      "View source page",
    );

    const entries = [
        ["region", "France"],
        ["country", "France"],
        ["catalog_number", "C1"],
        ["year", "2020"],
        ["grade_desc", "VF"],
        ["banknote_details", "Details"],
        ["extra", "Value"],
        ["details", { nested: 1 }],
        ["images", ["url"]],
        ["blank", " "],
        ["nullish", null],
      ] as const,
      sections = scrapedDetailsModule.getScrapedDetailSections(entries);

    expect(sections.curated).toStrictEqual([
      ["Country", "France"],
      ["Catalog", "C1"],
      ["Date", "2020"],
      ["Grade", "VF"],
      ["Comment", "Details"],
    ]);
    expect(sections.more).toStrictEqual([
      ["extra", "Value"],
      ["details", { nested: 1 }],
      ["images", ["url"]],
      ["blank", " "],
      ["nullish", null],
    ]);

    expect(archiveFilesModule.formatFileSize(1_048_576)).toBe("1.0 MB");
    expect(archiveFilesModule.formatFileSize(5_242_880)).toBe("5.0 MB");
    expect(
      scrapedDetailsModule.getScrapedDetailEntries(
        makeNote({ scraped_data: { blank: "", country: "France" } }),
      ),
    ).toStrictEqual([["country", "France"]]);
    expect(
      scrapedDetailsModule.getScrapedDetailEntries(
        makeNote({
          scraped_data: {
            details: null,
            images: ["a"],
            keep: "value",
            nullish: null,
          },
        }),
      ),
    ).toStrictEqual([["keep", "value"]]);
    expect(
      scrapedDetailsModule.getScrapedDetailEntries(
        makeNote({
          scraped_data: { details: { country: "France", skip: " " } },
        }),
      ),
    ).toStrictEqual([["country", "France"]]);
    expect(
      scrapedDetailsModule.getScrapedDetailEntries(
        makeNote({ scraped_data: ["array"] }),
      ),
    ).toStrictEqual([]);
    expect(
      scrapedDetailsModule.getScrapedDetailEntries(undefined),
    ).toStrictEqual([]);
  });
});

describe("note scrape edge branches", () => {
  test("handles unknown labels, catalog fallbacks, PCGS/TQG grades, watermarks, years, and arrays", () => {
    expect.hasAssertions();

    expect(
      noteScrapeModule.resolveScrapeUpdates(
        { custom_field: "Old" },
        { custom_field: "New" },
      ),
    ).toStrictEqual({
      autoFillUpdates: {},
      conflicts: [
        {
          currentValue: "Old",
          fieldName: "custom_field",
          label: "custom_field",
          scrapedValue: "New",
        },
      ],
    });
    expect(
      noteScrapeModule.mapScrapedFields(
        { note: "ABC", region: "ROM" },
        "https://www.pmgnotes.com/x",
      ),
    ).not.toHaveProperty("catalog_number");
    expect(
      noteScrapeModule.mapScrapedFields(
        { note: "ROM", region: "ROM" },
        "https://www.pmgnotes.com/x",
      ),
    ).not.toHaveProperty("catalog_number");
    expect(
      noteScrapeModule.mapScrapedFields(
        { note: "123", region: "ROM" },
        "https://www.pmgnotes.com/x",
      ),
    ).toMatchObject({ catalog_number: "123" });
    expect(noteScrapeModule.extractPmgDescriptionFields("1923")).toStrictEqual({
      denomination: undefined,
      issueDate: "1923",
    });
    expect(
      noteScrapeModule.mapScrapedFields(
        { display_grade: "64", grade: "64" },
        "https://www.pcgs.com/banknotes/cert/1",
      ),
    ).toMatchObject({ grade: "64" });
    expect(
      noteScrapeModule.mapScrapedFields(
        { display_grade: "", grade: "Choice 65" },
        "https://www.pcgs.com/banknotes/cert/1",
      ),
    ).toMatchObject({ grade: "65" });
    expect(
      noteScrapeModule.mapScrapedFields(
        { display_grade: "", grade: "Choice" },
        "https://www.pcgs.com/banknotes/cert/1",
      ),
    ).toMatchObject({ grade: "Choice" });
    expect(
      noteScrapeModule.mapScrapedFields(
        { display_grade: "", grade: "" },
        "https://www.pcgs.com/banknotes/cert/1",
      ),
    ).not.toHaveProperty("grade");
    expect(
      noteScrapeModule.mapScrapedFields(
        { signatures_vignettes: "no wmk" },
        "https://www.pmgnotes.com/x",
      ),
    ).not.toHaveProperty("watermark");
    expect(
      noteScrapeModule.mapScrapedFields(
        { year: "1920" },
        "https://www.pmgnotes.com/x",
      ),
    ).toMatchObject({ issue_date: "1920" });
    expect(
      noteScrapeModule.mapScrapedFields(
        { years: "1921" },
        "https://tqggrading.com/x",
      ),
    ).toMatchObject({ issue_date: "1921" });
    expect(
      noteScrapeModule.planScrapeResult({
        currentForm: {},
        result: {
          images: [],
          scraped_data: { list: [1, 2], nested: { ok: true } },
        },
        url: "https://example.com/x",
      }),
    ).toMatchObject({
      details: { list: [1, 2], nested: { ok: true } },
    });
  });
});

describe("scrape browser and request helpers", () => {
  test("maps PMG, PCGS, and TQG scrape fields", () => {
    expect.hasAssertions();

    expect(
      noteScrapeModule.inferGradingCompany("https://www.pmgnotes.com/x"),
    ).toBe("PMG");
    expect(
      noteScrapeModule.inferGradingCompany(
        "https://www.pcgs.com/banknotes/cert/1",
      ),
    ).toBe("PCGS");
    expect(
      noteScrapeModule.inferGradingCompany("https://tqggrading.com/x"),
    ).toBe("TQG");
    expect(
      noteScrapeModule.inferGradingCompany("https://example.com"),
    ).toBeUndefined();

    expect(
      noteScrapeModule.extractPmgDescriptionFields("1 Dollar 1923"),
    ).toStrictEqual({ denomination: "1 Dollar", issueDate: "1923" });
    expect(
      noteScrapeModule.extractPmgDescriptionFields(
        '1 Dollar "SPECIMEN" - Wmk: X - Printer: Y - Sheets of 4 1923 - PMG',
      ),
    ).toStrictEqual({ denomination: "1 Dollar", issueDate: undefined });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("2 Pesos - Printer: Y"),
    ).toStrictEqual({ denomination: "2 Pesos", issueDate: undefined });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("3 Pounds Sheets of 4"),
    ).toStrictEqual({ denomination: "3 Pounds", issueDate: undefined });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("4 Marks 1923 - Something"),
    ).toStrictEqual({ denomination: "4 Marks", issueDate: "1923" });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("5 Francs Pick12 ND (1940)"),
    ).toStrictEqual({ denomination: "5 Francs", issueDate: "1940" });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("5 Francs Pick ND (1940)"),
    ).toStrictEqual({ denomination: "5 Francs", issueDate: "1940" });
    expect(
      noteScrapeModule.extractPmgDescriptionFields("10 Pesos 1930-35"),
    ).toStrictEqual({ denomination: "10 Pesos", issueDate: "1930-35" });
    expect(noteScrapeModule.extractPmgDescriptionFields("")).toStrictEqual({});

    const pmg = noteScrapeModule.mapScrapedFields(
      {
        grade: "65 EPQ",
        note: "ROMM8",
        note_description: "Romania / German Occupation WWI, 1000 Lei ND (1917)",
        region: "ROM",
        serial: "A574029",
        signatures_vignettes: "Wmk: 1000; Sg: A",
        watermark: "",
      },
      "https://www.pmgnotes.com/x",
    );

    expect(pmg).toMatchObject({
      catalog_number: "M8",
      denomination: "1000 Lei",
      grade: "65 EPQ",
      grading_company: "PMG",
      issue_date: "1917",
      serial: "A574029",
    });
    expect(
      noteScrapeModule.mapScrapedFields(
        { signatures_vignettes: "Wmk: 1000; Sg: A" },
        "https://www.pmgnotes.com/x",
      ),
    ).toMatchObject({ watermark: "1000" });

    const pcgs = noteScrapeModule.mapScrapedFields(
      {
        banknote_details: "Note text",
        catalog_number: "C1",
        date: "2021",
        display_grade: "64",
        grade: "64",
        grade_desc: "Choice PPQ",
        serial_number: "PS1",
      },
      "https://www.pcgs.com/banknotes/cert/1",
    );

    expect(pcgs).toMatchObject({
      catalog_number: "C1",
      grade: "64 PPQ",
      grading_company: "PCGS",
      issue_date: "2021",
      notes: "Note text",
      serial: "PS1",
    });
    expect(
      noteScrapeModule.mapScrapedFields(
        {
          date: "ignored",
          designation: "EPQ",
          display_grade: "",
          face_value: "2 Dollars",
          grade: "58",
          serial_no: "T1",
          world_pick: "P1",
        },
        "https://tqggrading.com/x",
      ),
    ).toMatchObject({
      catalog_number: "P1",
      denomination: "2 Dollars",
      grade: "58 EPQ",
      grading_company: "TQG",
      issue_date: "ignored",
      serial: "T1",
    });
  });

  test("resolves scrape updates, conflicts, details, and plans", () => {
    expect.hasAssertions();

    const resolution = noteScrapeModule.resolveScrapeUpdates(
      { denomination: "Current", grade: "VF", issue_date: "" },
      {
        catalog_number: "C1",
        denomination: "Scraped",
        grade: "VF",
        serial: "S1",
        watermark: "",
      },
    );

    expect(resolution).toStrictEqual({
      autoFillUpdates: { catalog_number: "C1", serial: "S1" },
      conflicts: [
        {
          currentValue: "Current",
          fieldName: "denomination",
          label: "Denomination",
          scrapedValue: "Scraped",
        },
      ],
    });
    expect(
      noteScrapeModule.resolveScrapeUpdates({}, { custom_field: "Value" }),
    ).toStrictEqual({
      autoFillUpdates: { custom_field: "Value" },
      conflicts: [],
    });
    expect(
      noteScrapeModule.conflictReplacementUpdates(
        [
          {
            currentValue: "a",
            fieldName: "denomination",
            label: "Denomination",
            scrapedValue: "b",
          },
          {
            currentValue: "c",
            fieldName: "grade",
            label: "Grade",
            scrapedValue: "d",
          },
        ],
        { denomination: "replace" },
      ),
    ).toStrictEqual({ denomination: "b" });
    expect(
      noteScrapeModule.selectionsFor(
        [
          {
            currentValue: "a",
            fieldName: "denomination",
            label: "Denomination",
            scrapedValue: "b",
          },
        ],
        "keep",
      ),
    ).toStrictEqual({ denomination: "keep" });

    expect(noteScrapeModule.scrapeResultReason(0)).toBe("kept");
    expect(noteScrapeModule.scrapeResultReason(2)).toBe("filled");
    expect(noteScrapeModule.scrapePlanReason(0)).toBe("match");
    expect(noteScrapeModule.scrapePlanReason(1)).toBe("filled");
    expect(
      noteScrapeModule.formatScrapeSummary({
        count: 1,
        reason: "filled",
        source: "PMG",
      }),
    ).toBe("Filled 1 field from PMG.");
    expect(
      noteScrapeModule.formatScrapeSummary({
        count: 2,
        reason: "filled",
        source: "PMG",
      }),
    ).toBe("Filled 2 fields from PMG.");
    expect(
      noteScrapeModule.formatScrapeSummary({
        count: 0,
        reason: "kept",
        source: "PMG",
      }),
    ).toBe("No fields changed; the current values were kept.");
    expect(
      noteScrapeModule.formatScrapeSummary({
        count: 0,
        reason: "match",
        source: "PMG",
      }),
    ).toBe("No fields changed; the note already matches PMG.");

    expect(noteScrapeModule.urlHostname("https://www.example.com/x")).toBe(
      "example.com",
    );
    expect(noteScrapeModule.urlHostname("not a url")).toBe("");
    expect(
      noteScrapeModule.isCdpUnreachableError(new Error("json/version")),
    ).toBe(true);
    expect(noteScrapeModule.isCdpUnreachableError(new Error("other"))).toBe(
      false,
    );
    expect(new Set([1, 2, 3])).toBeDefined();
    expect(
      noteScrapeModule.autoPopulateErrorToast(new Error("scrape timed out")),
    ).toBe(
      "Autopopulate timed out before the page loaded. Check the Chrome window for a new-profile setup screen or a bot check, then try again.",
    );
    expect(noteScrapeModule.autoPopulateErrorToast(new Error("broken"))).toBe(
      "broken",
    );
    expect(noteScrapeModule.autoPopulateErrorToast(undefined)).toBe(
      "Scraping failed.",
    );

    const setScrapeDetails = vi.fn(),
      setPendingScrapedImages = vi.fn();
    noteScrapeModule.applyScrapePlanMetadata(
      {
        autoFillUpdates: {},
        conflicts: [],
        details: { grade: "VF" },
        mappedUpdates: {},
        pageFieldNames: [],
        pendingImages: { image_front_full: "https://img" },
        source: "PMG",
      },
      { setPendingScrapedImages, setScrapeDetails },
    );

    expect(setScrapeDetails).toHaveBeenCalledWith({ grade: "VF" });
    expect(setPendingScrapedImages).toHaveBeenCalledWith({
      image_front_full: "https://img",
    });

    setScrapeDetails.mockClear();
    noteScrapeModule.applyScrapePlanMetadata(
      {
        autoFillUpdates: {},
        conflicts: [],
        details: undefined,
        mappedUpdates: {},
        pageFieldNames: [],
        pendingImages: {},
        source: "PMG",
      },
      { setPendingScrapedImages, setScrapeDetails },
    );

    expect(setScrapeDetails).not.toHaveBeenCalled();

    const applyScrapedValues = vi.fn(() => 1),
      openScrapeConflictOverlay = vi.fn(),
      reportScrapeResult = vi.fn(),
      setScrapeProgress = vi.fn(),
      planBase = {
        autoFillUpdates: { denomination: "One" },
        conflicts: [],
        details: undefined,
        mappedUpdates: {},
        pageFieldNames: [],
        pendingImages: {},
        source: "PMG",
      };
    noteScrapeModule.applyScrapePlanFields(planBase, {
      applyScrapedValues,
      openScrapeConflictOverlay,
      reportScrapeResult,
      setScrapeProgress,
    });

    expect(setScrapeProgress).toHaveBeenCalledWith({ count: 1, source: "PMG" });
    expect(reportScrapeResult).toHaveBeenCalledWith("filled");
    expect(openScrapeConflictOverlay).not.toHaveBeenCalled();

    noteScrapeModule.applyScrapePlanFields(
      {
        ...planBase,
        conflicts: [
          {
            currentValue: "a",
            fieldName: "denomination",
            label: "Denomination",
            scrapedValue: "b",
          },
        ],
      },
      {
        applyScrapedValues,
        openScrapeConflictOverlay,
        reportScrapeResult,
        setScrapeProgress,
      },
    );

    expect(openScrapeConflictOverlay).toHaveBeenCalled();
    expect(reportScrapeResult).toHaveBeenCalledTimes(1);

    const plan = noteScrapeModule.planScrapeResult({
      currentForm: { denomination: "Current" },
      result: {
        images: [
          {
            sourceUrl: "https://img",
            type: "front",
            variant: "full",
          },
        ],
        scraped_data: {
          denomination: "Scraped",
          extra: { nested: true },
          grade: "VF",
        },
        url: "https://www.pmgnotes.com/x",
      } as never,
      url: "https://www.pmgnotes.com/x",
    });

    expect(plan).toMatchObject({
      autoFillUpdates: { grade: "VF" },
      conflicts: [
        {
          currentValue: "Current",
          fieldName: "denomination",
          label: "Denomination",
          scrapedValue: "Scraped",
        },
      ],
      details: {
        denomination: "Scraped",
        extra: { nested: true },
        grade: "VF",
      },
      mappedUpdates: { denomination: "Scraped", grade: "VF" },
      pageFieldNames: ["grade", "denomination"],
      pendingImages: { image_front_full: "https://img" },
      source: "PMG",
    });
    expect(
      noteScrapeModule.planScrapeResult({
        currentForm: {},
        result: { images: [], scraped_data: { bad: undefined } },
        url: "https://example.com/x",
      }),
    ).toMatchObject({
      details: undefined,
      source: "example.com",
    });
    expect(
      noteScrapeModule.planScrapeResult({
        currentForm: {},
        result: { images: [], scraped_data: { bad: () => 1 } },
        url: "not a url",
      }),
    ).toMatchObject({ details: undefined, source: "the page" });
    expect(noteScrapeModule.SCRAPE_TOAST_MS).toBe(4000);
    expect(noteScrapeModule.NO_FIELDS_MESSAGE).toContain(
      "No fields were found",
    );
  });

  test("handles scrape browser readiness, launch, polling, and recovery", async () => {
    expect.hasAssertions();

    const available: LockedReferenceObject<boolean> = { current: false },
      readyPromise: LockedReferenceObject<Promise<boolean> | undefined> = {
        current: undefined,
      },
      clear = vi.fn(),
      show = vi.fn(),
      options = {
        clearScrapeBrowserPollTimer: clear,
        desktopBridge: {
          openScrapeBrowser: vi.fn<
            () => Promise<{
              readonly available: boolean;
              readonly error: string | undefined;
            }>
          >(async () => ({ available: true, error: undefined })),
        },
        pollForScrapeBrowserAvailability: vi.fn(async () => true),
        refreshScrapeBrowserAvailability: vi.fn(async () => false),
        scrapeBrowserAvailable: available,
        showScrapeToast: show,
      };

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(true);
    expect(clear).toHaveBeenCalled();

    available.current = false;

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(true);
    expect(available.current).toBe(true);

    available.current = false;
    options.desktopBridge.openScrapeBrowser.mockResolvedValueOnce({
      available: false,
      error: "launch error",
    });

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(false);
    expect(show).toHaveBeenCalledWith("launch error");

    options.desktopBridge.openScrapeBrowser.mockResolvedValueOnce({
      available: false,
      error: undefined,
    });
    options.pollForScrapeBrowserAvailability.mockResolvedValueOnce(false);
    show.mockClear();

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(false);
    expect(show).toHaveBeenCalledWith(
      "Chrome opened, but remote debugging on port 9222 is not ready yet.",
    );

    options.desktopBridge.openScrapeBrowser.mockRejectedValueOnce(
      new Error("open fail"),
    );
    show.mockClear();

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(false);
    expect(show).toHaveBeenCalledWith("open fail");

    options.desktopBridge.openScrapeBrowser.mockRejectedValueOnce(null);
    show.mockClear();

    await expect(
      noteScrapeBrowserModule.doesReadyScrapeBrowser(options),
    ).resolves.toBe(false);
    expect(show).toHaveBeenCalledWith("Could not open Chrome for scraping.");

    const recoveryOptions = {
      clearScrapeBrowserPollTimer: vi.fn(),
      ensureScrapeBrowserReady: vi.fn(async () => true),
      hasDesktopScrapeLauncher: true,
      scrapeBrowserAvailable: available,
      scrapeBrowserReadyPromise: readyPromise,
    };
    available.current = true;
    readyPromise.current = Promise.resolve(true);

    await expect(
      noteScrapeBrowserModule.recoverScrapeError(
        "https://example.com",
        new Error("other"),
        recoveryOptions,
      ),
    ).rejects.toThrow("other");
    expect(available.current).toBe(true);

    await expect(
      noteScrapeBrowserModule.recoverScrapeError(
        "https://example.com",
        new Error("json/version"),
        { ...recoveryOptions, hasDesktopScrapeLauncher: false },
      ),
    ).rejects.toThrow("json/version");

    const preview = {
      images: [],
      scraped_data: {},
      url: "https://example.com",
    };
    vi.mocked(apiModule.scrapePreview).mockResolvedValueOnce(preview);

    await expect(
      noteScrapeBrowserModule.recoverScrapeError(
        "https://example.com",
        new Error("json/version"),
        recoveryOptions,
      ),
    ).resolves.toBe(preview);
    expect(available.current).toBe(false);
    expect(readyPromise.current).toBeUndefined();
    expect(recoveryOptions.clearScrapeBrowserPollTimer).toHaveBeenCalled();

    recoveryOptions.ensureScrapeBrowserReady.mockResolvedValueOnce(false);

    await expect(
      noteScrapeBrowserModule.recoverScrapeError(
        "https://example.com",
        new Error("json/version"),
        recoveryOptions,
      ),
    ).resolves.toBeUndefined();
    expect(noteScrapeBrowserModule.SCRAPE_BROWSER_POLL_INTERVAL_MS).toBe(500);
    expect(noteScrapeBrowserModule.SCRAPE_BROWSER_READY_TIMEOUT_MS).toBe(
      30_000,
    );
  });

  test("scrape preview request clamps timeout and translates abort/timeout failures", async () => {
    expect.hasAssertions();

    const fetchMock = vi.fn(
      (_url: string, _init?: RequestInit): Record<string, unknown> => {
        return {
          json: () => ({ images: [], scraped_data: {} }),
          ok: true,
          status: 200,
        };
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiScrapeModule.scrapePreview("https://example.com"),
    ).resolves.toMatchObject({
      images: [],
      scraped_data: {},
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/scrape/preview",
      expect.objectContaining({
        body: JSON.stringify({ timeoutMs: null, url: "https://example.com" }),
        method: "POST",
      }),
    );

    fetchMock.mockClear();
    await apiScrapeModule.scrapePreview("https://example.com", {
      timeoutMs: 999_999,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/scrape/preview",
      expect.objectContaining({
        body: JSON.stringify({
          timeoutMs: 120_000,
          url: "https://example.com",
        }),
      }),
    );

    await apiScrapeModule.scrapePreview("https://example.com", {
      timeoutMs: -1,
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/scrape/preview",
      expect.objectContaining({
        body: JSON.stringify({ timeoutMs: null, url: "https://example.com" }),
      }),
    );

    const abortError = new Error("aborted");
    abortError.name = "AbortError";
    fetchMock.mockRejectedValueOnce(abortError);

    await expect(
      apiScrapeModule.scrapePreview("https://example.com"),
    ).rejects.toThrow("Autopopulate timed out before the page loaded.");

    fetchMock.mockResolvedValueOnce({
      json: () => ({ error: "timeout exceeded" }),
      ok: false,
      status: 500,
    });

    await expect(
      apiScrapeModule.scrapePreview("https://example.com"),
    ).rejects.toThrow("Autopopulate timed out before the page loaded.");

    fetchMock.mockRejectedValueOnce(new Error("plain failure"));

    await expect(
      apiScrapeModule.scrapePreview("https://example.com"),
    ).rejects.toThrow("Request failed.");

    const browserPreview = {
      images: [],
      scraped_data: {},
      url: "https://example.com",
    };
    vi.mocked(apiModule.scrapePreview).mockResolvedValueOnce(browserPreview);

    await expect(
      noteScrapeBrowserModule.scrapePreviewWithTimeout("https://example.com"),
    ).resolves.toBe(browserPreview);
    expect(apiModule.scrapePreview).toHaveBeenLastCalledWith(
      "https://example.com",
      { timeoutMs: 45_000 },
    );
    expect(apiScrapeModule.scrapeTimeoutMessage).toContain(
      "Autopopulate timed out",
    );
  });
});
