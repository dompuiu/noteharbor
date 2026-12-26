"use no memo";

import {
  type ComponentProps,
  type ComponentRef,
  type JSX,
  useRef,
} from "react";
import BulkPanel from "./bulk-panel";
import BulkTagListSection from "./bulk-tag-rows";
import type DomainTypes from "../types/domain";
import bulkTagPanelModelModule from "./bulk-tag-panel-model";
import tagsFieldModule from "./tags-field";

interface BulkTagPanelProperties {
  readonly anchorRef: LockedReferenceObject<LockedElement | null>;
  readonly error?: string;
  readonly notes?: readonly DomainTypes.Note[];
  readonly onApply: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => void;
  readonly onClearAll: (names: readonly string[]) => void;
  readonly onClose: () => void;
  readonly saving?: boolean;
  readonly vocabulary?: readonly string[];
  readonly vocabularyError?: string;
  readonly vocabularyLoading?: boolean;
}

interface BulkTagPanelContextProperties {
  readonly model: BulkTagPanelModel;
  readonly properties: BulkTagPanelProperties;
  readonly tagsFieldReference: LockedReferenceObject<ComponentRef<
    typeof TagsField
  > | null>;
}

interface BulkTagPanelContentProperties {
  readonly model: BulkTagPanelModel;
  readonly properties: BulkTagPanelProperties;
}

interface BulkTagPanelFrameProperties {
  readonly children: LockedReactNode;
  readonly context: BulkTagPanelContextProperties;
}

type BulkTagPanelModel = ReturnType<
  typeof bulkTagPanelModelModule.useBulkTagPanelModel
>;
type BulkTagPanelComponentProperties = ComponentProps<typeof BulkPanel>;
type BulkTagPanelDataProperties = Pick<
  BulkTagPanelComponentProperties,
  | "anchorRef"
  | "announcer"
  | "error"
  | "id"
  | "onClose"
  | "onPrimary"
  | "primaryDisabled"
  | "primaryLabel"
  | "saving"
  | "scope"
  | "title"
>;

const { TagsField } = tagsFieldModule,
  { useBulkTagPanelModel } = bulkTagPanelModelModule,
  BulkTagClearButton = function BulkTagClearButton({
    context,
  }: {
    readonly context: BulkTagPanelContextProperties;
  }): JSX.Element {
    const { model, properties } = context;
    return (
      <button
        className="bulk-tag-clear"
        disabled={model.saving || model.union.length === 0}
        onClick={() => {
          properties.onClearAll(model.union.map((row) => row.name));
        }}
        type="button"
      >
        Clear all tags…
      </button>
    );
  },
  BulkTagUnavailableHint = function BulkTagUnavailableHint({
    properties,
  }: {
    readonly properties: BulkTagPanelProperties;
  }): JSX.Element | undefined {
    if (
      properties.vocabularyLoading === true ||
      properties.vocabularyError === undefined ||
      properties.vocabularyError.length === 0
    ) {
      return undefined;
    }
    return (
      <p className="bulk-tag-hint">
        Suggestions unavailable · the selection&apos;s own tags are still
        listed.
      </p>
    );
  },
  BulkTagAddHints = function BulkTagAddHints({
    context,
  }: {
    readonly context: BulkTagPanelContextProperties;
  }): JSX.Element {
    return (
      <>
        {context.properties.vocabularyLoading === true && (
          <p className="bulk-tag-hint">Loading suggestions…</p>
        )}
        <BulkTagUnavailableHint properties={context.properties} />
      </>
    );
  },
  BulkTagSuggestionsField = function BulkTagSuggestionsField(properties: {
    readonly context: BulkTagPanelContextProperties;
  }): JSX.Element {
    const { context } = properties,
      { model, tagsFieldReference } = context;
    return (
      <TagsField
        ariaLabel="Add a tag"
        maxSuggestions={9}
        onChange={model.handleAddChange}
        placeholder="Type a tag and press Enter"
        ref={tagsFieldReference}
        showClearAll={false}
        suggestionCounts={model.suggestionCounts}
        suggestionTotal={model.selectedCount}
        value={model.stagedAdd}
        vocabulary={model.suggestions}
      />
    );
  },
  BulkTagAddSection = function BulkTagAddSection({
    context,
  }: {
    readonly context: BulkTagPanelContextProperties;
  }): JSX.Element {
    return (
      <section className="bulk-tag-section">
        <span className="bulk-panel-label">Add a tag</span>
        <BulkTagSuggestionsField context={context} />
        <BulkTagAddHints context={context} />
      </section>
    );
  },
  BulkTagExistingTagsSection = function BulkTagExistingTagsSection({
    context,
  }: {
    readonly context: BulkTagPanelContextProperties;
  }): JSX.Element {
    const { model } = context;
    return (
      <BulkTagListSection
        onStageRemoval={model.stageRemoval}
        onUnstageRemoval={model.unstageRemoval}
        rows={model.union}
        selectedCount={model.selectedCount}
        stagedRemove={model.stagedRemove}
      />
    );
  },
  buildBulkTagPanelDataProperties = function buildBulkTagPanelDataProperties(
    properties: BulkTagPanelProperties,
    model: BulkTagPanelModel,
  ): BulkTagPanelDataProperties {
    return {
      anchorRef: properties.anchorRef,
      announcer: model.announcer,
      error: properties.error ?? "",
      id: "bulk-tag-panel",
      onClose: properties.onClose,
      onPrimary: model.handleApply,
      primaryDisabled: !model.canApply,
      primaryLabel: model.applyLabel,
      saving: model.saving,
      scope: `${model.selectedNoun} · staged changes apply together`,
      title: "Tags",
    };
  },
  BulkTagPanelFrame = function BulkTagPanelFrame({
    children,
    context,
  }: BulkTagPanelFrameProperties): JSX.Element {
    return (
      <BulkPanel
        {...buildBulkTagPanelDataProperties(context.properties, context.model)}
        focusRef={context.tagsFieldReference}
        secondary={<BulkTagClearButton context={context} />}
      >
        {children}
      </BulkPanel>
    );
  },
  BulkTagPanelContent = function BulkTagPanelContent(
    properties: BulkTagPanelContentProperties,
  ): JSX.Element {
    const tagsFieldReference = useRef<ComponentRef<typeof TagsField> | null>(
        null,
      ),
      context = {
        model: properties.model,
        properties: properties.properties,
        tagsFieldReference,
      };
    return (
      <BulkTagPanelFrame context={context}>
        <BulkTagAddSection context={context} />
        <BulkTagExistingTagsSection context={context} />
      </BulkTagPanelFrame>
    );
  },
  BulkTagPanel = function BulkTagPanel(
    properties: BulkTagPanelProperties,
  ): JSX.Element {
    const model = useBulkTagPanelModel(properties);
    return <BulkTagPanelContent model={model} properties={properties} />;
  };

export default BulkTagPanel;
