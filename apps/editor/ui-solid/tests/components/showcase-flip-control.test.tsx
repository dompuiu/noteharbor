/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-flip-control test suite mirrors the React scenarios and shares their fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "../support/solid-testing-library";
import ShowcaseFlipControl from "../../src/components/showcase-flip-control";

const renderTabCell = function renderTabCell(): ReturnType<typeof render> {
    return render(() => (
      <div class="showcase-catalog-cell">
        <ShowcaseFlipControl swapped={false} />
        <button class="showcase-item-menu-trigger" type="button">
          Menu
        </button>
        <button data-showcase-focus="siblings" type="button">
          Siblings
        </button>
      </div>
    ));
  },
  renderOwnershipCell = function renderOwnershipCell(): ReturnType<
    typeof render
  > {
    return render(() => (
      <div class="showcase-catalog-cell">
        <ShowcaseFlipControl swapped={false} />
        <button data-showcase-focus="ownership" type="button">
          Owned
        </button>
      </div>
    ));
  },
  renderBareCell = function renderBareCell(): ReturnType<typeof render> {
    return render(() => (
      <div class="showcase-catalog-cell">
        <ShowcaseFlipControl swapped={false} />
      </div>
    ));
  },
  expectBareCellIgnoresTab = function expectBareCellIgnoresTab(): void {
    const bare = renderBareCell();

    fireEvent.keyDown(bare.getByRole("button", { name: "Show back" }), {
      key: "Tab",
    });
  },
  toggleReportingScenario = function toggleReportingScenario(): void {
    const onToggle = vi.fn<(isViaPointer: boolean) => void>();
    render(() => <ShowcaseFlipControl onToggle={onToggle} swapped={false} />);
    {
      const flip = screen.getByRole("button", { name: "Show back" });

      fireEvent.click(flip);
      fireEvent.keyDown(flip, { key: "Enter" });
      fireEvent.keyDown(flip, { key: " " });
      fireEvent.keyDown(flip, { key: "a" });
    }

    expect(onToggle.mock.calls).toStrictEqual([[true], [false], [false]]);
  },
  swappedLabelScenario = function swappedLabelScenario(): void {
    render(() => <ShowcaseFlipControl swapped />);

    expect(screen.getByRole("button", { name: "Show front" })).toHaveAttribute(
      "title",
      "Show front",
    );
  },
  siblingTabScenario = function siblingTabScenario(): void {
    const { container } = renderTabCell(),
      flip = screen.getByRole("button", { name: "Show back" }),
      menu = container.querySelector<HTMLButtonElement>(
        ".showcase-item-menu-trigger",
      ),
      siblings = container.querySelector<HTMLButtonElement>(
        '[data-showcase-focus="siblings"]',
      );

    fireEvent.keyDown(flip, { key: "Tab", shiftKey: true });

    expect(menu).toHaveFocus();

    fireEvent.keyDown(flip, { key: "Tab" });

    expect(siblings).toHaveFocus();
  },
  fallbackTabScenario = function fallbackTabScenario(): void {
    const first = renderOwnershipCell(),
      flip = screen.getByRole("button", { name: "Show back" }),
      ownership = first.container.querySelector<HTMLButtonElement>(
        '[data-showcase-focus="ownership"]',
      );

    fireEvent.keyDown(flip, { key: "Tab" });

    expect(ownership).toHaveFocus();

    fireEvent.keyDown(flip, { key: "Tab", shiftKey: true });

    expect(ownership).toHaveFocus();

    first.unmount();
    expectBareCellIgnoresTab();
  },
  registerToggleTests = function registerToggleTests(): void {
    test("reports pointer and keyboard toggles", () => {
      expect.hasAssertions();

      toggleReportingScenario();
    });

    test("shows the front label when swapped", () => {
      expect.hasAssertions();

      swappedLabelScenario();
    });
  },
  registerTabTests = function registerTabTests(): void {
    test("tab moves between the card controls", () => {
      expect.hasAssertions();

      siblingTabScenario();
    });

    test("tab falls back to ownership or check, and ignores missing targets", () => {
      expect.hasAssertions();

      fallbackTabScenario();
    });
  };

describe("showcase flip control", () => {
  registerToggleTests();
  registerTabTests();
});
