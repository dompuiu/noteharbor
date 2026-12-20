import type { InputHTMLAttributes, RefObject } from "react";
import { TagsField } from "../TagsField";
import { TagSuggestionCloud } from "./TagSuggestionCloud";

export interface TagsFieldHandle {
  add: (tag: string) => void;
  focus: () => void;
  select: () => void;
}
interface NoteTagsSectionProps {
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  onChange: (tags: string[]) => void;
  onSearch: (query: string) => void;
  onSelectSuggestion: (tag: string) => void;
  selected: string[];
  suggestions: string[];
  tagCloudQuery: string;
  tagsFieldRef: RefObject<TagsFieldHandle | null>;
}

export const NoteTagsSection = function NoteTagsSection({
  inputProps,
  onChange,
  onSearch,
  onSelectSuggestion,
  selected,
  suggestions,
  tagCloudQuery,
  tagsFieldRef,
}: NoteTagsSectionProps) {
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
