import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { TagsFieldNotice } from "./tags-field-helpers";

interface TagsFieldNoticeProperties {
  readonly notice: TagsFieldNotice | undefined;
}

const resolveNoticeClassName = function resolveNoticeClassName(
    notice: TagsFieldNotice | undefined,
  ): string {
    if (notice?.kind === "duplicate") {
      return "warning-text";
    }
    return "error-text";
  },
  TagsFieldNoticeView = function TagsFieldNoticeView(
    properties: TagsFieldNoticeProperties,
  ): JSX.Element {
    return (
      <Show when={properties.notice}>
        {(current) => {
          const notice = (
            <p
              aria-live="polite"
              class={resolveNoticeClassName(current())}
              style={{ "font-size": "0.82rem", margin: "4px 0 0" }}
            >
              {current().text}
            </p>
          );
          return notice;
        }}
      </Show>
    );
  };

export default TagsFieldNoticeView;
