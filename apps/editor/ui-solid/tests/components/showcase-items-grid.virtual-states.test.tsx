/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/consistent-arrow-return-style -- The showcase-items-grid virtual-states test suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { JSX } from "@solidjs/web";
import { type ComponentProps, createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import MemoryRouter from "../support/memory-router";
import ShowcaseItemsGrid from "../../src/components/showcase-items-grid";
import fixturesModule from "../support/fixtures";
import { render } from "../support/solid-testing-library";
import solidHarness from "../support/solid-harness";

type GridProperties = ComponentProps<typeof ShowcaseItemsGrid>;
type ShowcaseNode = ReturnType<typeof fixturesModule.makeShowcaseNode>;

const { makeNote, makeShowcaseNode } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  NON_VIRTUAL_COUNT = 50,
  VIRTUAL_COUNT = 51,
  LAYOUT_COUNT = 80,
  NODE_ID_OFFSET = 1000,
  baseGridProperties: Omit<GridProperties, "items" | "photoSize"> = {
    canDuplicate: false,
    catalogLayout: "labels",
    onAdd: vi.fn<() => void>(),
    onAddGroupingAfter: vi.fn<() => void>(),
    onAddNoteAfter: vi.fn<() => void>(),
    onAddShellAfter: vi.fn<() => void>(),
    onClearCover: vi.fn<() => void>(),
    onEditShell: vi.fn<() => void>(),
    onMove: vi.fn<() => boolean>(() => true),
    onOpenGrouping: vi.fn<() => void>(),
    onOpenNote: vi.fn<() => void>(),
    onOpenShell: vi.fn<() => void>(),
    onRemove: vi.fn<() => void>(),
    onRenameGrouping: vi.fn<() => void>(),
    onReorder: vi.fn<() => void>(),
    onSetCover: vi.fn<() => void>(),
    parent: undefined,
    reorderEnabled: true,
  },
  makeItems = function makeItems(count: number): readonly ShowcaseNode[] {
    return Array.from({ length: count }, (_entry, index) => {
      const noteId = index + 1;
      return makeShowcaseNode({
        id: noteId + NODE_ID_OFFSET,
        node_type: "note",
        note: makeNote({
          catalog_number: `N${noteId}`,
          id: noteId,
        }),
        note_id: noteId,
      });
    });
  },
  gridElement = function gridElement(
    items: readonly ShowcaseNode[],
    photoSize: string,
  ): JSX.Element {
    return (
      <MemoryRouter>
        <div class="screen-body" style={{ "overflow-y": "auto" }}>
          <ShowcaseItemsGrid
            {...baseGridProperties}
            items={items}
            photoSize={photoSize}
          />
        </div>
      </MemoryRouter>
    );
  },
  renderGrid = function renderGrid(
    items: readonly ShowcaseNode[],
  ): ReturnType<typeof render> {
    return render(() => gridElement(items, "small"));
  },
  expectVirtualGrid = function expectVirtualGrid(
    container: LockedHTMLElement,
    itemCount: number,
  ): void {
    const cards = container.querySelectorAll(".showcase-card");

    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThan(itemCount);
    expect(
      container.querySelector('[data-showcase-virtual-grid="true"]'),
    ).not.toBeNull();
    expect(container.querySelector(".showcase-grid-spacer")).not.toBeNull();
  },
  thresholdScenario = function thresholdScenario(): void {
    const small = renderGrid(makeItems(NON_VIRTUAL_COUNT));

    expect(small.container.querySelectorAll(".showcase-card")).toHaveLength(
      NON_VIRTUAL_COUNT,
    );
    expect(
      small.container.querySelector('[data-showcase-virtual-grid="true"]'),
    ).toBeNull();
    expect(small.container.querySelector(".showcase-grid-spacer")).toBeNull();

    small.unmount();
  },
  virtualThresholdScenario = function virtualThresholdScenario(): void {
    const { container } = renderGrid(makeItems(VIRTUAL_COUNT));

    expectVirtualGrid(container, VIRTUAL_COUNT);
  },
  layoutChangeScenario = function layoutChangeScenario(): void {
    const items = makeItems(LAYOUT_COUNT),
      [photoSize, setPhotoSize] = createSignal("small"),
      view = render(() => (
        <MemoryRouter>
          <div class="screen-body" style={{ "overflow-y": "auto" }}>
            <ShowcaseItemsGrid
              {...baseGridProperties}
              items={items}
              photoSize={photoSize()}
            />
          </div>
        </MemoryRouter>
      ));

    expect(view.getByTestId("showcase-grid")).toHaveAttribute(
      "data-photo-size",
      "small",
    );

    setPhotoSize("large");
    flushStagedWrites();

    expect(view.getByTestId("showcase-grid")).toHaveAttribute(
      "data-photo-size",
      "large",
    );

    expectVirtualGrid(view.container, LAYOUT_COUNT);
  };

describe("showcase items grid virtualization threshold", () => {
  test("keeps a 50-card grid fully mounted", () => {
    expect.hasAssertions();

    thresholdScenario();
  });

  test("virtualizes once the grid crosses the threshold", () => {
    expect.hasAssertions();

    virtualThresholdScenario();
  });
});

describe("showcase items grid layout changes", () => {
  test("re-syncs the virtual window when the photo size changes", () => {
    expect.hasAssertions();

    layoutChangeScenario();
  });
});
