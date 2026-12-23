import type { ImagePanZoom } from "../lib/use-image-pan-zoom";

interface SidePickerProperties {
  readonly availableSides: readonly string[];
  readonly onSelectSide?: (kind: string) => void;
  readonly side: string | undefined;
}

interface ImagePopoverIdentityProperties {
  readonly children: LockedReactNode;
  readonly noteLabel: string;
  readonly titleId: string;
}

interface PopoverSide {
  readonly kind: string;
  readonly label: string;
}

type ZoomControlsPanZoom = Readonly<
  Pick<
    ImagePanZoom,
    | "actualSize"
    | "canZoomIn"
    | "canZoomOut"
    | "resetZoom"
    | "zoomIn"
    | "zoomOut"
    | "zoomPercent"
    | "zoomTo"
    | "zoomed"
  >
>;

interface ImagePopoverChromeProperties {
  readonly announcement: string;
  readonly availableSides: readonly string[];
  readonly collection: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly hasSource: boolean;
  readonly noteLabel: string;
  readonly onClose: () => void;
  readonly onJump: (position: number) => void;
  readonly onSelectSide?: (kind: string) => void;
  readonly panZoom: ZoomControlsPanZoom;
  readonly side: string | undefined;
  readonly statusId: string;
  readonly titleId: string;
}

export default interface ImagePopoverChromeTypes {
  readonly ImagePopoverChromeProperties: ImagePopoverChromeProperties;
  readonly ImagePopoverIdentityProperties: ImagePopoverIdentityProperties;
  readonly PopoverSide: PopoverSide;
  readonly SidePickerProperties: SidePickerProperties;
  readonly ZoomControlsPanZoom: ZoomControlsPanZoom;
}
