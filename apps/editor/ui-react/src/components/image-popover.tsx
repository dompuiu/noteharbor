"use no memo";

import type { JSX } from "react";
import imagePopoverModelModule from "./image-popover-model";
import imagePopoverPartsModule from "./image-popover-parts";

type ImagePopoverProperties = Parameters<
  typeof imagePopoverModelModule.useImagePopoverModel
>[0];

const { useImagePopoverModel } = imagePopoverModelModule,
  { ImagePopoverContent } = imagePopoverPartsModule,
  ImagePopover = function ImagePopover(
    properties: ImagePopoverProperties,
  ): JSX.Element {
    const model = useImagePopoverModel(properties);
    return <ImagePopoverContent model={model} properties={properties} />;
  };

export default ImagePopover;
