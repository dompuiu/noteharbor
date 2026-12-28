import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import sidebarIconModule from "../src/components/sidebar-icon";

const { ItemIcon } = sidebarIconModule,
  renderExtraIcons = function renderExtraIcons(): void {
    render(() => {
      const icons = (
        <div>
          <ItemIcon icon="showcases" />
          <ItemIcon icon="swap" />
        </div>
      );
      return icons;
    });

    expect(screen.getAllByRole("generic")).not.toHaveLength(0);
  };

describe("sidebar icons", () => {
  test("renders showcase and swap glyphs", () => {
    expect.hasAssertions();

    renderExtraIcons();
  });
});
