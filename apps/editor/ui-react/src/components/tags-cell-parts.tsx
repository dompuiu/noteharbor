import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import { createPortal } from "react-dom";
import tagsCellPopoverModule from "./tags-cell-popover";
import tagsCellPositionModule from "./tags-cell-position";
import tagsCellStateModule from "./tags-cell-state";

interface TagPlan {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly visibleTags: readonly DomainTypes.Tag[];
}

interface TagsCellProperties {
  readonly onApplyFilter: (
    tagName: string,
    options: { readonly replace: boolean },
  ) => void;
  readonly tagPlan: TagPlan | undefined;
  readonly tags: readonly DomainTypes.Tag[];
}

type TagsPopoverModel = ReturnType<typeof tagsCellStateModule.useTagsPopover>;

interface TagsMoreTriggerProperties {
  readonly hiddenCount: number;
  readonly popover: TagsPopoverModel;
}

interface TagsPopoverProperties {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  readonly popover: TagsPopoverModel;
}

interface TagsMoreProperties {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  readonly popover: TagsPopoverModel;
}

interface VisibleTagButtonProperties {
  readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  readonly tag: DomainTypes.Tag;
}

interface VisibleTagsProperties {
  readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  readonly tags: readonly DomainTypes.Tag[];
}

interface TagsCellEntriesProperties {
  readonly onApplyFilter: TagsCellProperties["onApplyFilter"];
  readonly popover: TagsPopoverModel;
  readonly tagPlan: TagPlan;
}

const { hiddenTagButtons } = tagsCellPopoverModule,
  { tableTagClass } = tagsCellPositionModule,
  { createPopoverEventHandlers, createTriggerEventHandlers } =
    tagsCellStateModule,
  { useTagsPopover } = tagsCellStateModule,
  createButtonReferenceSetter = function createButtonReferenceSetter(
    reference: TagsPopoverModel["triggerReference"],
  ): (element: LockedHTMLButtonElement | null) => void {
    return (element: LockedHTMLButtonElement | null): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createDivReferenceSetter = function createDivReferenceSetter(
    reference: TagsPopoverModel["popoverReference"],
  ): (element: LockedHTMLDivElement | null) => void {
    return (element: LockedHTMLDivElement | null): void => {
      Reflect.set(reference, "current", element);
    };
  },
  TagsMoreTrigger = function TagsMoreTrigger(
    properties: TagsMoreTriggerProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`${properties.hiddenCount} more tags`}
        className={`${tableTagClass} table-tag--more`}
        {...createTriggerEventHandlers(properties.popover)}
        ref={createButtonReferenceSetter(properties.popover.triggerReference)}
        type="button"
      >
        +{properties.hiddenCount}
      </button>
    );
  },
  TagsPopover = function TagsPopover(
    properties: TagsPopoverProperties,
  ): JSX.Element {
    const { hiddenTags, onApplyFilter, popover } = properties;
    return createPortal(
      <div
        className="tag-popover"
        {...createPopoverEventHandlers(popover)}
        ref={createDivReferenceSetter(popover.popoverReference)}
        style={{
          left: popover.popoverPosition?.left,
          top: popover.popoverPosition?.top,
        }}
      >
        {hiddenTagButtons(hiddenTags, onApplyFilter, popover.setIsOpen)}
      </div>,
      document.body,
    );
  },
  TagsMore = function TagsMore(properties: TagsMoreProperties): JSX.Element {
    const { hiddenTags, onApplyFilter, popover } = properties;
    return (
      <span className="tag-more-wrap">
        <TagsMoreTrigger hiddenCount={hiddenTags.length} popover={popover} />
        {popover.isOpen && popover.popoverPosition && (
          <TagsPopover
            hiddenTags={hiddenTags}
            onApplyFilter={onApplyFilter}
            popover={popover}
          />
        )}
      </span>
    );
  },
  VisibleTagButton = function VisibleTagButton({
    onApplyFilter,
    tag,
  }: VisibleTagButtonProperties): JSX.Element {
    return (
      <button
        className={tableTagClass}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
          event.stopPropagation();
          onApplyFilter(tag.name, { replace: event.shiftKey });
        }}
        title={tag.name}
        type="button"
      >
        {tag.name}
      </button>
    );
  },
  VisibleTags = function VisibleTags(
    properties: VisibleTagsProperties,
  ): JSX.Element[] {
    return properties.tags.map((tag) => {
      const returnValue = (
        <VisibleTagButton
          key={tag.id || tag.name}
          onApplyFilter={properties.onApplyFilter}
          tag={tag}
        />
      );
      return returnValue;
    });
  },
  resolveTagPlan = function resolveTagPlan(
    tags: readonly DomainTypes.Tag[],
    tagPlan: TagPlan | undefined,
  ): TagPlan {
    if (tagPlan) {
      return tagPlan;
    }
    return { hiddenTags: [], visibleTags: tags };
  },
  TagsCellEntries = function TagsCellEntries(
    properties: TagsCellEntriesProperties,
  ): JSX.Element {
    const { onApplyFilter, popover, tagPlan } = properties;
    return (
      <>
        <VisibleTags onApplyFilter={onApplyFilter} tags={tagPlan.visibleTags} />
        {tagPlan.hiddenTags.length > 0 && (
          <TagsMore
            hiddenTags={tagPlan.hiddenTags}
            onApplyFilter={onApplyFilter}
            popover={popover}
          />
        )}
      </>
    );
  },
  TagsCellContent = function TagsCellContent(
    properties: TagsCellProperties,
  ): JSX.Element {
    const popover = useTagsPopover(),
      tagPlan = resolveTagPlan(properties.tags, properties.tagPlan);
    return (
      <div
        className="tag-list tag-list-clip"
        ref={createDivReferenceSetter(popover.containerReference)}
      >
        {properties.tags.length === 0 && <span className="muted">-</span>}
        <TagsCellEntries
          onApplyFilter={properties.onApplyFilter}
          popover={popover}
          tagPlan={tagPlan}
        />
      </div>
    );
  },
  tagsCellPartsModule = { TagsCellContent };

export default tagsCellPartsModule;
