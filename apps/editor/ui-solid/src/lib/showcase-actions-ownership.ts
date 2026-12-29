/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-actions-ownership module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { createEffect } from "solid-js";
/* jscpd:ignore-start */
import showcaseScreenModule, { type CardFilter } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import type createShowcaseOwnershipActions from "./showcase-action-ownership";
import showcaseActionHelpersModule from "./showcase-action-helpers";

interface OwnershipFocusTarget {
  readonly nodeId: number | undefined;
  readonly role: "check" | "ownership";
}

interface OwnershipFocusOptions {
  readonly cardFilter: CardFilter;
  readonly loading: boolean;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tree: { readonly nodes: readonly DomainTypes.ShowcaseNode[] };
}

interface OwnershipToggleChange {
  readonly isOwned: boolean;
  readonly nodeId: number | undefined;
  readonly note: DomainTypes.Note | undefined;
}

type OwnershipToggleHandler = (
  /* jscpd:ignore-end */
  noteSolid: DomainTypes.Note | undefined,
  isOwnedSolid: boolean,
  nodeIdSolid?: number,
) => void;

type OwnershipToggleApplier = ReturnType<
  typeof createShowcaseOwnershipActions
>["applyOwnershipToggle"];

const { focusShowcaseControl: focusShowcaseControlSolid } =
    showcaseScreenModule,
  { resolveOwnershipFocusSelector: resolveOwnershipFocusSelectorSolid } =
    showcaseActionHelpersModule,
  applyOwnershipChangeSolid = function applyOwnershipChangeSolid(
    focusReferenceSolid: LockedReferenceObject<
      OwnershipFocusTarget | undefined
    >,
    applyOwnershipToggleSolid: OwnershipToggleApplier,
    changeSolid: OwnershipToggleChange,
  ): void {
    applyOwnershipToggleSolid({
      isOwned: changeSolid.isOwned,
      nodeId: changeSolid.nodeId,
      note: changeSolid.note,
      setFocus: (targetSolid: OwnershipFocusTarget | undefined): void => {
        Reflect.set(focusReferenceSolid, "current", targetSolid);
      },
    });
  },
  useOwnershipFocusEffectSolid = function useOwnershipFocusEffectSolid(
    optionsSolid: OwnershipFocusOptions,
    ownershipFocusReferenceSolid: LockedReferenceObject<
      OwnershipFocusTarget | undefined
    >,
  ): void {
    createEffect(
      () => {
        return {
          cardFilter: optionsSolid.cardFilter,
          loading: optionsSolid.loading,
          nodes: optionsSolid.tree.nodes,
        };
      },
      (currentSolid) => {
        const targetSolid = ownershipFocusReferenceSolid.current;
        if (targetSolid?.nodeId === undefined || currentSolid.loading) {
          return;
        }
        Reflect.set(ownershipFocusReferenceSolid, "current", undefined);
        focusShowcaseControlSolid(
          optionsSolid.sectionRef,
          resolveOwnershipFocusSelectorSolid(
            targetSolid,
            optionsSolid.sectionRef,
            currentSolid.cardFilter,
          ),
        );
      },
    );
  },
  useOwnershipFocusSolid = function useOwnershipFocusSolid(
    optionsSolid: OwnershipFocusOptions,
    applyOwnershipToggleSolid: OwnershipToggleApplier,
  ): OwnershipToggleHandler {
    const focusReferenceSolid: LockedReferenceObject<
      OwnershipFocusTarget | undefined
    > = { current: undefined };
    useOwnershipFocusEffectSolid(optionsSolid, focusReferenceSolid);
    return function handleOwnershipToggleSolid(
      noteSolid: DomainTypes.Note | undefined,
      isOwnedSolid: boolean,
      nodeIdSolid?: number,
    ): void {
      applyOwnershipChangeSolid(
        focusReferenceSolid,
        applyOwnershipToggleSolid,
        {
          isOwned: isOwnedSolid,
          nodeId: nodeIdSolid,
          note: noteSolid,
        },
      );
    };
  },
  showcaseActionsOwnershipModuleSolid = {
    useOwnershipFocus: useOwnershipFocusSolid,
  };

export default showcaseActionsOwnershipModuleSolid;
