/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, eslint/one-var, eslint/prefer-destructuring -- Sidebar rows mirror the React DOM structure, drag states, and row actions. */
import { For, Match, Show, Switch } from "solid-js";
import sidebarModelModule, {
  type SidebarGroup as SidebarGroupModel,
  type SidebarItem,
} from "./sidebar-model";
import type { JSX } from "@solidjs/web";
import type { SidebarController } from "./sidebar-controller";
import sidebarIconModule from "./sidebar-icon";
import sidebarMarkupModule from "./sidebar-markup";
import sidebarReorderModule from "../lib/sidebar-reorder";

interface SidebarRowProperties {
  readonly controller: SidebarController;
  readonly item: SidebarItem;
  readonly stopIndex: number;
}

interface SidebarLinkProperties extends SidebarRowProperties {
  readonly isReorderable: boolean;
}

interface SidebarLinkContentProperties {
  readonly isReorderable: boolean;
  readonly item: SidebarItem;
}

interface MoveButtonsProperties {
  readonly controller: SidebarController;
  readonly item: SidebarItem;
}

const { dropPlacementAt } = sidebarReorderModule,
  { ItemIcon } = sidebarIconModule,
  {
    ariaCurrentFor,
    iconClassFor,
    linkClassFor,
    moveGlyphFor,
    moveLabelFor,
    rowClassNameFor,
  } = sidebarMarkupModule,
  {
    dropPlacementFor,
    isItemActive,
    isReorderableItem,
    railIdentity,
    rowTarget,
    isSameRow,
  } = sidebarModelModule,
  RailMark = function RailMark(
    properties: Readonly<{
      readonly item: SidebarItem;
    }>,
  ): JSX.Element {
    return (
      <Show
        when={
          properties.item.collectionId !== undefined ||
          properties.item.showcaseId !== undefined
        }
      >
        <span aria-hidden="true" class="sidebar-link-mark">
          {railIdentity(properties.item)}
        </span>
      </Show>
    );
  },
  SidebarLinkContent = function SidebarLinkContent(
    properties: Readonly<SidebarLinkContentProperties>,
  ): JSX.Element {
    return (
      <>
        <ItemIcon
          elementClass={iconClassFor(properties.isReorderable)}
          icon={properties.item.icon}
        />
        <Show when={properties.isReorderable}>
          <ItemIcon elementClass="sidebar-ic sidebar-ic--grip" icon="reorder" />
        </Show>
        <span class="sidebar-link-label">{properties.item.label}</span>
        <Show when={properties.item.pending === true}>
          <span aria-hidden="true" class="sidebar-link-pending">
            Unsaved
          </span>
        </Show>
        <RailMark item={properties.item} />
      </>
    );
  },
  SidebarLink = function SidebarLink(
    properties: Readonly<SidebarLinkProperties>,
  ): JSX.Element {
    const isActive = (): boolean =>
      isItemActive(properties.item, properties.controller.pathname());
    return (
      <a
        aria-current={ariaCurrentFor(isActive())}
        aria-label={properties.item.ariaLabel ?? properties.item.label}
        class={linkClassFor(
          properties.item,
          isActive(),
          properties.controller.cursorIndex() === properties.stopIndex,
        )}
        data-sidebar-index={properties.stopIndex}
        draggable="false"
        href={properties.item.to ?? ""}
        onClick={() => {
          properties.controller.handleLinkClick(properties.item.to ?? "");
        }}
        ref={(element: LockedHTMLElement | null): void => {
          properties.controller.registerStop(properties.item.key, element);
        }}
        title={properties.item.label}
      >
        <SidebarLinkContent
          isReorderable={properties.isReorderable}
          item={properties.item}
        />
      </a>
    );
  },
  MoveButton = function MoveButton(
    properties: Readonly<{
      readonly direction: number;
      readonly disabled: boolean;
      readonly item: SidebarItem;
      readonly moveRow: (item: SidebarItem, direction: number) => Promise<void>;
    }>,
  ): JSX.Element {
    const label = (): string =>
        moveLabelFor(properties.item, properties.direction),
      glyph = (): string => moveGlyphFor(properties.direction);
    return (
      <button
        aria-label={label()}
        class="sidebar-move-button"
        disabled={properties.disabled}
        onClick={() => {
          void properties.moveRow(properties.item, properties.direction);
        }}
        title={label()}
        type="button"
      >
        {glyph()}
      </button>
    );
  },
  MoveButtons = function MoveButtons(
    properties: Readonly<MoveButtonsProperties>,
  ): JSX.Element {
    const bounds = (): {
      readonly canMoveDown: boolean;
      readonly canMoveUp: boolean;
    } => properties.controller.moveBounds(properties.item);
    return (
      <span class="sidebar-row-moves">
        <MoveButton
          direction={-1}
          disabled={!bounds().canMoveUp}
          item={properties.item}
          moveRow={properties.controller.moveRow}
        />
        <MoveButton
          direction={1}
          disabled={!bounds().canMoveDown}
          item={properties.item}
          moveRow={properties.controller.moveRow}
        />
      </span>
    );
  },
  ReorderableRow = function ReorderableRow(
    properties: Readonly<SidebarRowProperties>,
  ): JSX.Element {
    const target = (): ReturnType<typeof rowTarget> =>
        rowTarget(properties.item),
      rowClass = (): string => {
        const targetValue = target();
        return rowClassNameFor(
          dropPlacementFor(
            properties.controller.dropTarget(),
            targetValue.scope,
            targetValue.id,
          ),
          isSameRow(
            properties.controller.draggedRow(),
            targetValue.scope,
            targetValue.id,
          ),
        );
      },
      handleDragLeave = (
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void => {
        const currentTarget = event.currentTarget;
        if (
          currentTarget instanceof HTMLElement &&
          event.relatedTarget instanceof Node &&
          currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }
        const targetValue = target();
        properties.controller.leaveDropTarget(
          targetValue.scope,
          targetValue.id,
        );
      },
      handleDragOver = (
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void => {
        const targetValue = target();
        properties.controller.updateDropTarget(
          targetValue.scope,
          targetValue.id,
          event,
        );
      },
      handleDragStart = (
        event: LockedDOMDragEvent<LockedHTMLDivElement>,
      ): void => {
        const targetValue = target();
        properties.controller.startDrag(
          targetValue.scope,
          targetValue.id,
          event,
        );
      },
      handleDrop = (event: LockedDOMDragEvent<LockedHTMLDivElement>): void => {
        event.preventDefault();
        const targetValue = target(),
          currentTarget = event.currentTarget,
          placement =
            dropPlacementFor(
              properties.controller.dropTarget(),
              targetValue.scope,
              targetValue.id,
            ) ??
            (currentTarget instanceof HTMLElement
              ? dropPlacementAt(event, currentTarget)
              : "before");
        void properties.controller.dropRow(
          targetValue.scope,
          targetValue.id,
          placement,
        );
      };
    return (
      <div
        class={rowClass()}
        data-sidebar-index={properties.stopIndex}
        draggable="true"
        onDragEnd={(): void => {
          properties.controller.clearDrag();
        }}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDragStart={handleDragStart}
        onDrop={handleDrop}
        title="Drag to reorder"
      >
        <SidebarLink
          controller={properties.controller}
          isReorderable
          item={properties.item}
          stopIndex={properties.stopIndex}
        />
        <MoveButtons
          controller={properties.controller}
          item={properties.item}
        />
      </div>
    );
  },
  ActionRow = function ActionRow(
    properties: Readonly<SidebarRowProperties>,
  ): JSX.Element {
    return (
      <button
        aria-label={properties.item.label}
        class={linkClassFor(
          properties.item,
          false,
          properties.controller.cursorIndex() === properties.stopIndex,
        )}
        data-sidebar-index={properties.stopIndex}
        onClick={() => {
          properties.controller.handleAction(properties.item);
        }}
        ref={(element: LockedHTMLElement | null): void => {
          properties.controller.registerStop(properties.item.key, element);
        }}
        title={properties.item.label}
        type="button"
      >
        <ItemIcon icon={properties.item.icon} />
        <span class="sidebar-link-label">{properties.item.label}</span>
      </button>
    );
  },
  SidebarRow = function SidebarRow(
    properties: Readonly<SidebarRowProperties>,
  ): JSX.Element {
    return (
      <Switch>
        <Match when={properties.item.type === "action"}>
          <ActionRow
            controller={properties.controller}
            item={properties.item}
            stopIndex={properties.stopIndex}
          />
        </Match>
        <Match when={isReorderableItem(properties.item)}>
          <ReorderableRow
            controller={properties.controller}
            item={properties.item}
            stopIndex={properties.stopIndex}
          />
        </Match>
        <Match when={true}>
          <SidebarLink
            controller={properties.controller}
            isReorderable={false}
            item={properties.item}
            stopIndex={properties.stopIndex}
          />
        </Match>
      </Switch>
    );
  },
  GroupLabel = function GroupLabel(
    properties: Readonly<{
      readonly group: SidebarGroupModel;
    }>,
  ): JSX.Element {
    return (
      <p
        class="sidebar-group-label"
        id={`sidebar-group-${properties.group.id}`}
      >
        <ItemIcon
          elementClass="sidebar-group-ic"
          icon={properties.group.icon}
        />
        <span class="sidebar-group-name">{properties.group.label}</span>
      </p>
    );
  },
  SidebarGroup = function SidebarGroup(
    properties: Readonly<{
      readonly controller: SidebarController;
      readonly group: SidebarGroupModel;
    }>,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={`sidebar-group-${properties.group.id}`}
        class="sidebar-group"
        role="group"
      >
        <GroupLabel group={properties.group} />
        <div class="sidebar-group-links">
          <For each={properties.group.items} keyed={(item) => item.key}>
            {(item) => {
              const row = (
                <SidebarRow
                  controller={properties.controller}
                  item={item()}
                  stopIndex={properties.controller.stopIndex(item().key)}
                />
              );
              return row;
            }}
          </For>
        </div>
      </div>
    );
  },
  sidebarRowsModule = {
    SidebarGroup,
  };

export default sidebarRowsModule;
