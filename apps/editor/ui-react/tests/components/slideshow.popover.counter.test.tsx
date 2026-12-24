import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import imagePopoverSupport from "./image-popover.support";
import runWithSetupModule from "../support/run-with-setup";

const { popover, required, setupTest } = imagePopoverSupport,
  spinbuttonScenario = function spinbuttonScenario(): void {
    render(popover());

    const counter = screen.getByRole("spinbutton", {
      name: "Image position",
    });

    expect(counter).toHaveAttribute("aria-valuenow", "1");
    expect(counter).toHaveAttribute("aria-valuemin", "1");
    expect(counter).toHaveAttribute("aria-valuemax", "3");
    expect(counter).toHaveAttribute("aria-valuetext", "1 of 3");
  },
  pillScenario = function pillScenario(): void {
    render(popover());

    const counter = required(
      screen
        .getByRole("spinbutton", { name: "Image position" })
        .closest<HTMLElement>(".note-counter-value"),
    );

    // The gap after the noun is CSS margin, so the label and the numbers are
    // Separate text runs.
    expect(counter.querySelector(".note-counter-label")).toHaveTextContent(
      "Image",
    );
    expect(counter).toHaveTextContent("1 / 3");
  };

describe("image popover side and naming", () => {
  test("the image counter is a spinbutton so the position reads as one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, spinbuttonScenario);
  });

  test("the image counter names the image domain in the pill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, pillScenario);
  });
});
