import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import overlayModule from "../src/components/table-performance-overlay";

const { ShowcasePerformanceOverlay } = overlayModule;

describe("performance overlay placeholder", () => {
  test("renders its children pass-through", () => {
    expect.hasAssertions();

    render(() => {
      const view = (
        <ShowcasePerformanceOverlay>
          <span>overlay body</span>
        </ShowcasePerformanceOverlay>
      );
      return view;
    });

    expect(screen.getByText("overlay body")).toBeInTheDocument();
  });
});
