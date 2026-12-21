import { describe, expect, test, vi } from "vitest";
import { render } from "@testing-library/react";
import useTableRowHandlers from "../../src/lib/use-table-row-handlers";

const Harness = function Harness({
  registerRowElement,
}: {
  registerRowElement: () => void;
}) {
  const { rowHandlers } = useTableRowHandlers({
    applyTagFilter: vi.fn(),
    focusedRowIdRef: { current: undefined },
    handleCopyNoteDetails: vi.fn(),
    handleDeleteNote: vi.fn(async () => true),
    handleRowReorder: vi.fn(),
    hideThumbPreview: vi.fn(),
    lastRowFocusNoteIdRef: { current: undefined },
    mouseFocusSuppressRef: { current: false },
    openCreateNoteAfter: vi.fn(),
    openEditor: vi.fn(),
    openMoveForNote: vi.fn(),
    openSlideshow: vi.fn(),
    registerRowElement,
    setActiveNoteId: vi.fn(),
    showThumbPreview: vi.fn(),
    thumbPreviewElementMapRef: { current: new Map() },
    toggleNote: vi.fn(),
  });

  return (
    <div
      ref={(element) => {
        if (element) {
          rowHandlers.onRowElement(1, element);
        }
      }}
    />
  );
};

describe("useTableRowHandlers", () => {
  test("registers a row from its initial commit callback ref", () => {
    expect.hasAssertions();

    const registerRowElement = vi.fn();
    render(<Harness registerRowElement={registerRowElement} />);

    expect(registerRowElement).toHaveBeenCalledWith(
      1,
      expect.any(HTMLDivElement),
    );
  });
});
