"use no memo";

import type { ComponentProps, JSX } from "react";
import sidebarModelModule, {
  type RowScope,
  type SidebarItem,
} from "../lib/sidebar-model";
import { Link } from "react-router-dom";
import type SidebarRowTypes from "./sidebar-row-types";
import chooseLazy from "../lib/choose-lazy";
import reorderIdsModule from "../lib/reorder-ids";
import sidebarIconModule from "./sidebar-icon";
import sidebarRowContentModule from "./sidebar-row-content";
import sidebarRowHelpersModule from "./sidebar-row-helpers";

type SidebarController = SidebarRowTypes["SidebarController"];
type LinkProperties = ComponentProps<typeof Link>;
interface SidebarDataAttributes {
  readonly "data-sidebar-index": number;
}
type SidebarLinkAttributes = Omit<LinkProperties, "children" | "className"> &
  SidebarDataAttributes;
type RowDivAttributes = Omit<ComponentProps<"div">, "children" | "className"> &
  SidebarDataAttributes;
type RowDragAttributes = Pick<
  ComponentProps<"div">,
  "onDragEnd" | "onDragLeave" | "onDragOver" | "onDragStart" | "onDrop"
>;

interface SidebarRowShapeProperties {
  readonly active: boolean;
  readonly controller: SidebarController;
  readonly elementClass: string;
  readonly item: SidebarItem;
  readonly stopIndex: number;
}

interface SidebarReorderableLinkProperties {
  readonly model: ReorderableRowModel;
  readonly properties: SidebarRowShapeProperties;
}

interface SidebarLinkProperties {
  readonly ariaCurrent: "page" | undefined;
  readonly ariaLabel: string;
  readonly children: LockedReactNode;
  readonly properties: SidebarRowShapeProperties;
}

interface RowDragOptions {
  readonly controller: SidebarController;
  readonly rowId: number | string;
  readonly scope: RowScope;
}

interface RowDropProperties extends RowDragOptions {
  readonly dropPlacement: ReturnType<typeof dropPlacementFor>;
}

interface ReorderableRowModel {
  readonly bounds: {
    readonly canMoveDown: boolean;
    readonly canMoveUp: boolean;
  };
  readonly dropPlacement: ReturnType<typeof dropPlacementFor>;
  readonly resolvedAriaCurrent: "page" | undefined;
  readonly rowClassName: string;
  readonly rowId: number | string;
  readonly scope: RowScope;
}

