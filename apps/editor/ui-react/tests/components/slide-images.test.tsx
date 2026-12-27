import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { PreviewItem } from "../../src/lib/slideshow-preview";
import SlideImages from "../../src/components/slide-images";

const items: readonly PreviewItem[] = [
    {
      alt: "1 Leu - P-1, Front",
      kind: "front",
      label: "Front",
      slide: "/front.jpg",
      src: "/front.jpg",
      thumb: "/front.jpg",
    },
    {
      alt: "1 Leu - P-1, Back",
      kind: "back",
      label: "Back",
      slide: "/back.jpg",
      src: "/back.jpg",
      thumb: "/back.jpg",
    },
  ],
  onFail = vi.fn<(source: string) => void>(),
  onOpen = vi.fn<(kind: string, trigger: LockedHTMLButtonElement) => void>(),
  onPreload = vi.fn<(item: PreviewItem) => void>(),
  noKeyWarningScenario = function noKeyWarningScenario(): void {
    const consoleError = vi.spyOn(console, "error");

    render(
      <SlideImages
        failedSources={new Set()}
        holdFull={false}
        items={items}
        onFail={onFail}
        onOpen={onOpen}
        onPreload={onPreload}
        readOnly
      />,
    );

    expect(screen.getAllByRole("button")).toHaveLength(2);

    expect(consoleError).not.toHaveBeenCalled();
  },
  registerTests = function registerTests(): void {
    test("the image plates render without React key warnings", () => {
      expect.hasAssertions();

      noKeyWarningScenario();
    });
  };

describe("slide images", () => {
  registerTests();
});
