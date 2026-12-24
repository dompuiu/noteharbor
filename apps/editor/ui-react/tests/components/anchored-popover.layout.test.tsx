import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import anchoredPopoverSupport from "./anchored-popover.support";
import { createRef } from "react";
import userEvent from "@testing-library/user-event";

const { Harness, mockRects, panel, requirePanel, trigger } =
    anchoredPopoverSupport,
  openFromReference = function openFromReference(): {
    readonly reveal: () => void;
  } {
    const popoverReference = createRef<{ readonly open: () => void }>(),
      reveal = vi.fn<() => void>();

    render(<Harness popoverRef={popoverReference} revealOnOpen />);
    trigger().scrollIntoView = reveal;
    act(() => popoverReference.current?.open());

    return { reveal };
  };

describe("anchored popover focus leaving", () => {
  test("closes when focus leaves the trigger and panel", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    fireEvent.focusOut(requirePanel(), {
      relatedTarget: screen.getByRole("button", { name: "Outside" }),
    });

    expect(panel()).toBeNull();
  });
});

describe("anchored popover window events", () => {
  test("closes on a window scroll or resize", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    dispatchEvent(new Event("scroll"));
    await waitFor(() => {
      expect(panel()).toBeNull();
    });

    await user.click(trigger());
    dispatchEvent(new Event("resize"));
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
  });
});

describe("anchored popover default alignment", () => {
  test("aligns the panel's left edge with the trigger's by default", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    mockRects();
    render(<Harness />);

    await user.click(trigger());

    expect(panel()).toHaveStyle({ left: "220px" });
  });
});

describe("anchored popover end alignment", () => {
  test("aligns the panel's right edge with the trigger's", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    mockRects();
    render(<Harness align="end" />);

    await user.click(trigger());

    // The trigger's right edge is 320; the 160-wide panel starts at 160.
    expect(panel()).toHaveStyle({ left: "160px", top: "66px" });
  });
});

describe("anchored popover trigger blur", () => {
  test("closes when focus leaves the trigger with the panel open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness />);

    await user.click(trigger());
    fireEvent.focusOut(trigger(), {
      relatedTarget: screen.getByRole("button", { name: "Outside" }),
    });

    expect(panel()).toBeNull();
  });
});

describe("anchored popover imperative open", () => {
  test("opens from the ref and reveals the trigger first", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      { reveal } = openFromReference();

    expect(panel()).toBeInTheDocument();
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(reveal).toHaveBeenCalledTimes(1);

    // A second click still closes what the ref opened.
    await user.click(trigger());

    expect(panel()).toBeNull();
  });
});

describe("anchored popover route changes", () => {
  test("closes when navigation leaves the screen", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<Harness closeOnRouteChange routeChanger />);

    await user.click(trigger());

    expect(panel()).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Change route" }));

    await waitFor(() => {
      expect(panel()).toBeNull();
    });
  });
});
