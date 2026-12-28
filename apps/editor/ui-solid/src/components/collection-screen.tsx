import type { JSX } from "@solidjs/web";

interface CollectionScreenProperties {
  readonly mode: "edit" | "view";
}

const CollectionScreen = function CollectionScreen(
  properties: CollectionScreenProperties,
): JSX.Element {
  return <div>{`Collection ${properties.mode} screen`}</div>;
};

export default CollectionScreen;
