/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import anchoredPopoverSupport, {
  type AnchoredPopoverHandle,
} from "./anchored-popover.support";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";

const { Harness, mockRects, panel, requirePanel, trigger } =
    anchoredPopoverSupport,
  { flushStagedWrites } = solidHarness,
  click = function click(element: Element): void {
    fireEvent.click(element);
    flushStagedWrites();
  },
  openFromHandle = function openFromHandle(): {
    readonly reveal: () => void;
  } {
    const handleState: {
        handle?: AnchoredPopoverHandle;
      } = {},
      reveal = vi.fn<() => void>();
    render(() => {
      const result = (
        <Harness
          onHandle={(handle) => {
            handleState.handle = handle;
          }}
          revealOnOpen
        />
      );
      return result;
    });
    trigger().scrollIntoView = reveal;
    handleState.handle?.open();
    flushStagedWrites();
    return { reveal };
  };

const pickRect = function pickRect(
  isPanel: boolean,
  anchorBox: DOMRect,
  panelBox: DOMRect,
): DOMRect {
  if (isPanel) {
    return panelBox;
  }
  return anchorBox;
};

describe("anchored popover focus leaving", () => {
  test("closes when focus leaves the trigger and panel", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.focusOut(requirePanel(), {
      relatedTarget: screen.getByRole("button", { name: "Outside" }),
    });
    flushStagedWrites();

    expect(panel()).toBeNull();
  });
});

describe("anchored popover window events", () => {
  test("closes on a window scroll or resize", async () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    dispatchEvent(new Event("scroll"));
    flushStagedWrites();
    await waitFor(() => {
      expect(panel()).toBeNull();
    });

    click(trigger());
    dispatchEvent(new Event("resize"));
    flushStagedWrites();
    await waitFor(() => {
      expect(panel()).toBeNull();
    });
  });
});

describe("anchored popover default alignment", () => {
  test("aligns the panel's left edge with the trigger's by default", () => {
    expect.hasAssertions();

    mockRects();
    render(() => <Harness />);

    click(trigger());

    expect(panel()).toHaveStyle({ left: "220px" });
  });
});

describe("anchored popover end alignment", () => {
  test("aligns the panel's right edge with the trigger's", () => {
    expect.hasAssertions();

    mockRects();
    render(() => <Harness align="end" />);

    click(trigger());

    expect(panel()).toHaveStyle({ left: "160px", top: "66px" });
  });
});

describe("anchored popover trigger blur", () => {
  test("closes when focus leaves the trigger with the panel open", () => {
    expect.hasAssertions();

    render(() => <Harness />);

    click(trigger());
    fireEvent.focusOut(trigger(), {
      relatedTarget: screen.getByRole("button", { name: "Outside" }),
    });
    flushStagedWrites();

    expect(panel()).toBeNull();
  });
});

describe("anchored popover handle open", () => {
  test("opens from the handle and reveals the trigger first", () => {
    expect.hasAssertions();

    const { reveal } = openFromHandle();

    expect(panel()).toBeInTheDocument();
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(reveal).toHaveBeenCalledTimes(1);

    click(trigger());

    expect(panel()).toBeNull();
  });
});

describe("anchored popover route changes", () => {
  test("closes when navigation leaves the screen", async () => {
    expect.hasAssertions();

    render(() => <Harness closeOnRouteChange routeChanger />);

    click(trigger());

    expect(panel()).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Change route" }));
    flushStagedWrites();

    await waitFor(() => {
      expect(panel()).toBeNull();
    });
  });
});

describe("anchored popover bottom flip", () => {
  test("flips above a trigger near the viewport bottom", () => {
    expect.hasAssertions();

    const anchorBox = {
        bottom: 740,
        height: 40,
        left: 220,
        right: 320,
        toJSON: (): Record<string, never> => ({}),
        top: 700,
        width: 100,
        x: 220,
        y: 700,
      },
      panelBox = {
        bottom: 300,
        height: 300,
        left: 0,
        right: 160,
        toJSON: (): Record<string, never> => ({}),
        top: 0,
        width: 160,
        x: 0,
        y: 0,
      };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function mockedRect(this: HTMLElement): DOMRect {
        return pickRect(
          this.classList.contains("test-panel"),
          anchorBox,
          panelBox,
        );
      },
    );
    render(() => <Harness />);

    click(trigger());

    expect(panel()).toHaveStyle({ top: "394px" });
  });
});

describe("anchored popover reveal scroll", () => {
  test("ignores the reveal's scroll event and closes on a later one", () => {
    expect.hasAssertions();

    const handleState: { handle?: AnchoredPopoverHandle } = {},
      scrollerState: { element?: HTMLElement | null } = {};
    render(() => {
      const result = (
        <div
          ref={(element: HTMLElement | null): void => {
            scrollerState.element = element;
          }}
        >
          <Harness
            onHandle={(handle) => {
              handleState.handle = handle;
            }}
            revealOnOpen
          />
        </div>
      );
      return result;
    });
    const scroller = requireElement(scrollerState.element);

    Object.defineProperties(scroller, {
      clientWidth: { configurable: true, value: 100 },
      scrollWidth: { configurable: true, value: 500 },
    });
    scroller.getBoundingClientRect = (): DOMRect => {
      const result = {
        bottom: 50,
        height: 50,
        left: 100,
        right: 150,
        toJSON: (): Record<string, never> => ({}),
        top: 0,
        width: 50,
        x: 100,
        y: 0,
      };
      return result;
    };
    trigger().getBoundingClientRect = (): DOMRect => {
      const result = {
        bottom: 40,
        height: 40,
        left: 10,
        right: 110,
        toJSON: (): Record<string, never> => ({}),
        top: 0,
        width: 100,
        x: 10,
        y: 0,
      };
      return result;
    };
    trigger().scrollIntoView = vi.fn(() => {
      scroller.scrollLeft = 15;
    });
    handleState.handle?.open();
    flushStagedWrites();

    scroller.dispatchEvent(new Event("scroll"));
    flushStagedWrites();

    expect(panel()).toBeInTheDocument();

    scroller.dispatchEvent(new Event("scroll"));
    flushStagedWrites();

    expect(panel()).toBeNull();
  });
});
