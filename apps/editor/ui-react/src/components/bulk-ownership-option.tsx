"use no memo";

import type { JSX } from "react";

interface BulkOwnershipOptionProperties {
  readonly count: number;
  readonly firstOptionRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly groupId: string;
  readonly index: number;
  readonly label: string;
  readonly onChange: (isValue: boolean) => void;
  readonly optionKey: string;
  readonly saving: boolean;
  readonly selectedCount: number;
  readonly staged: boolean | undefined;
  readonly value: boolean;
}

interface OwnershipCopyProperties {
  readonly content: string;
  readonly hintId: string;
  readonly properties: BulkOwnershipOptionProperties;
}

interface OwnershipInputProperties {
  readonly hintId: string;
  readonly id: string;
  readonly properties: BulkOwnershipOptionProperties;
  readonly reference:
    | LockedReferenceObject<LockedHTMLInputElement | null>
    | undefined;
}

const ownershipWord = function ownershipWord(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }
    return "unowned";
  },
  optionReference = function optionReference(
    index: number,
    firstOptionReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): LockedReferenceObject<LockedHTMLInputElement | null> | undefined {
    if (index === 0) {
      return firstOptionReference;
    }
    return undefined;
  },
  createOwnershipReferenceSetter = function createOwnershipReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null> | undefined,
  ): (element: LockedHTMLInputElement | null) => void {
    return function setOwnershipInput(
      element: LockedHTMLInputElement | null,
    ): void {
      if (reference !== undefined) {
        Reflect.set(reference, "current", element);
      }
    };
  },
  createOwnershipChangeHandler = function createOwnershipChangeHandler(
    properties: BulkOwnershipOptionProperties,
  ): () => void {
    return function handleOwnershipChange(): void {
      properties.onChange(properties.value);
    };
  },
  BulkOwnershipOptionCopy = function BulkOwnershipOptionCopy({
    content,
    hintId,
    properties,
  }: OwnershipCopyProperties): JSX.Element {
    return (
      <span className="bulk-ownership-option-copy">
        <span className="bulk-ownership-option-label">{properties.label}</span>
        <span className="bulk-ownership-option-hint" id={hintId}>
          {properties.count} of {properties.selectedCount} currently {content}
        </span>
      </span>
    );
  },
  BulkOwnershipOptionInput = function BulkOwnershipOptionInput({
    options,
  }: {
    readonly options: OwnershipInputProperties;
  }): JSX.Element {
    const { properties } = options;
    return (
      <input
        aria-describedby={options.hintId}
        aria-label={properties.label}
        checked={properties.staged === properties.value}
        disabled={properties.saving}
        id={options.id}
        name={properties.groupId}
        onChange={createOwnershipChangeHandler(properties)}
        ref={createOwnershipReferenceSetter(options.reference)}
        type="radio"
      />
    );
  },
  buildOwnershipCopyProperties = function buildOwnershipCopyProperties(
    properties: BulkOwnershipOptionProperties,
  ): OwnershipCopyProperties {
    return {
      content: ownershipWord(properties.value),
      hintId: `${properties.groupId}-${properties.optionKey}-hint`,
      properties,
    };
  },
  buildOwnershipInputProperties = function buildOwnershipInputProperties(
    properties: BulkOwnershipOptionProperties,
  ): OwnershipInputProperties {
    const hintId = `${properties.groupId}-${properties.optionKey}-hint`;
    return {
      hintId,
      id: `${properties.groupId}-${properties.optionKey}`,
      properties,
      reference: optionReference(properties.index, properties.firstOptionRef),
    };
  },
  BulkOwnershipOption = function BulkOwnershipOption(
    properties: BulkOwnershipOptionProperties,
  ): JSX.Element {
    const copyProperties = buildOwnershipCopyProperties(properties),
      inputProperties = buildOwnershipInputProperties(properties);
    return (
      <label className="bulk-ownership-option" htmlFor={inputProperties.id}>
        <BulkOwnershipOptionInput options={inputProperties} />
        <BulkOwnershipOptionCopy {...copyProperties} />
      </label>
    );
  };

export default BulkOwnershipOption;
