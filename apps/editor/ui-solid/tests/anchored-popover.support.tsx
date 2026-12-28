import { type Mock, expect, vi } from "vitest";
import {
  createRouter,
  defineRoutes,
  memoryHistory,
  useNavigate,
} from "@solidjs/router";
import AnchoredPopover from "../src/components/anchored-popover";
import type AnchoredPopoverTypes from "../src/components/anchored-popover.types";
import type { JSX } from "@solidjs/web";
import { screen } from "@solidjs/testing-library";

type AnchoredPopoverHandle = AnchoredPopoverTypes["AnchoredPopoverHandle"];
type AnchoredPopoverProperties =
  AnchoredPopoverTypes["AnchoredPopoverProperties"];

interface HarnessProperties {
  readonly align?: AnchoredPopoverProperties["align"];
  readonly children?: AnchoredPopoverProperties["children"];
  readonly closeOnRouteChange?: boolean;
  readonly initialFocus?: AnchoredPopoverProperties["initialFocus"];
  readonly onHandle?: AnchoredPopoverProperties["onHandle"];
  readonly onKeyDown?: AnchoredPopoverProperties["onKeyDown"];
  readonly onOuterKeyDown?: (event: LockedDOMKeyboardEvent) => void;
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
    const navigate = useNavigate();
    return (
      <button
        onClick={() => {
          navigate("/elsewhere");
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
  triggerLabel = function triggerLabel(isOpen: boolean): string {
    if (isOpen) {
      return "Opened";
    }
    return "Open";
  },
  renderHarnessTrigger = function renderHarnessTrigger(
    arguments_: Parameters<AnchoredPopoverProperties["renderTrigger"]>[0],
  ): JSX.Element {
    return (
      <button {...arguments_.triggerProps} class="test-trigger" type="button">
        {triggerLabel(arguments_.open())}
      </button>
    );
  },
  buildPopoverProperties = function buildPopoverProperties(
    properties: HarnessProperties,
  ): AnchoredPopoverProperties {
    return {
      align: properties.align,
      children: properties.children ?? <DefaultPanelBody />,
      closeOnRouteChange: properties.closeOnRouteChange,
      initialFocus: properties.initialFocus,
      onHandle: properties.onHandle,
      onKeyDown: properties.onKeyDown,
      panelClass: "test-panel",
      panelLabel: "Test panel",
      renderTrigger: renderHarnessTrigger,
      revealOnOpen: properties.revealOnOpen,
      role: properties.role ?? "dialog",
    };
  },
  HarnessContent = function HarnessContent(
    properties: HarnessProperties,
  ): JSX.Element {
    return (
      <div
        onKeyDown={(event: LockedDOMKeyboardEvent): void => {
          properties.onOuterKeyDown?.(event);
        }}
      >
        <button type="button">Outside</button>
        {properties.routeChanger === true && <RouteChanger />}
        <AnchoredPopover {...buildPopoverProperties(properties)} />
      </div>
    );
  },
  Harness = function Harness(properties: HarnessProperties): JSX.Element {
    const RouteHarness = function RouteHarness(): JSX.Element {
        return <HarnessContent {...properties} />;
      },
      routes = defineRoutes([{ component: RouteHarness, path: "*" }]),
      Router = createRouter({
        history: memoryHistory("/"),
        routes,
        scrollRestoration: false,
      });
    return (
      <Router>
        {(routeProperties: Readonly<{ children?: ReadonlyContent }>) => {
          const result = <>{routeProperties.children}</>;
          return result;
        }}
      </Router>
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

// eslint-disable-next-line import/no-named-export -- Named type export: support keeps the handle contract beside its harness.
export type { AnchoredPopoverHandle };
export default anchoredPopoverSupport;
