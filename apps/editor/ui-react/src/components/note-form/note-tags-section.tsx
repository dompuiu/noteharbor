import type { InputHTMLAttributes, RefObject } from "react";
import TagSuggestionCloud from "./tag-suggestion-cloud";
import tagsFieldModule from "../tags-field";

interface TagsFieldHandle {
  add: (tag: string) => void;
  focus: () => void;
  select: () => void;
}
interface NoteTagsSectionProperties {
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  onChange: (tags: string[]) => void;
  onSearch: (query: string) => void;
  onSelectSuggestion: (tag: string) => void;
  selected: string[];
  suggestions: string[];
  tagCloudQuery: string;
  tagsFieldRef: RefObject<TagsFieldHandle | null>;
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
  }: NoteTagsSectionProperties) {
    return (
      <div className="field-block full-span">
        <TagsField
          ref={tagsFieldRef}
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
