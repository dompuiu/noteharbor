/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import type {
  TagsFieldController,
  TagsFieldProperties,
} from "./tags-field-controller";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import TagsFieldChipsScroll from "./tags-field-chips";
import TagsFieldLabel from "./tags-field-label";
import TagsFieldNoticeView from "./tags-field-notice";
import TagsFilterDropdown from "./tags-field-dropdown";

interface TagsFieldViewProperties {
  readonly controller: TagsFieldController;
  readonly field: TagsFieldProperties;
}

const TagsFieldView = function TagsFieldView(
  properties: TagsFieldViewProperties,
): JSX.Element {
  return (
    <div>
      <TagsFieldLabel
        inputId={properties.controller.inputId()}
        label={properties.field.label}
        maxTags={properties.field.maxTags}
        value={properties.controller.value()}
      />
      <div
        class="tags-filter-combobox"
        ref={(element: LockedHTMLDivElement | null): void => {
          properties.controller.containerReference.current =
            element ?? undefined;
        }}
      >
        <TagsFieldChipsScroll
          controller={properties.controller}
          field={properties.field}
        />
        <TagSuggestionsToggle
          controlsId={properties.controller.dropdownId()}
          expanded={properties.controller.isOpen()}
          extraClass="tags-filter-toggle"
          onClick={(): void => {
            properties.controller.toggleSuggestions();
            properties.controller.focusInput();
          }}
        />
      </div>
      <Show when={properties.controller.isOpen()}>
        <TagsFilterDropdown
          dropdownId={properties.controller.dropdownId()}
          dropdownReference={properties.controller.dropdownReference}
          filtered={properties.controller.filtered()}
          highlighted={properties.controller.highlighted()}
          navList={properties.controller.navList()}
          onHighlight={properties.controller.setHighlighted}
          onPick={properties.controller.pick}
          position={properties.controller.position()}
          scrollOptionIntoView={properties.controller.scrollOptionIntoView}
          showCreate={properties.controller.showCreate()}
          suggestionCounts={properties.field.suggestionCounts}
          suggestionTotal={properties.field.suggestionTotal}
          trimmed={properties.controller.trimmed()}
        />
      </Show>
      <TagsFieldNoticeView notice={properties.controller.notice()} />
    </div>
  );
};

export default TagsFieldView;
