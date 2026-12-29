/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Reorderable cell helpers build its classes, grip, bar, and drag/drop handler wiring. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderableCellTypes from "./showcase-reorderable-cell-types";

type ReorderCellHandlers = ShowcaseReorderableCellTypes["reorderCellHandlers"];
type ReorderableCellRender =
  ShowcaseReorderableCellTypes["reorderableCellRender"];
type ShowcaseReorderHandle =
  ShowcaseReorderableCellTypes["showcaseReorderHandle"];
type ReorderDragHandlers = Pick<
  ReorderCellHandlers,
  "onDragEnd" | "onDragLeave" | "onDragOver"
>;
type ReorderDropHandlers = Pick<ReorderCellHandlers, "onDragStart" | "onDrop">;

interface ReorderCellClassNameOptions {
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly embedded: boolean;
  readonly enabled: boolean;
  readonly nodeId: number;
  readonly placement: "before" | "after" | "into" | undefined;
  readonly springing: boolean;
}

interface ReorderCellGripProperties {
  readonly container: boolean;
  readonly label: string | undefined;
}

interface ReorderCellHandlersOptions {
  readonly clear: (() => void) | undefined;
  readonly container: boolean;
  readonly enabled: boolean;
  readonly handleDragLeave:
    | ShowcaseReorderHandle["handleDragLeave"]
    | undefined;
  readonly handleDragOver: ShowcaseReorderHandle["handleDragOver"] | undefined;
  readonly handleDragStart:
    | ShowcaseReorderHandle["handleDragStart"]
    | undefined;
  readonly handleDrop: ShowcaseReorderHandle["handleDrop"] | undefined;
  readonly nodeId: number;
  readonly targetChildren: readonly DomainTypes.ShowcaseNode[];
}

interface ReorderCellContentOptions {
  readonly children:
    | ReadonlyContent
    /* jscpd:ignore-end */
    | ((render: ReorderableCellRender) => ReadonlyContent);
  readonly embedded: boolean;
  readonly grip: ReadonlyContent;
  readonly menu: ReadonlyContent | undefined;
  readonly title: string | undefined;
}

interface ReorderCellTitleProperties {
  readonly title: string | undefined;
}

