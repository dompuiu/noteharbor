import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import { render } from "@testing-library/react";
import useTableRowHandlers from "../../src/lib/use-table-row-handlers";

const noop = function noop(): void {},
  deleteNote = vi.fn(async () => {
    await Promise.resolve();
    return true;
  }),
  rowHandlerOptions = {
    applyTagFilter: noop,
    focusedRowIdRef: { current: undefined },
    handleCopyNoteDetails: noop,
    handleDeleteNote: deleteNote,
    handleRowReorder: noop,
    hideThumbPreview: noop,
    lastRowFocusNoteIdRef: { current: undefined },
    mouseFocusSuppressRef: { current: false },
    openCreateNoteAfter: noop,
    openEditor: noop,
    openMoveForNote: noop,
    openSlideshow: noop,
    setActiveNoteId: noop,
    showThumbPreview: noop,
    thumbPreviewElementMapRef: { current: new Map() },
    toggleNote: noop,
  },
  Harness = function Harness({
    registerRowElement,
  }: {
    readonly registerRowElement: () => void;
  }): JSX.Element {
    const { rowHandlers } = useTableRowHandlers({
      ...rowHandlerOptions,
      registerRowElement,
    });

    return (
      <div
        ref={(element: LockedHTMLDivElement | null) => {
          if (element !== null) {
            rowHandlers.onRowElement(1, element);
          }
        }}
      />
    );
  };

describe("useTableRowHandlers", () => {
  test("registers a row from its initial commit callback ref", () => {
    expect.hasAssertions();

    const registerRowElement = vi.fn<() => void>();
    render(<Harness registerRowElement={registerRowElement} />);

    expect(registerRowElement).toHaveBeenCalledWith(
      1,
      expect.any(HTMLDivElement),
    );
  });
});
