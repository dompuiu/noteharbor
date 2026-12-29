/* oxlint-disable eslint/max-lines-per-function -- Placeholder screen cases share render helpers. */
import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import ShowcaseScreen from "../src/components/showcase-screen";

const runPlaceholderRender = function runPlaceholderRender(): void {
  render(() => {
    const screens = <ShowcaseScreen />;
    return screens;
  });

  expect(screen.getByText("Showcase screen")).toBeInTheDocument();
};

describe("route screen placeholders", () => {
  test("render their named screens", () => {
    expect.hasAssertions();

    runPlaceholderRender();
  });
});
