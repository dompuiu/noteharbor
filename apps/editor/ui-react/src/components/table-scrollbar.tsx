import { type JSX, useEffect } from "react";
import tableScrollbarStateModule from "./table-scrollbar-state";

type ScrollbarState = ReturnType<
  typeof tableScrollbarStateModule.useScrollbarState
>;
type ScrollbarHandlers = ReturnType<
  typeof tableScrollbarStateModule.createScrollbarHandlers
>;

const { createScrollbarHandlers, useScrollbarState } =
    tableScrollbarStateModule,
  thumbAccessibilityProperties = function thumbAccessibilityProperties(): {
    readonly "aria-label": string;
    readonly "aria-orientation": "vertical";
    readonly "aria-valuemax": number;
    readonly "aria-valuemin": number;
  } {
    return {
      "aria-label": "Scroll notes table vertically",
      "aria-orientation": "vertical",
      "aria-valuemax": 100,
      "aria-valuemin": 0,
    };
  },
  thumbHandlerProperties = function thumbHandlerProperties(
    handlers: ScrollbarHandlers,
  ): {
    readonly onKeyDown: ScrollbarHandlers["onKeyDown"];
    readonly onPointerCancel: ScrollbarHandlers["onPointerCancel"];
    readonly onPointerDown: ScrollbarHandlers["onPointerDown"];
    readonly onPointerMove: ScrollbarHandlers["onPointerMove"];
    readonly onPointerUp: ScrollbarHandlers["onPointerUp"];
  } {
    return {
      onKeyDown: handlers.onKeyDown,
      onPointerCancel: handlers.onPointerCancel,
      onPointerDown: handlers.onPointerDown,
      onPointerMove: handlers.onPointerMove,
      onPointerUp: handlers.onPointerUp,
    };
  },
  ScrollbarThumb = function ScrollbarThumb(
    properties: ScrollbarThumbProperties,
  ): JSX.Element {
    const style = {
      height: properties.state.scroll.thumbHeight,
      transform: `translateY(${properties.state.scroll.thumbTop}px)`,
    };
    return (
      <button
        {...thumbAccessibilityProperties()}
        {...thumbHandlerProperties(properties.handlers)}
        aria-controls={properties.options.ariaControls}
        aria-valuenow={properties.state.scroll.valueNow}
        className="table-vthumb"
        role="scrollbar"
        style={style}
        type="button"
      />
    );
  },
  ScrollbarTrack = function ScrollbarTrack(
    properties: ScrollbarTrackProperties,
  ): JSX.Element {
    const handlers = createScrollbarHandlers(properties),
      thumbProperties = { ...properties, handlers };
    return (
      <div
        className="table-vtrack"
        onPointerDown={handlers.onTrackPointerDown}
        style={{
          bottom: properties.state.scroll.bottom,
          top: properties.state.scroll.top,
        }}
      >
        <ScrollbarThumb {...thumbProperties} />
      </div>
    );
  },
  TableScrollbar = function TableScrollbar(
    properties: TableScrollbarProperties,
  ): JSX.Element | undefined {
    const state = useScrollbarState(properties),
      { onVisibleChange } = properties,
      { visible } = state.scroll;
    useEffect(() => {
      onVisibleChange(visible);
    }, [onVisibleChange, visible]);
    if (!visible) {
      return undefined;
    }
    return <ScrollbarTrack options={properties} state={state} />;
  };

// The vertical scrollbar is custom-drawn so its track spans only the rows
// Area below the sticky header (a native scrollbar would always run the full
// Height of the scroll container, header included). It owns its metrics and
// Thumb drag, so a scroll tick updates this component alone; the table only
// Hears about a visibility change, which changes the gutter width.
interface TableScrollbarProperties {
  readonly ariaControls: string;
  readonly loading: boolean;
  readonly onFirstRow?: () => void;
  readonly onLastRow?: () => void;
  readonly onPage?: (direction: number) => void;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly rowCount: number;
  readonly rowHeight: number;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface ScrollbarTrackProperties {
  readonly options: TableScrollbarProperties;
  readonly state: ScrollbarState;
}

interface ScrollbarThumbProperties extends ScrollbarTrackProperties {
  readonly handlers: ScrollbarHandlers;
}

export default TableScrollbar;
