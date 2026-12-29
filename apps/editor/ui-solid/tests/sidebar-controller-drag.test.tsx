/* oxlint-disable eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-arguments, typescript/prefer-readonly-parameter-types, unicorn/no-null, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-function-scoping, unicorn-js/name-replacements, unicorn-js/no-top-level-assignment-in-function, unicorn-js/no-unnecessary-default-arguments, unicorn-js/no-unnecessary-parameters, vitest/max-expects, vitest/padding-around-all, vitest/prefer-to-be -- Controller tests drive drag, reorder, cursor, and focus edge paths through a minimal provider harness. */
import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import { For } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "./support/solid-testing-library";
import type { JSX } from "@solidjs/web";
import act from "./support/solid-act";
import apiModule from "../src/lib/api";
import checkSidebarSupport from "./components/sidebar.support";
import collectionsModule from "../src/lib/collections";
import createSidebarController from "../src/components/sidebar-controller";
import deferred from "./support/deferred";
import routesModule from "../src/lib/routes";
import showcaseDomSupport from "./components/sidebar.dom.support";
import showcasesModule from "../src/lib/showcases";
import toastModule from "../src/components/toast";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

let controllerInstance: ReturnType<typeof createSidebarController> | undefined;

const { reorderCollections } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule,
  { ToastProvider } = toastModule,
  { makeDataTransfer } = showcaseDomSupport,
  { makeCollection } = checkSidebarSupport,
  STOP_KEYS = [
    "pin",
    "all-notes",
    "collection-1",
    "collection-2",
    "collection-new",
    "new-collection",
    "import-export",
    "showcase-1",
    "showcase-2",
    "new-showcase",
  ],
  state = { focusPageCount: 0 },
  probe = function probe(): JSX.Element {
    const controller = createSidebarController({
      focusPage: (): void => {
        state.focusPageCount += 1;
      },
    });
    controllerInstance = controller;
    return (
      <nav
        aria-label="Controller stops"
        ref={(element: LockedHTMLElement | null): void => {
          controller.registerNav(element);
        }}
        tabindex={-1}
      >
        <For each={STOP_KEYS}>
          {(key) => (
            <button
              data-testid={key}
              ref={(element: LockedHTMLElement | null): void => {
                controller.registerStop(key, element);
              }}
              type="button"
            >
              {key}
            </button>
          )}
        </For>
      </nav>
    );
  },
  renderController = async function renderController(): Promise<
    ReturnType<typeof createSidebarController>
  > {
    checkSidebarSupport.setupTest();
    const Probe = function Probe(): JSX.Element {
        return probe();
      },
      Router = createRouter({
        history: memoryHistory(CATALOG_ROUTES.collection(1)),
        routes: defineRoutes([{ component: Probe, path: "*" }]),
        scrollRestoration: false,
      });
    render(() => (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ToastProvider>
            <Router>
              {(
                routeProperties: Readonly<{
                  readonly children?: ReadonlyContent;
                }>,
              ) => {
                const content = <>{routeProperties.children}</>;
                return content;
              }}
            </Router>
          </ToastProvider>
        </ShowcasesProvider>
      </CollectionsProvider>
    ));
    await screen.findByTestId("pin");
    await waitFor(() => {
      expect(controllerInstance?.groups()[0]?.items.length).toBeGreaterThan(3);
    });
    if (!controllerInstance) {
      throw new Error("Controller did not initialize.");
    }
    return controllerInstance;
  },
  keyEvent = function keyEvent(
    key: string,
    options: Readonly<{ readonly shiftKey?: boolean }> = {},
  ): LockedDOMKeyboardEvent {
    return new KeyboardEvent("keydown", {
      cancelable: true,
      key,
      shiftKey: options.shiftKey === true,
    });
  },
  dragFor = function dragFor(
    currentTarget: unknown,
    clientY = -1,
  ): LockedDOMDragEvent<LockedHTMLDivElement> & {
    readonly preventDefault: ReturnType<typeof vi.fn>;
    readonly stopPropagation: ReturnType<typeof vi.fn>;
  } {
    return {
      clientY,
      currentTarget,
      dataTransfer: makeDataTransfer(),
      preventDefault: vi.fn<() => void>(),
      relatedTarget: null,
      stopPropagation: vi.fn<() => void>(),
    } as unknown as LockedDOMDragEvent<LockedHTMLDivElement> & {
      readonly preventDefault: ReturnType<typeof vi.fn>;
      readonly stopPropagation: ReturnType<typeof vi.fn>;
    };
  },
  runCursorAndActionPaths =
    async function runCursorAndActionPaths(): Promise<void> {
      const controller = await renderController(),
        origin = document.createElement("button");
      origin.textContent = "Origin";
      document.body.append(origin);
      origin.focus();

      act(() => {
        controller.handleCursorKey(keyEvent("b"), false);
      });
      expect(controller.cursorIndex()).toBe(2);
      expect(document.activeElement).toBe(screen.getByTestId("collection-1"));

      act(() => {
        controller.handleCursorKey(keyEvent("b"), false);
        controller.handleCursorKey(keyEvent("x"), true);
        controller.handleCursorKey(keyEvent("ArrowDown"), true);
      });
      expect(controller.cursorIndex()).toBe(3);

      controller.clearDrag();
      expect(controller.dragActive()).toBe(false);

      act(() => {
        controller.handleLinkClick(CATALOG_ROUTES.collection(2));
      });
      expect(controller.cursorIndex()).toBeUndefined();
      expect(state.focusPageCount).toBe(1);

      act(() => {
        controller.handleCursorKey(keyEvent("Enter"), true);
        controller.handleCursorKey(keyEvent("ArrowDown"), true);
      });
      expect(controller.cursorIndex()).toBe(0);

      act(() => {
        controller.handleCursorKey(keyEvent("Enter"), true);
      });
      expect(controller.pinned()).toBe(true);

      origin.remove();
    },
  runDragGuards = async function runDragGuards(): Promise<void> {
    const controller = await renderController(),
      row = document.createElement("div"),
      startEvent = dragFor(null);
    document.body.append(row);

    act(() => {
      controller.startDrag("collection", 1, startEvent);
    });
    expect(startEvent.stopPropagation).toHaveBeenCalled();
    expect(controller.dragActive()).toBe(true);
    expect(controller.draggedRow()).toStrictEqual({
      id: 1,
      scope: "collection",
    });
    expect(controller.dropTarget()).toStrictEqual({
      id: 1,
      placement: "before",
      scope: "collection",
    });

    const scopeMismatch = dragFor(null);
    act(() => {
      controller.updateDropTarget("showcase", 1, scopeMismatch);
    });
    expect(scopeMismatch.preventDefault).not.toHaveBeenCalled();

    const noElement = dragFor(null);
    act(() => {
      controller.updateDropTarget("collection", 1, noElement);
    });
    expect(noElement.preventDefault).toHaveBeenCalledTimes(1);

    const before = dragFor(row, -1);
    act(() => {
      controller.updateDropTarget("collection", 2, before);
    });
    const firstTarget = controller.dropTarget();
    expect(firstTarget).toStrictEqual({
      id: 2,
      placement: "before",
      scope: "collection",
    });

    act(() => {
      controller.updateDropTarget("collection", 2, dragFor(row, -1));
    });
    expect(controller.dropTarget()).toBe(firstTarget);

    act(() => {
      controller.updateDropTarget("collection", 2, dragFor(row, 10));
    });
    expect(controller.dropTarget()).toStrictEqual({
      id: 2,
      placement: "after",
      scope: "collection",
    });

    act(() => {
      controller.leaveDropTarget("collection", 99);
    });
    expect(controller.dropTarget()).not.toBeUndefined();

    act(() => {
      controller.leaveDropTarget("collection", 2);
    });
    expect(controller.dropTarget()).toBeUndefined();

    act(() => {
      controller.clearDrag();
    });
    await controller.dropRow("collection", 2, "after");
    expect(reorderCollections).not.toHaveBeenCalled();

    act(() => {
      controller.startDrag("collection", 1, dragFor(null));
    });
    await controller.dropRow("collection", 1, "before");
    expect(reorderCollections).not.toHaveBeenCalled();

    vi.mocked(reorderCollections).mockRejectedValue(new Error("offline"));
    act(() => {
      controller.startDrag("collection", 1, dragFor(null));
    });
    await controller.dropRow("collection", 2, "after");
    await waitFor(() => {
      expect(screen.getByTestId("collection-1")).toHaveFocus();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't save the new order — it was restored.",
    );

    row.remove();
  },
  runConcurrentDrops = async function runConcurrentDrops(): Promise<void> {
    const controller = await renderController(),
      pending = deferred<Awaited<ReturnType<typeof reorderCollections>>>();
    vi.mocked(reorderCollections).mockReturnValue(pending.promise);

    act(() => {
      controller.startDrag("collection", 1, dragFor(null));
    });
    const firstDrop = controller.dropRow("collection", 2, "after");
    act(() => {
      controller.startDrag("collection", 1, dragFor(null));
    });
    const secondDrop = controller.dropRow("collection", 2, "after");
    await secondDrop;

    expect(reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({
        collections: [
          makeCollection({ id: 2, name: "Archive" }),
          makeCollection({ id: 1, name: "Default" }),
        ],
      });
      await firstDrop;
    });
    expect(controller.groups()[0]?.items[1]?.key).toBe("collection-2");
  },
  runMoveRowCursorFollow =
    async function runMoveRowCursorFollow(): Promise<void> {
      const controller = await renderController(),
        item = controller
          .groups()[0]
          ?.items.find((entry) => entry.key === "collection-2");
      if (!item) {
        throw new Error("Collection item missing.");
      }
      vi.mocked(reorderCollections).mockResolvedValue({
        collections: [
          makeCollection({ id: 2, name: "Archive" }),
          makeCollection({ id: 1, name: "Default" }),
        ],
      });

      act(() => {
        controller.handleCursorKey(keyEvent("b"), false);
        controller.handleCursorKey(keyEvent("ArrowDown"), true);
      });
      expect(controller.cursorIndex()).toBe(3);

      await controller.moveRow(item, -1);
      await waitFor(() => {
        expect(controller.cursorIndex()).toBe(2);
      });
      expect(controller.moveBounds(item)).toStrictEqual({
        canMoveDown: true,
        canMoveUp: false,
      });
      expect(
        controller.moveBounds({
          icon: "banknote",
          key: "missing",
          label: "Missing",
        }),
      ).toStrictEqual({ canMoveDown: false, canMoveUp: false });

      act(() => {
        controller.handleCursorKey(keyEvent("ArrowDown"), true);
      });
      expect(controller.cursorIndex()).toBe(3);

      vi.mocked(reorderCollections).mockRejectedValue(new Error("offline"));
      await controller.moveRow(item, 1);
      await waitFor(() => {
        expect(controller.cursorIndex()).toBe(2);
      });

      act(() => {
        controller.handleCursorKey(keyEvent("End"), true);
      });
      expect(controller.cursorIndex()).toBe(8);

      vi.mocked(reorderCollections).mockResolvedValue({ collections: [] });
      await controller.moveRow(item, 1);
      await waitFor(() => {
        expect(controller.cursorIndex()).toBe(6);
      });
    },
  runEscapeAndRegistration =
    async function runEscapeAndRegistration(): Promise<void> {
      const controller = await renderController(),
        origin = document.createElement("button");
      origin.textContent = "Origin";
      document.body.append(origin);
      origin.focus();

      act(() => {
        controller.handleCursorKey(keyEvent("b"), false);
      });
      act(() => {
        controller.startDrag("collection", 1, dragFor(null));
      });
      act(() => {
        controller.handleEscape(keyEvent("Escape"), false);
      });
      expect(controller.dragActive()).toBe(false);
      expect(controller.cursorIndex()).toBe(2);

      act(() => {
        controller.startDrag("collection", 1, dragFor(null));
      });
      act(() => {
        controller.handleEscape(keyEvent("Escape"), true);
      });
      expect(controller.dragActive()).toBe(false);
      expect(controller.cursorIndex()).toBeUndefined();
      expect(document.activeElement).toBe(origin);

      act(() => {
        controller.handleEscape(keyEvent("Escape"), false);
      });
      expect(document.activeElement).toBe(origin);

      act(() => {
        controller.handleCursorKey(keyEvent("b"), false);
      });
      const nav = screen.getByRole("navigation", {
          name: "Controller stops",
        }),
        blurEvent = function blurEvent(
          relatedTarget: EventTarget | null,
        ): LockedDOMFocusEvent<LockedHTMLElement> {
          return {
            currentTarget: nav,
            relatedTarget,
          } as unknown as LockedDOMFocusEvent<LockedHTMLElement>;
        };
      act(() => {
        controller.handleNavBlur(blurEvent(null));
      });
      expect(controller.cursorIndex()).toBe(2);

      origin.focus();
      act(() => {
        controller.handleNavBlur(blurEvent(null));
      });
      expect(controller.cursorIndex()).toBeUndefined();

      const temp = document.createElement("button");
      controller.registerStop("temp", temp);
      controller.registerStop("temp", null);
      controller.registerNav(null);
      controller.registerNav(nav);
      origin.remove();
    };

describe("sidebar controller interaction edges", () => {
  test("drives cursor keys, links, pin activation, and page focus", async () => {
    expect.hasAssertions();
    await runCursorAndActionPaths();
  });

  test("guards drag targeting and reports failed drops", async () => {
    expect.hasAssertions();
    await runDragGuards();
  });

  test("ignores a second drop while one reorder is in flight", async () => {
    expect.hasAssertions();
    await runConcurrentDrops();
  });

  test("keeps the cursor on a row moved by keyboard", async () => {
    expect.hasAssertions();
    await runMoveRowCursorFollow();
  });

  test("handles drag Escape, nav blur fallbacks, and registration cleanup", async () => {
    expect.hasAssertions();
    await runEscapeAndRegistration();
  });
});
