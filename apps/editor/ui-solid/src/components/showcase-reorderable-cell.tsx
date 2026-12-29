/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Reorderable cell owns its drag surface, chrome bar, and embedded card content. */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";
import showcaseReorderableCellHelpersModule from "./showcase-reorderable-cell-helpers";

type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];
type ReorderCellHandlers = ShowcaseReorderableCellTypes["reorderCellHandlers"];

interface ShowcaseReorderableCellProperties {
  readonly nodeId: number;
  readonly label: string | undefined;
  readonly title?: string;
  readonly reorder?: ShowcaseReorderHandle;
  readonly menu?: ReadonlyContent;
  readonly children:
    | ReadonlyContent
    | ((render: ReorderableCellRender) => ReadonlyContent);
  readonly embedded?: boolean;
  readonly container?: boolean;
  readonly drawer?: ReadonlyContent;
  readonly targetChildren?: readonly DomainTypes.ShowcaseNode[];
  readonly springing?: boolean;
}

interface ReorderCellSurfaceProperties {
  readonly children: ReadonlyContent;
  readonly elementClass: string;
  readonly handlers: ReorderCellHandlers;
  readonly isEnabled: boolean;
  readonly isSpringing: boolean;
  readonly nodeId: number;
}

// One grid cell in the always-editable showcase canvas. The whole item is the
// Drag source (the grip is only an affordance), and the cell is also the drop
// Target. The top bar is the item's window chrome: the grip on the left, the
// Actions menu on the right, and — when the card has no footer of its own —
// The item's caption as the title in between. A `menu` node renders in the
// Corner, so reorder and per-item actions live on the same item without a
// Separate edit mode.
//
// Catalog cards bring their own rail, so `embedded` suppresses the generic bar
// And hands the grip to the card. The menu stays a sibling of the card button
// (a button cannot contain another button), but the render function also
// Receives it, so the card can place it between the card and its ownership
// Footer: Tab walks the card body, then the dots, then the ownership label.
const {
    reorderCellClassName,
    reorderCellContent,
    reorderCellGrip,
    reorderCellHandlers,
  } = showcaseReorderableCellHelpersModule,
  reorderCellHandlersForSolid = function reorderCellHandlersForSolid(
    propertiesSolid: ShowcaseReorderableCellProperties,
  ): ReorderCellHandlers {
    const isEnabledSolid = propertiesSolid.reorder !== undefined,
      {
        clear: clearSolid,
        handleDragLeave: handleDragLeaveSolid,
        handleDragOver: handleDragOverSolid,
        handleDragStart: handleDragStartSolid,
        handleDrop: handleDropSolid,
      } = propertiesSolid.reorder ?? {};
    return reorderCellHandlers({
      clear: clearSolid,
      container: propertiesSolid.container ?? false,
      enabled: isEnabledSolid,
      handleDragLeave: handleDragLeaveSolid,
      handleDragOver: handleDragOverSolid,
      handleDragStart: handleDragStartSolid,
      handleDrop: handleDropSolid,
      nodeId: propertiesSolid.nodeId,
      targetChildren: propertiesSolid.targetChildren ?? [],
    });
  },
  dropPlacementForSolid = function dropPlacementForSolid(
    isEnabledSolid: boolean,
    nodeIdSolid: number,
    dropTargetSolid:
      | {
          readonly nodeId: number;
          readonly placement: "before" | "after" | "into";
        }
      | undefined,
  ): "before" | "after" | "into" | undefined {
    if (isEnabledSolid && dropTargetSolid?.nodeId === nodeIdSolid) {
      return dropTargetSolid.placement;
    }
    return undefined;
  },
  reorderCellClassForSolid = function reorderCellClassForSolid(
    propertiesSolid: ShowcaseReorderableCellProperties,
    isEnabledSolid: boolean,
  ): string {
    const {
      draggedId: draggedIdSolid,
      drawerId: drawerIdSolid,
      dropTarget: dropTargetSolid,
    } = propertiesSolid.reorder ?? {};
    return reorderCellClassName({
      draggedId: draggedIdSolid,
      drawerId: drawerIdSolid,
      embedded: propertiesSolid.embedded ?? false,
      enabled: isEnabledSolid,
      nodeId: propertiesSolid.nodeId,
      placement: dropPlacementForSolid(
        isEnabledSolid,
        propertiesSolid.nodeId,
        dropTargetSolid,
      ),
      springing: propertiesSolid.springing ?? false,
    });
  },
  reorderCellContentForSolid = function reorderCellContentForSolid(
    propertiesSolid: ShowcaseReorderableCellProperties,
    isEnabledSolid: boolean,
  ): ReadonlyContent {
    const gripSolid = reorderCellGrip(
      isEnabledSolid,
      propertiesSolid.container ?? false,
      propertiesSolid.label,
    );
    return reorderCellContent({
      children: propertiesSolid.children,
      embedded: propertiesSolid.embedded ?? false,
      grip: gripSolid,
      menu: propertiesSolid.menu,
      title: propertiesSolid.title,
    });
  },
  resolveDraggableSolid = function resolveDraggableSolid(
    isEnabledSolid: boolean,
  ): "true" | "false" {
    if (isEnabledSolid) {
      return "true";
    }
    return "false";
  },
  SpringHoldNotice = function SpringHoldNotice(): JSX.Element {
    return (
      <span aria-hidden="true" class="showcase-spring-hold">
        Hold to open · release to append
      </span>
    );
  },
  ReorderCellSurface = function ReorderCellSurface(
    properties: ReorderCellSurfaceProperties,
  ): JSX.Element {
    return (
      <div
        class={properties.elementClass}
        data-reorder-node-id={properties.nodeId}
        draggable={resolveDraggableSolid(properties.isEnabled)}
        onDragEnd={(): void => {
          properties.handlers.onDragEnd?.();
        }}
        onDragLeave={(
          event: LockedDOMDragEvent<LockedHTMLDivElement>,
        ): void => {
          properties.handlers.onDragLeave?.(event);
        }}
        onDragOver={(event: LockedDOMDragEvent<LockedHTMLDivElement>): void => {
          properties.handlers.onDragOver?.(event);
        }}
        onDragStart={(
          event: LockedDOMDragEvent<LockedHTMLDivElement>,
        ): void => {
          properties.handlers.onDragStart?.(event);
        }}
        onDrop={(event: LockedDOMDragEvent<LockedHTMLDivElement>): void => {
          properties.handlers.onDrop?.(event);
        }}
      >
        {properties.isSpringing && <SpringHoldNotice />}
        {properties.children}
      </div>
    );
  },
  isReorderContentRendererSolid = function isReorderContentRendererSolid(
    valueSolid: ShowcaseReorderableCellProperties["children"],
  ): valueSolid is (renderSolid: ReorderableCellRender) => ReadonlyContent {
    return typeof valueSolid === "function";
  },
  EmbeddedCardContent = function EmbeddedCardContent(properties: {
    readonly cell: ShowcaseReorderableCellProperties;
    readonly content: (renderSolid: ReorderableCellRender) => ReadonlyContent;
  }): JSX.Element {
    const renderArgumentsSolid: ReorderableCellRender = {
      get grip(): ReadonlyContent {
        return reorderCellGrip(
          properties.cell.reorder !== undefined,
          properties.cell.container === true,
          properties.cell.label,
        );
      },
      get menu(): ReadonlyContent {
        return properties.cell.menu;
      },
    };
    return properties.content(renderArgumentsSolid);
  },
  renderReorderableContentSolid = function renderReorderableContentSolid(
    properties: ShowcaseReorderableCellProperties,
    isEnabledSolid: () => boolean,
  ): JSX.Element {
    const childrenSolid = properties.children;
    if (isReorderContentRendererSolid(childrenSolid)) {
      return <EmbeddedCardContent cell={properties} content={childrenSolid} />;
    }
    return reorderCellContentForSolid(properties, isEnabledSolid());
  },
  ShowcaseReorderableCell = function ShowcaseReorderableCell(
    properties: ShowcaseReorderableCellProperties,
  ): JSX.Element {
    const isEnabledSolid = (): boolean => properties.reorder !== undefined;
    return (
      <ReorderCellSurface
        elementClass={reorderCellClassForSolid(properties, isEnabledSolid())}
        handlers={reorderCellHandlersForSolid(properties)}
        isEnabled={isEnabledSolid()}
        isSpringing={properties.springing === true}
        nodeId={properties.nodeId}
      >
        {renderReorderableContentSolid(properties, isEnabledSolid)}
        {properties.drawer}
      </ReorderCellSurface>
    );
  };

export default ShowcaseReorderableCell;
