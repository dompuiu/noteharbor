import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";

interface SelectFieldOption {
  readonly label: string;
  readonly value: number | string;
}

interface CollectionPositionFieldsProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number | undefined;
  readonly emptyPositionMessage?: string;
  readonly onCollectionChange: (collectionId: number) => void;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly onShowCollectionAfterChange: (isChecked: boolean) => void;
  readonly positionError?: string;
  readonly positionLoading?: boolean;
  readonly positionMode: PositionMode;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionReferenceId: number | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly showAfterAction: string;
  readonly showCollectionAfter: boolean;
  readonly showKeepPosition?: boolean;
}

interface PositionFieldsContentOptions {
  readonly emptyPositionMessage: string | undefined;
  readonly hasCollection: boolean;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly positionError: string;
  readonly positionLoading: boolean;
  readonly positionMode: PositionMode;
  readonly positionNeedsReference: boolean;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionOptions: readonly SelectFieldOption[];
  readonly positionReferenceId: number | undefined;
}

interface PositionContentProperties {
  readonly options: PositionFieldsContentOptions;
}

interface CollectionCheckboxProperties {
  readonly checkboxId: string;
  readonly isChoosingDifferentCollection: boolean;
  readonly onShowCollectionAfterChange: (isChecked: boolean) => void;
  readonly selectedCollectionName: string;
  readonly showAfterAction: string;
  readonly showCollectionAfter: boolean;
}

interface CollectionSelectBlockProperties {
  readonly collectionOptions: readonly SelectFieldOption[];
  readonly properties: CollectionPositionFieldsProperties;
}

interface CollectionPositionTargets {
  readonly checkboxId: string;
  readonly collectionOptions: readonly SelectFieldOption[];
  readonly targetCollection: DomainTypes.Collection | undefined;
}

interface CollectionPositionModel {
  readonly checkboxOptions: CollectionCheckboxProperties;
  readonly collectionOptions: readonly SelectFieldOption[];
  readonly contentOptions: PositionFieldsContentOptions;
}

export default interface CollectionPositionFieldsTypes {
  readonly CollectionCheckboxProperties: CollectionCheckboxProperties;
  readonly CollectionPositionFieldsProperties: CollectionPositionFieldsProperties;
  readonly CollectionPositionModel: CollectionPositionModel;
  readonly CollectionPositionTargets: CollectionPositionTargets;
  readonly CollectionSelectBlockProperties: CollectionSelectBlockProperties;
  readonly PositionContentProperties: PositionContentProperties;
  readonly PositionFieldsContentOptions: PositionFieldsContentOptions;
  readonly SelectFieldOption: SelectFieldOption;
}
