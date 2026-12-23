import type DomainTypes from "../types/domain";
import type ShowcaseSpringDrawerTypes from "./showcase-spring-drawer-types";

type DrawerPlacement = ShowcaseSpringDrawerTypes["drawerPlacement"];
type DrawerTarget = ShowcaseSpringDrawerTypes["drawerTarget"];

const isDrawerDragEvent = function isDrawerDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "preventDefault" in value &&
      "stopPropagation" in value &&
      "dataTransfer" in value
    );
  },
  isDrawerEmptyTarget = function isDrawerEmptyTarget(
    isEmpty: boolean,
    drawerTarget: DrawerTarget | undefined,
    parentId: number,
  ): boolean {
    if (!isEmpty || !drawerTarget) {
      return false;
    }
    return (
      drawerTarget.parentId === parentId && drawerTarget.placement === "into"
    );
  },
  isSurfaceTarget = function isSurfaceTarget(
    isEmpty: boolean,
    drawerTarget: DrawerTarget | undefined,
    parentId: number,
  ): boolean {
    return (
      !isEmpty &&
      drawerTarget?.childId === undefined &&
      drawerTarget?.parentId === parentId &&
      drawerTarget.placement === "into"
    );
  },
  surfaceClassName = function surfaceClassName(isTarget: boolean): string {
    if (isTarget) {
      return " showcase-spring-drawer--target";
    }
    return "";
  },
  emptyClassName = function emptyClassName(isTarget: boolean): string {
    if (isTarget) {
      return " showcase-spring-empty--target";
    }
    return "";
  },
  rowPlacement = function rowPlacement(
    drawerTarget: DrawerTarget | undefined,
    node: DomainTypes.ShowcaseNode,
    parentId: number,
  ): DrawerPlacement | undefined {
    if (
      drawerTarget?.childId === node.id &&
      drawerTarget.parentId === parentId
    ) {
      return drawerTarget.placement;
    }
    return undefined;
  },
  rowDropClassName = function rowDropClassName(
    placement: DrawerPlacement | undefined,
  ): string {
    if (placement) {
      return ` showcase-spring-row--drop-${placement}`;
    }
    return "";
  },
  rowSourceClassName = function rowSourceClassName(
    draggedId: number | undefined,
    nodeId: number,
  ): string {
    if (nodeId === draggedId) {
      return " showcase-spring-row--source";
    }
    return "";
  },
  groupingIntoClassName = function groupingIntoClassName(
    drawerTarget: DrawerTarget | undefined,
    nodeId: number,
  ): string {
    if (
      drawerTarget?.parentId === nodeId &&
      drawerTarget.placement === "into"
    ) {
      return " showcase-spring-into--target";
    }
    return "";
  },
  showcaseSpringDrawerHelpersModule = {
    emptyClassName,
    groupingIntoClassName,
    isDrawerDragEvent,
    isDrawerEmptyTarget,
    isSurfaceTarget,
    rowDropClassName,
    rowPlacement,
    rowSourceClassName,
    surfaceClassName,
  };

export default showcaseSpringDrawerHelpersModule;
