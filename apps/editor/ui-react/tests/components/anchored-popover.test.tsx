import { type ComponentProps, type JSX, createRef } from "react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import AnchoredPopover from "../../src/components/anchored-popover";
import userEvent from "@testing-library/user-event";

type PopoverProperties = ComponentProps<typeof AnchoredPopover>;

interface HarnessProperties {
  readonly align?: PopoverProperties["align"];
  readonly children?: PopoverProperties["children"];
  readonly closeOnRouteChange?: boolean;
  readonly initialFocus?: PopoverProperties["initialFocus"];
  readonly onKeyDown?: PopoverProperties["onKeyDown"];
  readonly onOuterKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly popoverRef?: LockedReference<{ readonly open: () => void }>;
  readonly revealOnOpen?: boolean;
  readonly role?: "dialog" | "menu";
  readonly routeChanger?: boolean;
}

interface RectInput {
  readonly bottom: number;
  readonly height: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly width: number;
}

const RouteChanger = function RouteChanger(): JSX.Element {
    const navigate = useNavigate(),
      changeRoute = async function changeRoute(): Promise<void> {
        await Promise.resolve();
        void navigate("/elsewhere");
      };

    return (
      <button
        onClick={() => {
          void changeRoute();
        }}
        type="button"
      >
        Change route
      </button>
    );
  },
  DefaultPanelBody = function DefaultPanelBody(): JSX.Element {
    return (
      <>
        <input aria-label="Panel choice" type="checkbox" />
        <p>Panel body</p>
      </>
    );
  },
  HarnessContent = function HarnessContent({
    align,
    children,
    closeOnRouteChange,
    initialFocus,
    onKeyDown,
    onOuterKeyDown,
    popoverRef,
    revealOnOpen,
    role = "dialog",
    routeChanger = false,
  }: HarnessProperties): JSX.Element {
    return (
      <div onKeyDown={onOuterKeyDown}>
        <button type="button">Outside</button>
        {routeChanger && <RouteChanger />}
        <AnchoredPopover
          align={align}
          panelClass="test-panel"
          closeOnRouteChange={closeOnRouteChange}
          initialFocus={initialFocus}
          onKeyDown={onKeyDown}
          panelLabel="Test panel"
          ref={(element: { readonly open: () => void } | null): void => {
            const reference = popoverRef;
            if (typeof reference === "function") {
              reference(element);
            } else if (reference !== undefined && reference !== null) {
              Reflect.set(reference, "current", element);
            }
          }}
          renderTrigger={({ open, triggerProps }) => {
            let content = "Open";
            if (open) {
              content = "Opened";
            }
            return (
              <button {...triggerProps} className="test-trigger" type="button">
                {content}
              </button>
            );
          }}
          revealOnOpen={revealOnOpen}
          role={role}
        >
          {children ?? <DefaultPanelBody />}
        </AnchoredPopover>
      </div>
    );
  },
  Harness = function Harness(properties: HarnessProperties): JSX.Element {
    return (
      <MemoryRouter>
        <HarnessContent {...properties} />
      </MemoryRouter>
    );
  },
  rect = function rect({
    bottom,
    height,
    left,
    right,
    top,
    width,
  }: RectInput): DOMRect {
    return {
      bottom,
      height,
      left,
      right,
      toJSON: () => ({}),
      top,
      width,
      x: left,
      y: top,
    };
  },
  anchorBox = rect({
    bottom: 60,
    height: 40,
    left: 220,
    right: 320,
    top: 20,
    width: 100,
  }),
  panelBox = rect({
    bottom: 100,
    height: 100,
    left: 0,
    right: 160,
    top: 0,
    width: 160,
  }),
  // `jsdom` lays nothing out, so the positioning tests hand the trigger and panel
  // Their own viewport boxes.
  mockRects = function mockRects(): Mock<() => DOMRect> {
    return vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function mockedRect(this: LockedHTMLElement) {
        if (this.classList.contains("test-panel")) {
          return panelBox;
        }
        return anchorBox;
      });
  },
  trigger = function trigger(): HTMLElement {
    return screen.getByRole("button", { name: /Open/ });
  },
  panel = function panel(): HTMLElement | null {
    return screen.queryByRole("dialog", { name: "Test panel" });
  },
  requirePanel = function requirePanel(): HTMLElement {
    const found = panel();

    if (!found) {
      throw new Error("Expected the test panel to be open");
    }

    return found;
  },
  focusPanelInput = function focusPanelInput(
    openPanel: LockedHTMLElement,
  ): Element | undefined {
    const input = openPanel.querySelector("input");

    if (!input) {
      return undefined;
    }
    return input;
  },
  expectTriggerClosed = function expectTriggerClosed(): void {
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger()).not.toHaveAttribute("aria-controls");
  },
  expectTriggerOpen = function expectTriggerOpen(): void {
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(trigger()).toHaveAttribute("aria-controls", requirePanel().id);
    expect(trigger()).toHaveAccessibleName("Opened");
  },
  registerPopoverTriggerAndFocusTests =
    function registerPopoverTriggerAndFocusTests(): void {
      test("wires the trigger's aria to the panel while it is open", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        expectTriggerClosed();

        await user.click(trigger());

        expectTriggerOpen();

        await user.click(trigger());

        expect(trigger()).toHaveAttribute("aria-expanded", "false");
        expect(trigger()).not.toHaveAttribute("aria-controls");
        expect(panel()).toBeNull();
      });

      test("names the trigger's popup after the panel's role", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness role="menu" />);

        expect(trigger()).toHaveAttribute("aria-haspopup", "menu");

        await user.click(trigger());

        expect(screen.getByRole("menu", { name: "Test panel" })).toHaveClass(
          "test-panel",
        );
      });

      test("portals the panel out of the trigger's ancestors", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        await user.click(trigger());

        expect(requirePanel().parentElement).toBe(document.body);
      });

      test("focuses the panel itself when the caller names no target", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        await user.click(trigger());

        expect(panel()).toHaveFocus();
      });

      test("focuses the caller's target inside the panel", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness initialFocus={focusPanelInput} />);

        await user.click(trigger());

        expect(within(requirePanel()).getByRole("checkbox")).toHaveFocus();
      });

      test("falls back to the panel when the target is missing", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness initialFocus={(): undefined => {}} />);

        await user.click(trigger());

        expect(panel()).toHaveFocus();
      });

      test("closes on Escape and returns focus to the trigger", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        await user.click(trigger());
        await user.keyboard("{Escape}");

        expect(panel()).toBeNull();
        expect(trigger()).toHaveFocus();
        expect(trigger()).toHaveAttribute("aria-expanded", "false");
      });
    },
  registerPopoverEscapeAndDismissalTests =
    function registerPopoverEscapeAndDismissalTests(): void {
      test("closes on Escape from the trigger while the panel is open", async () => {
        expect.hasAssertions();

        const user = userEvent.setup(),
          onOuterKeyDown =
            vi.fn<
              (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void
            >();
        render(<Harness onOuterKeyDown={onOuterKeyDown} />);

        await user.click(trigger());
        trigger().focus();
        onOuterKeyDown.mockClear();
        await user.keyboard("{Escape}");

        expect(panel()).toBeNull();
        expect(trigger()).toHaveFocus();
        expect(onOuterKeyDown).not.toHaveBeenCalled();
      });

      test("leaves Escape alone while closed", () => {
        expect.hasAssertions();

        const onOuterKeyDown =
          vi.fn<
            (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void
          >();
        render(<Harness onOuterKeyDown={onOuterKeyDown} />);

        fireEvent.keyDown(trigger(), { key: "Escape" });

        expect(onOuterKeyDown).toHaveBeenCalledTimes(1);
        expect(panel()).toBeNull();
      });

      test("hands non-Escape keys to the caller's panel handler", async () => {
        expect.hasAssertions();

        const user = userEvent.setup(),
          onKeyDown = vi.fn<NonNullable<PopoverProperties["onKeyDown"]>>();
        render(<Harness onKeyDown={onKeyDown} />);

        await user.click(trigger());
        onKeyDown.mockClear();
        await user.keyboard("{ArrowDown}");

        expect(onKeyDown).toHaveBeenCalledTimes(1);
        expect(onKeyDown.mock.calls[0][0]).toMatchObject({ key: "ArrowDown" });
        expect(onKeyDown.mock.calls[0][1]).toBe(panel());
      });

      test("keeps Escape out of the caller's panel handler", async () => {
        expect.hasAssertions();

        const user = userEvent.setup(),
          onKeyDown = vi.fn<NonNullable<PopoverProperties["onKeyDown"]>>();
        render(<Harness onKeyDown={onKeyDown} />);

        await user.click(trigger());
        onKeyDown.mockClear();
        await user.keyboard("{Escape}");

        expect(onKeyDown).not.toHaveBeenCalled();
        expect(panel()).toBeNull();
      });

      test("gives function children a close that leaves focus alone", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(
          <Harness>
            {({ close }) => {
              const returnValue = (
                <button
                  onClick={() => {
                    close();
                  }}
                  type="button"
                >
                  Dismiss
                </button>
              );
              return returnValue;
            }}
          </Harness>,
        );

        await user.click(trigger());
        await user.click(
          within(requirePanel()).getByRole("button", { name: "Dismiss" }),
        );

        expect(panel()).toBeNull();
        // Dismissing from inside the panel does not yank focus back to the
        // Trigger; the caller decides where focus goes next.
        expect(trigger()).not.toHaveFocus();
      });

      test("closes on a press outside the trigger and panel", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        await user.click(trigger());
        await user.click(screen.getByRole("button", { name: "Outside" }));

        expect(panel()).toBeNull();
      });

      test("stays open when focus moves back to the trigger", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        render(<Harness />);

        await user.click(trigger());
        fireEvent.focusOut(requirePanel(), { relatedTarget: trigger() });

        expect(panel()).toBeInTheDocument();
      });
    },
  registerPopoverDismissalAndLayoutTests =
    function registerPopoverDismissalAndLayoutTests(): void {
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

      test("aligns the panel's left edge with the trigger's by default", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        mockRects();
        render(<Harness />);

        await user.click(trigger());

        expect(panel()).toHaveStyle({ left: "220px" });
      });

      test("aligns the panel's right edge with the trigger's", async () => {
        expect.hasAssertions();

        const user = userEvent.setup();
        mockRects();
        render(<Harness align="end" />);

        await user.click(trigger());

        // The trigger's right edge is 320; the 160-wide panel starts at 160.
        expect(panel()).toHaveStyle({ left: "160px", top: "66px" });
      });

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

      test("opens from the ref and reveals the trigger first", async () => {
        expect.hasAssertions();

        const user = userEvent.setup(),
          popoverReference = createRef<{ open: () => void }>(),
          reveal = vi.fn<() => void>();
        render(<Harness popoverRef={popoverReference} revealOnOpen />);

        trigger().scrollIntoView = reveal;

        act(() => popoverReference.current?.open());

        expect(panel()).toBeInTheDocument();
        expect(trigger()).toHaveAttribute("aria-expanded", "true");
        expect(reveal).toHaveBeenCalledTimes(1);

        // A second click still closes what the ref opened.
        await user.click(trigger());

        expect(panel()).toBeNull();
      });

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
    };

describe("anchored popover", () => {
  registerPopoverTriggerAndFocusTests();
  registerPopoverEscapeAndDismissalTests();
  registerPopoverDismissalAndLayoutTests();
});
