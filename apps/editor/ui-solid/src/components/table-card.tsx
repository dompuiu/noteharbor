/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Card shell lays out shortcuts, focus anchor, rail slots and content and writes mutable element references. */
import { Show, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";

interface TableCardProperties {
  readonly cardClassName?: string;
  readonly children?: ReadonlyContent;
  readonly chipsOwnLine?: boolean;
  readonly focusAnchorRef?: {
    current: LockedHTMLElement | null | undefined;
  };
  readonly onDragOver?: (
    event: LockedDOMDragEvent<LockedHTMLDivElement>,
  ) => void;
  readonly railActions?: JSX.Element;
  readonly railActionsRef?: {
    current: LockedHTMLDivElement | null | undefined;
  };
  readonly railControls?: JSX.Element;
  readonly shellRef?: { current: LockedHTMLDivElement | null | undefined };
  readonly shortcuts?: JSX.Element;
}

const tableShellClass = function tableShellClass(
    cardClassName: string | undefined,
  ): string[] {
    if (cardClassName !== undefined && cardClassName.length > 0) {
      return ["table-shell", cardClassName];
    }
    return ["table-shell"];
  },
  TableCard = function TableCard(
    properties: Readonly<TableCardProperties>,
  ): JSX.Element {
    const { children, railActions, railControls, shortcuts } = {
        children: untrack(() => properties.children),
        railActions: untrack(() => properties.railActions),
        railControls: untrack(() => properties.railControls),
        shortcuts: untrack(() => properties.shortcuts),
      },
      hasRail = function hasRail(): boolean {
        return railControls !== undefined || railActions !== undefined;
      };
    return (
      <>
        {shortcuts}
        <div
          class={tableShellClass(properties.cardClassName)}
          onDragOver={(
            event: LockedDOMDragEvent<LockedHTMLDivElement>,
          ): void => {
            properties.onDragOver?.(event);
          }}
          ref={(element: LockedHTMLDivElement | null): void => {
            if (properties.shellRef !== undefined) {
              properties.shellRef.current = element;
            }
          }}
        >
          <span
            aria-hidden="true"
            class="table-focus-anchor"
            ref={(element: LockedHTMLElement | null): void => {
              if (properties.focusAnchorRef !== undefined) {
                properties.focusAnchorRef.current = element;
              }
            }}
            tabindex={-1}
          />
          <Show when={hasRail()}>
            <div
              class={[
                "table-rail",
                {
                  "table-rail--chips-own-line":
                    properties.chipsOwnLine ?? false,
                },
              ]}
            >
              {railControls}
              <Show when={railActions !== undefined}>
                <div
                  class="table-rail-actions"
                  ref={(element: LockedHTMLDivElement | null): void => {
                    if (properties.railActionsRef !== undefined) {
                      properties.railActionsRef.current = element;
                    }
                  }}
                >
                  {railActions}
                </div>
              </Show>
            </div>
          </Show>
          {children}
        </div>
      </>
    );
  };

export default TableCard;
