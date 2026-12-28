/* oxlint-disable eslint/max-lines-per-function, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test } from "vitest";
import { For } from "solid-js";
import MenuIcon from "../src/components/menu-icon";
import { render } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  iconNames = [
    "arrow-down",
    "arrow-up",
    "check-circle",
    "circle",
    "clear-cover",
    "copy",
    "cover",
    "delete",
    "details",
    "edit",
    "group-add",
    "insert",
    "move",
    "note-add",
    "open",
    "replace",
    "shell-add",
    "siblings",
    "source",
  ];

describe("menu icons", () => {
  test("renders every named glyph inside its frame", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = (
        <div>
          <For each={iconNames}>
            {(name) => {
              const result = <MenuIcon name={name} />;
              return result;
            }}
          </For>
        </div>
      );
      return result;
    });
    flushStagedWrites();

    const frames = [...container.querySelectorAll("svg")];

    expect(frames).toHaveLength(iconNames.length);

    for (const frame of frames) {
      expect(frame).toHaveClass("row-actions-menu-icon");
      expect(frame).toHaveAttribute("aria-hidden", "true");
      expect(frame.childElementCount).toBeGreaterThan(0);
    }
  });

  test("renders nothing for an unknown name and applies a custom class", () => {
    expect.hasAssertions();

    const { container } = render(() => {
      const result = (
        <>
          <MenuIcon elementClass="custom-icon" name="edit" />
          <MenuIcon name="unknown" />
        </>
      );
      return result;
    });
    flushStagedWrites();

    const frames = container.querySelectorAll("svg");

    expect(frames).toHaveLength(1);
    expect(frames[0]).toHaveClass("custom-icon");
  });
});
