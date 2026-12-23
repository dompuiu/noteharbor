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

const { TagsField } = tagsFieldModule,
  NoteTagsSection = function NoteTagsSection({
    inputProps,
    onChange,
    onSearch,
    onSelectSuggestion,
    selected,
    suggestions,
    tagCloudQuery,
    tagsFieldRef,
  }: NoteTagsSectionProperties): JSX.Element {
    return (
      <div className="field-block full-span">
        <TagsField
          ref={(element: TagsFieldHandle | null): void => {
            Reflect.set(tagsFieldRef, "current", element);
          }}
          value={selected}
          vocabulary={suggestions}
          onChange={onChange}
          onSearch={onSearch}
          label="Tags"
          inputProps={inputProps}
        />
        <TagSuggestionCloud
          vocabulary={suggestions}
          selected={selected}
          query={tagCloudQuery}
          onSelect={onSelectSuggestion}
        />
      </div>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TagsFieldHandle };

export default NoteTagsSection;
