import type { ComponentProps, JSX } from "react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { type Mock, expect, vi } from "vitest";
import AnchoredPopover from "../../src/components/anchored-popover";
import { screen } from "@testing-library/react";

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
  makePopoverReference = function makePopoverReference(
    reference: HarnessProperties["popoverRef"],
  ): (element: { readonly open: () => void } | null) => void {
    return (element): void => {
      if (typeof reference === "function") {
        reference(element);
        return;
      }
      if (reference !== undefined && reference !== null) {
        Reflect.set(reference, "current", element);
      }
    };
  },
  renderHarnessTrigger = function renderHarnessTrigger({
    open,
    triggerProps,
  }: Parameters<PopoverProperties["renderTrigger"]>[0]): JSX.Element {
    let content = "Open";
    if (open) {
      content = "Opened";
    }
    return (
      <button {...triggerProps} className="test-trigger" type="button">
        {content}
      </button>
    );
  },
  buildPopoverProperties = function buildPopoverProperties(
    properties: HarnessProperties,
  ): PopoverProperties {
    return {
      align: properties.align,
      children: properties.children ?? <DefaultPanelBody />,
      closeOnRouteChange: properties.closeOnRouteChange,
      initialFocus: properties.initialFocus,
      onKeyDown: properties.onKeyDown,
      panelClass: "test-panel",
      panelLabel: "Test panel",
      ref: makePopoverReference(properties.popoverRef),
      renderTrigger: renderHarnessTrigger,
      revealOnOpen: properties.revealOnOpen,
      role: properties.role ?? "dialog",
    };
  },
  HarnessContent = function HarnessContent(
    properties: HarnessProperties,
  ): JSX.Element {
    const { onOuterKeyDown, routeChanger = false } = properties;
    return (
      <div onKeyDown={onOuterKeyDown}>
        <button type="button">Outside</button>
        {routeChanger && <RouteChanger />}
        <AnchoredPopover {...buildPopoverProperties(properties)} />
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
  anchoredPopoverSupport = {
    Harness,
    expectTriggerClosed,
    expectTriggerOpen,
    focusPanelInput,
    mockRects,
    panel,
    requirePanel,
    trigger,
  };

export default anchoredPopoverSupport;
