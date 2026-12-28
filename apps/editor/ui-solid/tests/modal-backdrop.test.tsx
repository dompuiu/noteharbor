/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, typescript/prefer-readonly-parameter-types -- Scenario test bodies keep setup and assertions together; scenario tests declare setup and asserted elements near their use; DOM fixtures pass mutable elements and events by design. */
import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import ModalBackdrop from "../src/components/modal-backdrop";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  labelledByFor = function labelledByFor(
    ariaLabel: string | undefined,
  ): string | undefined {
    if (ariaLabel !== undefined) {
      return undefined;
    }
    return "modal-title";
  },
  renderBackdrop = function renderBackdrop(
    properties: {
      readonly ariaDescribedBy?: string;
      readonly ariaLabel?: string;
      readonly ariaModal?: boolean;
      readonly onBackdropClick?: (event: LockedDOMMouseEvent) => void;
      readonly onClose?: Mock<() => void>;
      readonly panelAs?: "section";
      readonly panelRef?: (element: LockedHTMLElement | null) => void;
    } = {},
  ): { readonly container: HTMLElement; readonly onClose: Mock<() => void> } {
    const onClose = properties.onClose ?? vi.fn<() => void>(),
      view = render((): JSX.Element => {
        const result = (
          <ModalBackdrop
            ariaDescribedBy={properties.ariaDescribedBy}
            ariaLabel={properties.ariaLabel}
            ariaLabelledBy={labelledByFor(properties.ariaLabel)}
            ariaModal={properties.ariaModal}
            backdropClassName="test-backdrop"
            onBackdropClick={properties.onBackdropClick}
            onClose={onClose}
            panelAs={properties.panelAs}
            panelClassName="test-panel"
            panelRef={properties.panelRef}
          >
            <h2 id="modal-title">Test dialog</h2>
            <button type="button">Inside</button>
          </ModalBackdrop>
        );
        return result;
      });
    flushStagedWrites();
    return { container: view.container, onClose };
  };

describe("modal backdrop dialog markup", () => {
  test("renders a named dialog inside its scrim", () => {
    expect.hasAssertions();

    const { container } = renderBackdrop(),
      dialog = screen.getByRole("dialog", { name: "Test dialog" });

    expect(dialog).toHaveClass("test-panel");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(container.firstChild).toHaveClass("test-backdrop");
    expect(container.firstChild).toHaveAttribute("role", "presentation");
  });
});

describe("modal backdrop labels", () => {
  test("forwards a label and description instead of a labelledby", () => {
    expect.hasAssertions();

    renderBackdrop({
      ariaDescribedBy: "modal-description",
      ariaLabel: "Direct label",
    });

    const dialog = screen.getByRole("dialog", { name: "Direct label" });

    expect(dialog).toHaveAttribute("aria-describedby", "modal-description");
    expect(dialog).not.toHaveAttribute("aria-labelledby");
  });
});

describe("modal backdrop scrim click", () => {
  test("clicking the scrim closes the dialog", () => {
    expect.hasAssertions();

    const { container, onClose } = renderBackdrop();

    fireEvent.click(requireElement(container.firstChild));
    flushStagedWrites();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("modal backdrop panel click", () => {
  test("clicking the panel does not close the dialog", () => {
    expect.hasAssertions();

    const { onClose } = renderBackdrop();

    fireEvent.click(screen.getByRole("button", { name: "Inside" }));
    flushStagedWrites();

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("modal backdrop custom click", () => {
  test("onBackdropClick overrides the close handler", () => {
    expect.hasAssertions();

    const onBackdropClick = vi.fn<(event: LockedDOMMouseEvent) => void>(),
      { container, onClose } = renderBackdrop({ onBackdropClick });

    fireEvent.click(requireElement(container.firstChild));
    flushStagedWrites();

    expect(onBackdropClick).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("modal backdrop section ref", () => {
  test("can render the panel as a section and exposes its ref", () => {
    expect.hasAssertions();

    const panelState: { element?: LockedHTMLElement | null } = {};
    renderBackdrop({
      panelAs: "section",
      panelRef: (element) => {
        panelState.element = element;
      },
    });

    const dialog = screen.getByRole("dialog", { name: "Test dialog" });

    expect(dialog.tagName).toBe("SECTION");
    expect(panelState.element).toBe(dialog);
  });
});

describe("modal backdrop non-modal dialog", () => {
  test("omits aria-modal when explicitly false", () => {
    expect.hasAssertions();

    renderBackdrop({ ariaModal: false });

    expect(
      screen.getByRole("dialog", { name: "Test dialog" }),
    ).not.toHaveAttribute("aria-modal");
  });
});
