import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import ScrapedDetailsPanel from "../../src/components/note-form/scraped-details-panel";

describe("scraped details panel", () => {
  test("renders source_url as an external link", () => {
    expect.hasAssertions();

    render(
      <ScrapedDetailsPanel
        scrapeDetails={{ source_url: "https://example.com/note/123" }}
      />,
    );

    const link = screen.getByRole("link", {
      name: "https://example.com/note/123",
    });

    expect(link).toHaveAttribute("href", "https://example.com/note/123");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });
});
