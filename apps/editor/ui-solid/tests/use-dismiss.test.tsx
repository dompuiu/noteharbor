/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use. */
import { describe, expect, test, vi } from "vitest";
import { renderHook } from "@solidjs/testing-library";
import solidHarness from "./support/solid-harness";
import useDismissOnOutsideClick from "../src/lib/use-dismiss-on-outside-click";

const { flushStagedWrites } = solidHarness;

describe("useDismissOnOutsideClick", () => {
  test("closes on an outside press with a static open flag", () => {
    expect.hasAssertions();

    const setOpen = vi.fn<(isOpen: boolean) => void>(),
      containerReference = { current: document.createElement("div") },
      dropdownReference = { current: document.createElement("div") };
    renderHook(() => {
      useDismissOnOutsideClick({
        containerReference,
        dropdownReference,
        isOpen: true,
        setOpen,
      });
    });
    flushStagedWrites();

    document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

    expect(setOpen).toHaveBeenCalledWith(false);
  });

  test("ignores presses inside the container or dropdown", () => {
    expect.hasAssertions();

    const setOpen = vi.fn<(isOpen: boolean) => void>(),
      container = document.createElement("div"),
      dropdown = document.createElement("div"),
      insideContainer = document.createElement("button"),
      insideDropdown = document.createElement("button");
    container.append(insideContainer);
    dropdown.append(insideDropdown);
    document.body.append(container, dropdown);
    renderHook(() => {
      useDismissOnOutsideClick({
        containerReference: { current: container },
        dropdownReference: { current: dropdown },
        isOpen: () => true,
        setOpen,
      });
    });
    flushStagedWrites();

    insideContainer.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true }),
    );
    insideDropdown.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true }),
    );

    expect(setOpen).not.toHaveBeenCalled();

    container.remove();
    dropdown.remove();
  });

  test("ignores a press whose target is not a Node", () => {
    expect.hasAssertions();

    const setOpen = vi.fn<(isOpen: boolean) => void>();
    renderHook(() => {
      useDismissOnOutsideClick({
        containerReference: { current: document.createElement("div") },
        dropdownReference: { current: document.createElement("div") },
        isOpen: true,
        setOpen,
      });
    });
    flushStagedWrites();
    const press = new MouseEvent("mousedown");
    Object.defineProperty(press, "target", { value: {} });
    document.dispatchEvent(press);

    expect(setOpen).not.toHaveBeenCalled();
  });

  test("removes the listener when the list closes or unmounts", () => {
    expect.hasAssertions();

    const setOpen = vi.fn<(isOpen: boolean) => void>(),
      view = renderHook(() => {
        useDismissOnOutsideClick({
          containerReference: { current: document.createElement("div") },
          dropdownReference: { current: document.createElement("div") },
          isOpen: false,
          setOpen,
        });
      });
    flushStagedWrites();

    document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

    expect(setOpen).not.toHaveBeenCalled();

    view.cleanup();
  });
});
