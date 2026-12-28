import { describe, expect, test } from "vitest";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import tagsFieldBehaviorSupport from "./support/tags-field.behavior.support";
import tagsFieldModule from "../src/components/tags-field";

const { HighlightMatch } = tagsFieldModule,
  { flushStagedWrites } = solidHarness,
  {
    runArrowDownParent,
    runDebouncesSearch,
    runEscapeDoubleClick,
    runNotices,
    runPasteAndCommas,
    runReferenceMethods,
    runReportsHeight,
    runRetainedHighlight,
    runSuggestionPicks,
  } = tagsFieldBehaviorSupport;

describe("highlight match edge cases", () => {
  test("returns plain text when the query is empty or does not match", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = <HighlightMatch text="silver" query="gold" />;
      return result;
    });
    flushStagedWrites();

    expect(container.textContent).toBe("silver");
    expect(container.querySelector(":scope span span")).toBeNull();
  });
});

describe("tags field behaviors", () => {
  test("exposes focus, select, and add through its handle", () => {
    expect.hasAssertions();

    runReferenceMethods();
  });

  test("reports height on layout and observer updates", () => {
    expect.hasAssertions();

    runReportsHeight();
  });

  test("debounces onSearch with the normalized draft", () => {
    expect.hasAssertions();

    runDebouncesSearch();
  });
});

describe("tags field notices and suggestions", () => {
  test("reports too-long, duplicate, and limit notices", () => {
    expect.hasAssertions();

    runNotices();
  });

  test("handles paste with commas and comma/enter commits", () => {
    expect.hasAssertions();

    runPasteAndCommas();
  });

  test("opens suggestions on ArrowDown and picks or creates tags", () => {
    expect.hasAssertions();

    runSuggestionPicks();
  });
});

describe("tags field keyboard behaviors", () => {
  test("handles Enter from a closed list with a retained highlight", () => {
    expect.hasAssertions();

    runRetainedHighlight();
  });

  test("closes on Escape and opens on double click", () => {
    expect.hasAssertions();

    runEscapeDoubleClick();
  });

  test("hands ArrowDown to the parent when the list cannot open", () => {
    expect.hasAssertions();

    runArrowDownParent();
  });
});
