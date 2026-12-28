import createTagsFieldController, {
  type TagsFieldProperties,
} from "./tags-field-controller";
import HighlightMatch from "./highlight-match";
import type { JSX } from "@solidjs/web";
import TagsFieldView from "./tags-field-view";
import tagsFieldHelpersModule from "./tags-field-helpers";

const { rankTagSuggestions } = tagsFieldHelpersModule,
  TagsField = function TagsField(properties: TagsFieldProperties): JSX.Element {
    const controller = createTagsFieldController(properties);
    return <TagsFieldView controller={controller} field={properties} />;
  },
  tagsFieldModule = {
    HighlightMatch,
    TagsField,
    rankTagSuggestions,
  };

export default tagsFieldModule;
