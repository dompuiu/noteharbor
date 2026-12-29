import type DomainTypes from "../types/domain";
import type ShowcaseSpringDrawerTypes from "./showcase-spring-drawer-types";

type DrawerPlacement = ShowcaseSpringDrawerTypes["drawerPlacement"];
type DrawerTarget = ShowcaseSpringDrawerTypes["drawerTarget"];

const isDrawerDragEventSolid = function isDrawerDragEventSolid(
    valueSolid: unknown,
  ): valueSolid is LockedDOMDragEvent {
    return (
      valueSolid !== null &&
      valueSolid !== undefined &&
      typeof valueSolid === "object" &&
      "preventDefault" in valueSolid &&
      "stopPropagation" in valueSolid &&
      "dataTransfer" in valueSolid
    );
  },
  isDrawerEmptyTargetSolid = function isDrawerEmptyTargetSolid(
    isEmptySolid: boolean,
    drawerTargetSolid: DrawerTarget | undefined,
    parentIdSolid: number,
  ): boolean {
    if (!isEmptySolid || !drawerTargetSolid) {
      return false;
    }
    return (
      drawerTargetSolid.parentId === parentIdSolid &&
      drawerTargetSolid.placement === "into"
    );
  },
  isSurfaceTargetSolid = function isSurfaceTargetSolid(
    isEmptySolid: boolean,
    drawerTargetSolid: DrawerTarget | undefined,
    parentIdSolid: number,
  ): boolean {
    return (
      !isEmptySolid &&
      drawerTargetSolid?.childId === undefined &&
      drawerTargetSolid?.parentId === parentIdSolid &&
      drawerTargetSolid.placement === "into"
    );
  },
  surfaceClassNameSolid = function surfaceClassNameSolid(
    isTargetSolid: boolean,
  ): string {
    if (isTargetSolid) {
      return " showcase-spring-drawer--target";
    }
    return "";
  },
  emptyClassNameSolid = function emptyClassNameSolid(
    isTargetSolid: boolean,
  ): string {
    if (isTargetSolid) {
      return " showcase-spring-empty--target";
    }
    return "";
  },
  rowPlacementSolid = function rowPlacementSolid(
    drawerTargetSolid: DrawerTarget | undefined,
    nodeSolid: DomainTypes.ShowcaseNode,
    parentIdSolid: number,
  ): DrawerPlacement | undefined {
    if (
      drawerTargetSolid?.childId === nodeSolid.id &&
      drawerTargetSolid.parentId === parentIdSolid
    ) {
      return drawerTargetSolid.placement;
    }
    return undefined;
  },
  rowDropClassNameSolid = function rowDropClassNameSolid(
    placementSolid: DrawerPlacement | undefined,
  ): string {
    if (placementSolid) {
      return ` showcase-spring-row--drop-${placementSolid}`;
    }
    return "";
  },
  rowSourceClassNameSolid = function rowSourceClassNameSolid(
    draggedIdSolid: number | undefined,
    nodeIdSolid: number,
  ): string {
    if (nodeIdSolid === draggedIdSolid) {
      return " showcase-spring-row--source";
    }
    return "";
  },
  groupingIntoClassNameSolid = function groupingIntoClassNameSolid(
    drawerTargetSolid: DrawerTarget | undefined,
    nodeIdSolid: number,
  ): string {
    if (
      drawerTargetSolid?.parentId === nodeIdSolid &&
      drawerTargetSolid.placement === "into"
    ) {
      return " showcase-spring-into--target";
    }
    return "";
  },
  showcaseSpringDrawerHelpersModuleSolid = {
    emptyClassName: emptyClassNameSolid,
    groupingIntoClassName: groupingIntoClassNameSolid,
    isDrawerDragEvent: isDrawerDragEventSolid,
    isDrawerEmptyTarget: isDrawerEmptyTargetSolid,
    isSurfaceTarget: isSurfaceTargetSolid,
    rowDropClassName: rowDropClassNameSolid,
    rowPlacement: rowPlacementSolid,
    rowSourceClassName: rowSourceClassNameSolid,
    surfaceClassName: surfaceClassNameSolid,
  };

export default showcaseSpringDrawerHelpersModuleSolid;
