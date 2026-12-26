"use no memo";

import type { InputHTMLAttributes, JSX } from "react";
import TagSuggestionCloud from "./tag-suggestion-cloud";
import tagsFieldModule from "../tags-field";

interface TagsFieldHandle {
  readonly add: (tag: string) => void;
  readonly focus: () => void;
  readonly select: () => void;
}
interface NoteTagsSectionProperties {
  readonly inputProps: LockNode<InputHTMLAttributes<LockedHTMLInputElement>>;
  readonly onChange: (tags: readonly string[]) => void;
  readonly onSearch: (query: string) => void;
  readonly onSelectSuggestion: (tag: string) => void;
  readonly selected: readonly string[];
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
  readonly tagsFieldRef: LockedReferenceObject<TagsFieldHandle | null>;
}

interface NoteTagSuggestionsProperties {
  readonly onSelectSuggestion: (tag: string) => void;
  readonly selected: readonly string[];
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

const { TagsField } = tagsFieldModule,
  createTagsFieldReferenceSetter = function createTagsFieldReferenceSetter(
    reference: LockedReferenceObject<TagsFieldHandle | null>,
  ): (element: TagsFieldHandle | null) => void {
    return function setTagsFieldElement(element: TagsFieldHandle | null): void {
      Reflect.set(reference, "current", element);
    };
  },
  NoteTagsField = function NoteTagsField(
    properties: NoteTagsSectionProperties,
  ): JSX.Element {
    return (
      <TagsField
        inputProps={properties.inputProps}
        label="Tags"
        onChange={properties.onChange}
        onSearch={properties.onSearch}
        ref={createTagsFieldReferenceSetter(properties.tagsFieldRef)}
        value={properties.selected}
        vocabulary={properties.suggestions}
      />
    );
  },
  NoteTagSuggestions = function NoteTagSuggestions(
    properties: NoteTagSuggestionsProperties,
  ): JSX.Element {
    return (
      <TagSuggestionCloud
        onSelect={properties.onSelectSuggestion}
        query={properties.tagCloudQuery}
        selected={properties.selected}
        vocabulary={properties.suggestions}
      />
    );
  },
  NoteTagsSection = function NoteTagsSection(
    properties: NoteTagsSectionProperties,
  ): JSX.Element {
    return (
      <div className="field-block full-span">
        <NoteTagsField {...properties} />
        <NoteTagSuggestions {...properties} />
      </div>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TagsFieldHandle };

export default NoteTagsSection;