const { ItemIcon } = sidebarIconModule,
  { PlainLinkContent, ReorderableLinkContent, SidebarRowMoveButtons } =
    sidebarRowContentModule,
  { ariaCurrentFor, registerLink, rowClassNameFor } = sidebarRowHelpersModule,
  { dropPlacementFor, sameRow } = sidebarModelModule,
  { dropPlacementAt } = reorderIdsModule,
  createActionClickHandler = function createActionClickHandler(properties: {
    readonly controller: SidebarController;
    readonly item: SidebarItem;
  }): () => void {
    return (): void => {
      properties.controller.handleActionClick(properties.item);
    };
  },
  createLinkClickHandler = function createLinkClickHandler(properties: {
    readonly controller: SidebarController;
    readonly item: SidebarItem;
  }): () => void {
    return (): void => {
      properties.controller.handleLinkClick(properties.item.to ?? "");
    };
  },
  sidebarLinkAttributes = function sidebarLinkAttributes(
    properties: SidebarRowShapeProperties,
    ariaCurrent: "page" | undefined,
    ariaLabel: string,
  ): SidebarLinkAttributes {
    return {
      "aria-current": ariaCurrent,
      "aria-label": ariaLabel,
      "data-sidebar-index": properties.stopIndex,
      draggable: false,
      onClick: createLinkClickHandler(properties),
      ref: registerLink(properties.controller, properties.stopIndex),
      title: properties.item.label,
      to: properties.item.to ?? "",
    };
  },
  SidebarLink = function SidebarLink({
    ariaCurrent,
    ariaLabel,
    children,
    properties,
  }: SidebarLinkProperties): JSX.Element {
    const attributes = sidebarLinkAttributes(
      properties,
      ariaCurrent,
      ariaLabel,
    );
    return (
      <Link {...attributes} className={properties.elementClass}>
        {children}
      </Link>
    );
  },
  SidebarActionRow = function SidebarActionRow(
    properties: SidebarRowShapeProperties,
  ): JSX.Element {
    const { item } = properties;
    return (
      <button
        aria-label={item.label}
        className={properties.elementClass}
        data-sidebar-index={properties.stopIndex}
        onClick={createActionClickHandler(properties)}
        ref={registerLink(properties.controller, properties.stopIndex)}
        title={item.label}
        type="button"
      >
        <ItemIcon icon={item.icon} />
        <span className="sidebar-link-label">{item.label}</span>
      </button>
    );
  },
  rowScope = function rowScope(item: SidebarItem): RowScope {
    return chooseLazy(
      item.showcaseId !== undefined,
      () => "showcase",
      () => "collection",
    );
  },
  rowIdentifier = function rowIdentifier(item: SidebarItem): number | string {
    return item.showcaseId ?? item.collectionId ?? "";
  },
  createRowDragLeaveHandler = function createRowDragLeaveHandler(
    options: RowDragOptions,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }
      options.controller.leaveDropTarget(options.scope, options.rowId);
    };
  },
  createRowDragOverHandler = function createRowDragOverHandler(
    options: RowDragOptions,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      options.controller.updateDropTarget(options.scope, options.rowId, event);
    };
  },
  createRowDragStartHandler = function createRowDragStartHandler(
    options: RowDragOptions,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      options.controller.startDrag(options.scope, options.rowId, event);
    };
  },
  createRowDropHandler = function createRowDropHandler(
    properties: RowDropProperties,
  ): (event: LockedReactDragEvent<LockedHTMLDivElement>) => void {
    const { controller, dropPlacement, rowId, scope } = properties;
    return (event): void => {
      event.preventDefault();
      void controller.dropRow(
        scope,
        rowId,
        dropPlacement ?? dropPlacementAt(event, event.currentTarget),
      );
    };
  },
  rowDropPlacement = function rowDropPlacement(
    properties: SidebarRowShapeProperties,
    scope: RowScope,
    rowId: number | string,
  ): ReturnType<typeof dropPlacementFor> {
    return dropPlacementFor(properties.controller.dropTarget, scope, rowId);
  },
  reorderableRowModel = function reorderableRowModel(
    properties: SidebarRowShapeProperties,
  ): ReorderableRowModel {
    const scope = rowScope(properties.item),
      rowId = rowIdentifier(properties.item),
      dropPlacement = rowDropPlacement(properties, scope, rowId),
      isDragging = sameRow(properties.controller.draggedRow, scope, rowId),
      bounds = properties.controller.moveBounds(properties.item);
    return {
      bounds,
      dropPlacement,
      resolvedAriaCurrent: ariaCurrentFor(properties.active),
      rowClassName: rowClassNameFor(dropPlacement, isDragging),
      rowId,
      scope,
    };
  },
  createRowDragHandlers = function createRowDragHandlers(
    properties: SidebarRowShapeProperties,
    model: ReorderableRowModel,
  ): RowDragAttributes {
    const { controller } = properties,
      dragOptions = { controller, rowId: model.rowId, scope: model.scope };
    return {
      onDragEnd: controller.clearDrag,
      onDragLeave: createRowDragLeaveHandler(dragOptions),
      onDragOver: createRowDragOverHandler(dragOptions),
      onDragStart: createRowDragStartHandler(dragOptions),
      onDrop: createRowDropHandler({
        ...dragOptions,
        dropPlacement: model.dropPlacement,
      }),
    };
  },
  rowDivAttributes = function rowDivAttributes(
    properties: SidebarRowShapeProperties,
    model: ReorderableRowModel,
  ): RowDivAttributes {
    return {
      "data-sidebar-index": properties.stopIndex,
      draggable: true,
      ...createRowDragHandlers(properties, model),
      title: "Drag to reorder",
    };
  },
  SidebarReorderableLink = function SidebarReorderableLink({
    model,
    properties,
  }: SidebarReorderableLinkProperties): JSX.Element {
    return (
      <SidebarLink
        ariaCurrent={model.resolvedAriaCurrent}
        ariaLabel={properties.item.label}
        properties={properties}
      >
        <ReorderableLinkContent item={properties.item} />
      </SidebarLink>
    );
  },
  SidebarReorderableRow = function SidebarReorderableRow(
    properties: SidebarRowShapeProperties,
  ): JSX.Element {
    const model = reorderableRowModel(properties);
    return (
      <div
        className={model.rowClassName}
        {...rowDivAttributes(properties, model)}
      >
        <SidebarReorderableLink model={model} properties={properties} />
        <SidebarRowMoveButtons
          bounds={model.bounds}
          controller={properties.controller}
          item={properties.item}
        />
      </div>
    );
  },
  SidebarPlainLinkRow = function SidebarPlainLinkRow(
    properties: SidebarRowShapeProperties,
  ): JSX.Element {
    return (
      <SidebarLink
        ariaCurrent={ariaCurrentFor(properties.active)}
        ariaLabel={properties.item.ariaLabel ?? properties.item.label}
        properties={properties}
      >
        <PlainLinkContent item={properties.item} />
      </SidebarLink>
    );
  },
  sidebarRowViewsModule = {
    SidebarActionRow,
    SidebarPlainLinkRow,
    SidebarReorderableRow,
  };

export default sidebarRowViewsModule;
