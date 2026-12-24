import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import tagsCellPartsModule from "./tags-cell-parts";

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

const { TagsCellContent } = tagsCellPartsModule,
  TagsCell = function TagsCell(properties: TagsCellProperties): JSX.Element {
    return <TagsCellContent {...properties} />;
  };

export default TagsCell;