const reorderClassFlagSolid = function reorderClassFlagSolid(
    isActiveSolid: boolean,
    nameSolid: string,
  ): string {
    if (isActiveSolid) {
      return ` ${nameSolid}`;
    }
    return "";
  },
  reorderCellInteractionClassSolid = function reorderCellInteractionClassSolid(
    optionsSolid: ReorderCellClassNameOptions,
  ): string {
    const {
      draggedId: draggedIdSolid,
      enabled: enabledSolid,
      nodeId: nodeIdSolid,
      placement: placementSolid,
    } = optionsSolid;
    return [
      reorderClassFlagSolid(enabledSolid, "showcase-reorder-cell--draggable"),
      reorderClassFlagSolid(
        enabledSolid && draggedIdSolid === nodeIdSolid,
        "showcase-reorder-cell--dragging",
      ),
      reorderClassFlagSolid(
        Boolean(placementSolid),
        `showcase-reorder-cell--drop-${placementSolid}`,
      ),
    ].join("");
  },
  reorderCellStateClassSolid = function reorderCellStateClassSolid(
    optionsSolid: ReorderCellClassNameOptions,
  ): string {
    const {
      drawerId: drawerIdSolid,
      embedded: embeddedSolid,
      enabled: enabledSolid,
      nodeId: nodeIdSolid,
      springing: springingSolid,
    } = optionsSolid;
    return [
      reorderClassFlagSolid(
        enabledSolid && drawerIdSolid === nodeIdSolid,
        "showcase-reorder-cell--nest-open",
      ),
      reorderClassFlagSolid(springingSolid, "showcase-reorder-cell--springing"),
      reorderClassFlagSolid(embeddedSolid, "showcase-reorder-cell--embedded"),
    ].join("");
  },
  reorderCellClassNameSolid = function reorderCellClassNameSolid(
    optionsSolid: ReorderCellClassNameOptions,
  ): string {
    return [
      "showcase-reorder-cell",
      reorderCellInteractionClassSolid(optionsSolid),
      reorderCellStateClassSolid(optionsSolid),
    ].join("");
  },
  gripTitleSolid = function gripTitleSolid(
    isContainerSolid: boolean,
    labelSolid: string | undefined,
  ): string {
    if (isContainerSolid) {
      return `Drag ${labelSolid} to reorder or nest`;
    }
    /* jscpd:ignore-start */
    return `Drag ${labelSolid} to reorder`;
  },
  ReorderCellGripDots = function ReorderCellGripDots(): JSX.Element {
    return (
      <g fill="currentColor">
        <circle cx="3.5" cy="2.5" r="1.1" />
        <circle cx="8.5" cy="2.5" r="1.1" />
        <circle cx="3.5" cy="6" r="1.1" />
        <circle cx="8.5" cy="6" r="1.1" />
        <circle cx="3.5" cy="9.5" r="1.1" />
        <circle cx="8.5" cy="9.5" r="1.1" />
      </g>
    );
  },
  ReorderCellGripSvg = function ReorderCellGripSvg(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        /* jscpd:ignore-end */
        class="showcase-reorder-grip"
        {...{ focusable: "false" }}
        height="12"
        viewBox="0 0 12 12"
        width="12"
      >
        <ReorderCellGripDots />
      </svg>
    );
  },
  ReorderCellGrip = function ReorderCellGrip(
    properties: ReorderCellGripProperties,
  ): JSX.Element {
    return (
      <span
        aria-hidden="true"
        class="showcase-reorder-handle"
        title={gripTitleSolid(properties.container, properties.label)}
      >
        <ReorderCellGripSvg />
      </span>
    );
  },
  reorderCellGripSolid = function reorderCellGripSolid(
    isEnabledSolid: boolean,
    isContainerSolid: boolean,
    labelSolid: string | undefined,
  ): ReadonlyContent {
    if (!isEnabledSolid) {
      return undefined;
    }
    return <ReorderCellGrip container={isContainerSolid} label={labelSolid} />;
  },
  emptyReorderCellHandlersSolid =
    function emptyReorderCellHandlersSolid(): ReorderCellHandlers {
      return {
        onDragEnd: undefined,
        onDragLeave: undefined,
        onDragOver: undefined,
        onDragStart: undefined,
        onDrop: undefined,
      };
    },
  reorderDragHandlersSolid = function reorderDragHandlersSolid(
    optionsSolid: ReorderCellHandlersOptions,
  ): ReorderDragHandlers {
    return {
      onDragEnd: optionsSolid.clear,
      onDragLeave: (eventSolid): void => {
        optionsSolid.handleDragLeave?.(eventSolid, optionsSolid.nodeId);
      },
      onDragOver: (eventSolid): void => {
        optionsSolid.handleDragOver?.(eventSolid, optionsSolid.nodeId, {
          container: optionsSolid.container,
        });
      },
    };
  },
  reorderDropHandlersSolid = function reorderDropHandlersSolid(
    optionsSolid: ReorderCellHandlersOptions,
  ): ReorderDropHandlers {
    return {
      onDragStart: (eventSolid): void => {
        optionsSolid.handleDragStart?.(eventSolid, optionsSolid.nodeId);
      },
      onDrop: (eventSolid): void => {
        optionsSolid.handleDrop?.(eventSolid, optionsSolid.nodeId, {
          children: optionsSolid.targetChildren,
        });
      },
    };
  },
  reorderCellHandlersSolid = function reorderCellHandlersSolid(
    optionsSolid: ReorderCellHandlersOptions,
  ): ReorderCellHandlers {
    if (!optionsSolid.enabled) {
      return emptyReorderCellHandlersSolid();
    }
    return {
      ...reorderDragHandlersSolid(optionsSolid),
      ...reorderDropHandlersSolid(optionsSolid),
    };
  },
  isEmbeddedContentRendererSolid = function isEmbeddedContentRendererSolid(
    childrenSolid: ReorderCellContentOptions["children"],
  ): childrenSolid is (renderSolid: ReorderableCellRender) => ReadonlyContent {
    return typeof childrenSolid === "function";
  },
  reorderCellEmbeddedContentSolid = function reorderCellEmbeddedContentSolid(
    optionsSolid: ReorderCellContentOptions,
  ): ReadonlyContent {
    if (isEmbeddedContentRendererSolid(optionsSolid.children)) {
      return optionsSolid.children({
        grip: optionsSolid.grip,
        menu: optionsSolid.menu,
      });
    }
    return optionsSolid.children;
  },
  ReorderCellTitle = function ReorderCellTitle(
    properties: ReorderCellTitleProperties,
  ): JSX.Element {
    const hasTitleSolid = (): boolean =>
      properties.title !== undefined && properties.title.length > 0;
    return (
      <Show when={hasTitleSolid()}>
        <span
          aria-hidden="true"
          class="showcase-reorder-title"
          title={properties.title}
        >
          {properties.title}
        </span>
      </Show>
    );
  },
  reorderCellContentSolid = function reorderCellContentSolid(
    optionsSolid: ReorderCellContentOptions,
  ): ReadonlyContent {
    if (optionsSolid.embedded) {
      return reorderCellEmbeddedContentSolid(optionsSolid);
    }
    return (
      <>
        <div class="showcase-reorder-bar">
          {optionsSolid.grip}
          <ReorderCellTitle title={optionsSolid.title} />
          {optionsSolid.menu}
        </div>
        {optionsSolid.children}
      </>
    );
  },
  showcaseReorderableCellHelpersModule = {
    reorderCellClassName: reorderCellClassNameSolid,
    reorderCellContent: reorderCellContentSolid,
    reorderCellGrip: reorderCellGripSolid,
    reorderCellHandlers: reorderCellHandlersSolid,
  };

export default showcaseReorderableCellHelpersModule;
