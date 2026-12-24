import { type Mock, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ModalBackdrop from "../../src/components/modal-backdrop";
import { createRef } from "react";

const requireElement = function requireElement(value: unknown): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected element to exist");
    }
    return value;
  },
  renderBackdrop = function renderBackdrop(
    properties = {},
  ): ReturnType<typeof render> & { readonly onClose: Mock } {
    const onClose = vi.fn<() => void>(),
      result = render(
        <ModalBackdrop
          ariaLabelledBy="modal-title"
          backdropClassName="test-backdrop"
          onClose={onClose}
          panelClassName="test-panel"
          {...properties}
        >
          <h2 id="modal-title">Test dialog</h2>
          <button type="button">Inside</button>
        </ModalBackdrop>,
      );
    return { ...result, onClose };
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
      ariaLabelledBy: undefined,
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

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("modal backdrop panel click", () => {
  test("clicking the panel does not close the dialog", () => {
    expect.hasAssertions();

    const { onClose } = renderBackdrop();

    fireEvent.click(screen.getByRole("button", { name: "Inside" }));

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("modal backdrop custom click", () => {
  test("onBackdropClick overrides the close handler", () => {
    expect.hasAssertions();

    const onBackdropClick = vi.fn(),
      { container, onClose } = renderBackdrop({ onBackdropClick });

    fireEvent.click(requireElement(container.firstChild));

    expect(onBackdropClick).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("modal backdrop section ref", () => {
  test("can render the panel as a section and exposes its ref", () => {
    expect.hasAssertions();

    const panelReference = createRef();
    renderBackdrop({ panelAs: "section", panelRef: panelReference });

    {
      const dialog = screen.getByRole("dialog", { name: "Test dialog" });

      expect(dialog.tagName).toBe("SECTION");
      expect(panelReference.current).toBe(dialog);
    }
  });
});
