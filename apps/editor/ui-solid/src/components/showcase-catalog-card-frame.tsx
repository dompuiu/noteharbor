/* oxlint-disable eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Catalog frame builds the card button contract in one module. */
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

interface CardFrameButtonProperties {
  readonly "aria-describedby": string | undefined;
  readonly "aria-label": string;
  readonly "aria-pressed": "true" | "false" | "mixed" | undefined;
  readonly "data-showcase-node-id": number;
  readonly onClick: CatalogCardFrameProperties["onClick"];
  readonly onKeyDown: CatalogCardFrameProperties["onKeyDown"];
  readonly ref: (element: LockedHTMLButtonElement | null) => void;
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
  buildCardFrameButtonPropertiesSolid =
    function buildCardFrameButtonPropertiesSolid(
      propertiesSolid: CatalogCardFrameProperties,
    ): CardFrameButtonProperties {
      return {
        "aria-describedby": propertiesSolid.describedBy,
        "aria-label": propertiesSolid.label,
        "aria-pressed": resolveAriaPressedAttributeSolid(
          propertiesSolid.state,
          propertiesSolid.pressed ?? false,
          propertiesSolid.toggleable ?? false,
        ),
        "data-showcase-node-id": propertiesSolid.node.id,
        onClick: propertiesSolid.onClick,
        onKeyDown: propertiesSolid.onKeyDown,
        ref: createCardFrameReferenceSolid(propertiesSolid.buttonRef),
      };
    },
  CatalogCardFrame = function CatalogCardFrame(
    properties: CatalogCardFrameProperties,
  ): JSX.Element {
    return (
      <button
        {...buildCardFrameButtonPropertiesSolid(properties)}
        class={buildCardFrameClassNameSolid(properties)}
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
