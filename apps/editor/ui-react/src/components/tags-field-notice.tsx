"use no memo";

import type { JSX } from "react";

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagsFieldNoticeProperties {
  readonly notice: TagsFieldNotice | undefined;
}

const TagsFieldNoticeView = function TagsFieldNoticeView({
  notice,
}: TagsFieldNoticeProperties): JSX.Element | undefined {
  if (!notice) {
    return undefined;
  }
  let resolvedClassName = "error-text";
  if (notice.kind === "duplicate") {
    resolvedClassName = "warning-text";
  }
  return (
    <p
      aria-live="polite"
      className={resolvedClassName}
      style={{ fontSize: "0.82rem", margin: "4px 0 0" }}
    >
      {notice.text}
    </p>
  );
};

export default TagsFieldNoticeView;
