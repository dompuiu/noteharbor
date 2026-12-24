import type { JSX } from "react";
import SlideshowSurface from "./slideshow-parts";
import type SlideshowTypes from "./slideshow-types";
import slideshowStateModule from "./slideshow-state";

type SlideshowProperties = SlideshowTypes["SlideshowProperties"];

const { useSlideshowModel } = slideshowStateModule,
  Slideshow = function Slideshow(
    properties: SlideshowProperties,
  ): JSX.Element | undefined {
    const model = useSlideshowModel(properties);
    return <SlideshowSurface model={model} />;
  };

export default Slideshow;
