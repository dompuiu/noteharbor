"use no memo";

import type CollectionPositionFieldsTypes from "./collection-position-fields.types";
import type DomainTypes from "../types/domain";
import noteFormModule from "../lib/note-form";
import { useId } from "react";

type CollectionCheckboxProperties =
  CollectionPositionFieldsTypes["CollectionCheckboxProperties"];
type CollectionPositionFieldsProperties =
  CollectionPositionFieldsTypes["CollectionPositionFieldsProperties"];
type CollectionPositionModel =
  CollectionPositionFieldsTypes["CollectionPositionModel"];
type CollectionPositionTargets =
  CollectionPositionFieldsTypes["CollectionPositionTargets"];
type PositionFieldsContentOptions =
  CollectionPositionFieldsTypes["PositionFieldsContentOptions"];
type SelectFieldOption = CollectionPositionFieldsTypes["SelectFieldOption"];

const { needsPositionReference } = noteFormModule,
  positionOptionsFor = function positionOptionsFor(
    isShowKeepPosition: boolean,
  ): readonly SelectFieldOption[] {
    const keepOptions: SelectFieldOption[] = [];
    if (isShowKeepPosition) {
      keepOptions.push({ label: "Keep current position", value: "keep" });
    }
    return [
      ...keepOptions,
      { label: "Start of collection", value: "start" },
      { label: "End of collection", value: "end" },
      { label: "Before a note...", value: "before" },
      { label: "After a note...", value: "after" },
    ];
  },
  isCollectionSelected = function isCollectionSelected(
    selectedCollectionId: number | undefined,
  ): boolean {
    return (
      selectedCollectionId !== undefined && String(selectedCollectionId) !== ""
    );
  },
  findTargetCollection = function findTargetCollection(
    collections: readonly DomainTypes.Collection[],
    selectedCollectionId: number | undefined,
  ): DomainTypes.Collection | undefined {
    return (
      collections.find(
        (collection) => collection.id === selectedCollectionId,
      ) ?? undefined
    );
  },
  buildCollectionOptions = function buildCollectionOptions(
    collections: readonly DomainTypes.Collection[],
  ): SelectFieldOption[] {
    const options: SelectFieldOption[] = Array.from(
      collections,
      (collection) => ({ label: collection.name, value: collection.id }),
    );
    return options;
  },
  createCollectionSelectHandler = function createCollectionSelectHandler(
    onCollectionChange: (collectionId: number) => void,
  ): (value: string | number) => void {
    return function handleCollectionSelect(value: string | number): void {
      if (typeof value === "number") {
        onCollectionChange(value);
      }
    };
  },
  createCheckboxHandler = function createCheckboxHandler(
    onShowCollectionAfterChange: (isChecked: boolean) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleCheckboxChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      onShowCollectionAfterChange(event.target.checked);
    };
  },
  buildPositionFieldsContentOptions =
    function buildPositionFieldsContentOptions(
      properties: CollectionPositionFieldsProperties,
      isPositionNeedsReference: boolean,
      positionOptionsValue: readonly SelectFieldOption[],
    ): PositionFieldsContentOptions {
      return {
        emptyPositionMessage: properties.emptyPositionMessage,
        hasCollection: isCollectionSelected(properties.selectedCollectionId),
        onPositionModeChange: properties.onPositionModeChange,
        onPositionReferenceChange: properties.onPositionReferenceChange,
        positionError: properties.positionError ?? "",
        positionLoading: properties.positionLoading ?? false,
        positionMode: properties.positionMode,
        positionNeedsReference: isPositionNeedsReference,
        positionNotes: properties.positionNotes,
        positionOptions: positionOptionsValue,
        positionReferenceId: properties.positionReferenceId,
      };
    },
  useCollectionPositionTargets = function useCollectionPositionTargets(
    properties: CollectionPositionFieldsProperties,
  ): CollectionPositionTargets {
    const checkboxId = useId(),
      targetCollection = findTargetCollection(
        properties.collections,
        properties.selectedCollectionId,
      ),
      collectionOptions = buildCollectionOptions(properties.collections);
    return { checkboxId, collectionOptions, targetCollection };
  },
  buildCollectionCheckboxOptions = function buildCollectionCheckboxOptions(
    properties: CollectionPositionFieldsProperties,
    targets: CollectionPositionTargets,
  ): CollectionCheckboxProperties {
    const hasCollection = isCollectionSelected(properties.selectedCollectionId);
    return {
      checkboxId: targets.checkboxId,
      isChoosingDifferentCollection:
        hasCollection &&
        properties.selectedCollectionId !== properties.currentCollectionId,
      onShowCollectionAfterChange: properties.onShowCollectionAfterChange,
      selectedCollectionName:
        targets.targetCollection?.name ?? "the collection",
      showAfterAction: properties.showAfterAction,
      showCollectionAfter: properties.showCollectionAfter,
    };
  },
  useCollectionPositionModel = function useCollectionPositionModel(
    properties: CollectionPositionFieldsProperties,
  ): CollectionPositionModel {
    const targets = useCollectionPositionTargets(properties),
      positionOptions = positionOptionsFor(
        properties.showKeepPosition ?? false,
      ),
      isPositionNeedsReference = needsPositionReference(
        properties.positionMode,
      );
    return {
      checkboxOptions: buildCollectionCheckboxOptions(properties, targets),
      collectionOptions: targets.collectionOptions,
      contentOptions: buildPositionFieldsContentOptions(
        properties,
        isPositionNeedsReference,
        positionOptions,
      ),
    };
  },
  collectionPositionFieldsModelModule = {
    createCheckboxHandler,
    createCollectionSelectHandler,
    needsPositionReference,
    useCollectionPositionModel,
  };

export default collectionPositionFieldsModelModule;
