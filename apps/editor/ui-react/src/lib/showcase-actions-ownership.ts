"use no memo";

import showcaseScreenModule, { type CardFilter } from "./showcase-screen";
import { useEffect, useRef } from "react";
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
  note: DomainTypes.Note | undefined,
  isOwned: boolean,
  nodeId?: number,
) => void;

type OwnershipToggleApplier = ReturnType<
  typeof createShowcaseOwnershipActions
>["applyOwnershipToggle"];

const { focusShowcaseControl } = showcaseScreenModule,
  { resolveOwnershipFocusSelector } = showcaseActionHelpersModule,
  applyOwnershipChange = function applyOwnershipChange(
    focusReference: LockedReferenceObject<OwnershipFocusTarget | undefined>,
    applyOwnershipToggle: OwnershipToggleApplier,
    change: OwnershipToggleChange,
  ): void {
    applyOwnershipToggle({
      isOwned: change.isOwned,
      nodeId: change.nodeId,
      note: change.note,
      setFocus: (target: OwnershipFocusTarget | undefined): void => {
        Reflect.set(focusReference, "current", target);
      },
    });
  },
  useOwnershipFocusEffect = function useOwnershipFocusEffect(
    options: OwnershipFocusOptions,
    ownershipFocusReference: LockedReferenceObject<
      OwnershipFocusTarget | undefined
    >,
  ): void {
    const { cardFilter, loading, sectionRef, tree } = options,
      { nodes } = tree;
    useEffect(() => {
      const target = ownershipFocusReference.current;
      if (target?.nodeId === undefined || loading) {
        return;
      }
      Reflect.set(ownershipFocusReference, "current", undefined);
      focusShowcaseControl(
        sectionRef,
        resolveOwnershipFocusSelector(target, sectionRef, cardFilter),
      );
    }, [cardFilter, loading, nodes, ownershipFocusReference, sectionRef]);
  },
  useOwnershipFocus = function useOwnershipFocus(
    options: OwnershipFocusOptions,
    applyOwnershipToggle: OwnershipToggleApplier,
  ): OwnershipToggleHandler {
    const focusReference = useRef<OwnershipFocusTarget | undefined>(undefined);
    useOwnershipFocusEffect(options, focusReference);
    return function handleOwnershipToggle(
      note: DomainTypes.Note | undefined,
      isOwned: boolean,
      nodeId?: number,
    ): void {
      applyOwnershipChange(focusReference, applyOwnershipToggle, {
        isOwned,
        nodeId,
        note,
      });
    };
  },
  showcaseActionsOwnershipModule = {
    useOwnershipFocus,
  };

export default showcaseActionsOwnershipModule;
