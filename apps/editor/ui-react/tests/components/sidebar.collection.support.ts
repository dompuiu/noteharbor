import { expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import sidebarSupport from "./sidebar.support";

const {
    CATALOG_ROUTES,
    LONG_NAME_WORD_REPEAT_COUNT,
    collectionAddButton,
    collectionLabels,
    createCollection,
    getCollections,
    makeCollection,
    requireElement,
  } = sidebarSupport,
  openNewCollectionDraft = async function openNewCollectionDraft(
    user: UserEvent,
  ): Promise<void> {
    await user.click(collectionAddButton());

    // Deferred creation: nothing POSTs until Save.
    expect(createCollection).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        CATALOG_ROUTES.collectionEdit("new"),
      );
    });
  },
  expectPendingCollectionDraft = function expectPendingCollectionDraft(): void {
    // The draft is visible in the sidebar while it is pending, above Import.
    const draft = screen.getByRole("link", {
      name: "Unsaved collection: Collection",
    });

    expect(draft).toHaveClass("sidebar-link--pending");
    expect(draft).toHaveAttribute("title", "Collection");
    expect(draft.querySelector(".sidebar-link-pending")).toHaveTextContent(
      "Unsaved",
    );
  },
  expectCatalogSidebarLabels = function expectCatalogSidebarLabels(
    expected: readonly string[],
  ): void {
    const nav = requireElement(document.querySelector(".sidebar-nav"));

    expect(collectionLabels(nav)).toStrictEqual(expected);
  },
  expectNoReorderToggle = function expectNoReorderToggle(): void {
    // Reordering has no mode: no per-group toggle exists.
    expect(
      screen.queryByRole("button", {
        name: /^Reorder (?:Catalog|Showcases)$/,
      }),
    ).not.toBeInTheDocument();
  },
  expectDefaultRowDraggable = function expectDefaultRowDraggable(): void {
    // A saved collection row is the draggable unit; its name stays a link.
    const row = requireElement(
      screen.getByRole("link", { name: "Default" }).closest(".sidebar-row"),
    );

    expect(row).not.toBeNull();
    expect(row).toHaveAttribute("draggable", "true");
    expect(
      screen.getByRole("link", { name: "Default" }).getAttribute("draggable"),
    ).toBe("false");
    // `All notes` is a destination, not a collection: no wrapper, no grip.
    expect(
      screen.getByRole("link", { name: "All notes" }).closest(".sidebar-row"),
    ).toBeNull();
  },
  expectCatalogGrips = function expectCatalogGrips(
    container: LockedHTMLElement,
  ): void {
    const catalogGroup = requireElement(
      container.querySelector(
        '.sidebar-group[aria-labelledby="sidebar-group-catalog"]',
      ),
    );

    expect(catalogGroup.querySelectorAll(".sidebar-ic--grip")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "Move Default up" }),
    ).toBeInTheDocument();
  },
  expectDraggableSidebarRows = function expectDraggableSidebarRows(
    container: LockedHTMLElement,
  ): void {
    expectNoReorderToggle();
    expectDefaultRowDraggable();
    expectCatalogGrips(container);
  },
  mockLongCollectionName = function mockLongCollectionName(): string {
    const longName = "Showcase ".repeat(LONG_NAME_WORD_REPEAT_COUNT).trim();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: longName, note_count: 0 }),
        makeCollection({ id: 2, name: "Default", note_count: 0 }),
      ],
    });
    return longName;
  },
  expectLongCollectionName = function expectLongCollectionName(
    longName: string,
    container: LockedElement,
  ): void {
    // The visible label truncates via CSS; the full name survives on hover
    // And as the link's accessible name.
    const link = screen.getByRole("link", { name: longName }),
      row = requireElement(link.closest(".sidebar-row"));

    expect(link).toHaveAttribute("title", longName);
    expect(link).toHaveAttribute("aria-label", longName);
    expect(row).not.toBeNull();
    expect(row.querySelector(".sidebar-link-label")).toHaveTextContent(
      longName,
    );
    expect(container.querySelector(".sidebar-nav")).toBeInTheDocument();
  },
  sidebarCollectionSupport = {
    expectCatalogSidebarLabels,
    expectDraggableSidebarRows,
    expectLongCollectionName,
    expectPendingCollectionDraft,
    mockLongCollectionName,
    openNewCollectionDraft,
  };

export default sidebarCollectionSupport;
