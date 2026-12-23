import type useSidebarController from "../lib/use-sidebar-controller";

type SidebarController = Readonly<
  Omit<
    ReturnType<typeof useSidebarController>,
    "linksRef" | "navRef" | "stopIndexByKey"
  >
> & {
  readonly linksRef: LockedReferenceObject<
    readonly (LockedHTMLElement | null)[]
  >;
  readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly stopIndexByKey: Readonly<Map<string, number>>;
};

export default interface SidebarRowTypes {
  readonly SidebarController: SidebarController;
}
