/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Catalog frame builds the card button contract in one module. */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";

interface CatalogCardFrameProperties {
  readonly buttonRef?: LockedReference<LockedHTMLButtonElement>;
  readonly children: ReadonlyContent;
  readonly describedBy?: string;
  readonly label: string;
  readonly onClick?: (
    event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onKeyDown?: (
    event: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly pressed?: boolean;
  readonly state: DomainTypes.OwnershipState;
  readonly toggleable?: boolean;
  readonly variant: string;
}

const { resolveAriaPressed } = showcaseCatalogCardHelpers,
  buildCardFrameClassNameSolid = function buildCardFrameClassNameSolid(
    propertiesSolid: CatalogCardFrameProperties,
  ): string {
    let resolvedClassNameSolid = "";
    if (propertiesSolid.pressed ?? false) {
      resolvedClassNameSolid = " showcase-card--back";
    }
    return `showcase-card showcase-card--catalog showcase-card--${propertiesSolid.variant} showcase-card--${propertiesSolid.state}${resolvedClassNameSolid}`;
  },
  createCardFrameReferenceSolid = function createCardFrameReferenceSolid(
    buttonReferenceSolid: CatalogCardFrameProperties["buttonRef"],
  ): (elementSolid: LockedHTMLButtonElement | null) => void {
    return function setCardFrameReferenceSolid(elementSolid): void {
      if (typeof buttonReferenceSolid === "function") {
        buttonReferenceSolid(elementSolid);
      } else if (buttonReferenceSolid !== undefined) {
        Reflect.set(buttonReferenceSolid, "current", elementSolid);
      }
    };
  },
  resolveAriaPressedAttributeSolid = function resolveAriaPressedAttributeSolid(
    stateSolid: DomainTypes.OwnershipState,
    isPressedSolid: boolean,
    isToggleableSolid: boolean,
  ): "true" | "false" | undefined {
    const pressedSolid = resolveAriaPressed(
      stateSolid,
      isPressedSolid,
      isToggleableSolid,
    );
    if (pressedSolid === undefined) {
      return undefined;
    }
    if (pressedSolid) {
      return "true";
    }
    return "false";
  },
  CatalogCardFrame = function CatalogCardFrame(
    properties: CatalogCardFrameProperties,
  ): JSX.Element {
    return (
      <button
        aria-describedby={properties.describedBy}
        aria-label={properties.label}
        aria-pressed={resolveAriaPressedAttributeSolid(
          properties.state,
          properties.pressed ?? false,
          properties.toggleable ?? false,
        )}
        class={buildCardFrameClassNameSolid(properties)}
        data-showcase-node-id={properties.node.id}
        onClick={(event): void => {
          properties.onClick?.(event);
        }}
        onKeyDown={(event): void => {
          properties.onKeyDown?.(event);
        }}
        ref={createCardFrameReferenceSolid(properties.buttonRef)}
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
