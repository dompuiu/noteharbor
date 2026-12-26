"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";

interface CatalogCardFrameProperties {
  readonly buttonRef?: LockedReference<LockedHTMLButtonElement>;
  readonly children: LockedReactNode;
  readonly describedBy?: string;
  readonly label: string;
  readonly onClick?: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly pressed?: boolean;
  readonly state: DomainTypes.OwnershipState;
  readonly toggleable?: boolean;
  readonly variant: string;
}

type CardFrameButtonProperties = Omit<
  ComponentProps<"button">,
  "children" | "className" | "type"
> & { readonly "data-showcase-node-id": number };

const { resolveAriaPressed } = showcaseCatalogCardHelpers,
  buildCardFrameClassName = function buildCardFrameClassName(
    properties: CatalogCardFrameProperties,
  ): string {
    let resolvedClassName = "";
    if (properties.pressed ?? false) {
      resolvedClassName = " showcase-card--back";
    }
    return `showcase-card showcase-card--catalog showcase-card--${properties.variant} showcase-card--${properties.state}${resolvedClassName}`;
  },
  createCardFrameReference = function createCardFrameReference(
    buttonReference: CatalogCardFrameProperties["buttonRef"],
  ): (element: LockedHTMLButtonElement | null) => void {
    return function setCardFrameReference(element): void {
      if (typeof buttonReference === "function") {
        buttonReference(element);
      } else if (buttonReference !== null && buttonReference !== undefined) {
        Reflect.set(buttonReference, "current", element);
      }
    };
  },
  buildCardFrameButtonProperties = function buildCardFrameButtonProperties(
    properties: CatalogCardFrameProperties,
  ): CardFrameButtonProperties {
    return {
      "aria-describedby": properties.describedBy,
      "aria-label": properties.label,
      "aria-pressed": resolveAriaPressed(
        properties.state,
        properties.pressed ?? false,
        properties.toggleable ?? false,
      ),
      "data-showcase-node-id": properties.node.id,
      onClick: properties.onClick,
      onKeyDown: properties.onKeyDown,
      ref: createCardFrameReference(properties.buttonRef),
    };
  },
  CatalogCardFrame = function CatalogCardFrame(
    properties: CatalogCardFrameProperties,
  ): JSX.Element {
    return (
      <button
        {...buildCardFrameButtonProperties(properties)}
        className={buildCardFrameClassName(properties)}
        type="button"
      >
        {properties.children}
      </button>
    );
  },
  showcaseCatalogCardFrameModule = {
    CatalogCardFrame,
  };

export default showcaseCatalogCardFrameModule;
