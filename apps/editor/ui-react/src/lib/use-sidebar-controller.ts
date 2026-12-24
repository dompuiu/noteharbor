import sidebarControllerInternals from "./use-sidebar-controller-internals";

const useSidebarController = function useSidebarController(
  options: Readonly<UseSidebarControllerOptions>,
): SidebarControllerResult {
  return sidebarControllerInternals.useSidebarControllerInternal(options);
};

export default useSidebarController;
