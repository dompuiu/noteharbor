// @vitest-environment node
/* oxlint-disable eslint/max-lines-per-function, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, import/first, eslint/one-var, eslint/arrow-body-style, typescript/explicit-function-return-type, unicorn/no-useless-undefined, vitest/padding-around-all, vitest/prefer-expect-type-of, eslint/new-cap, unicorn-js/consistent-arrow-return-style -- Node-environment fallback tests expose hook option resolvers without a DOM window. */
import { describe, expect, test, vi } from "vitest";
import type { ShowcasePreferenceBridge } from "../src/lib/showcase-preference";

const captured = vi.hoisted(() => {
  return {
    options: undefined as
      | {
          readonly defaultValue: string;
          readonly resolveBridge: () =>
            | ShowcasePreferenceBridge<string>
            | undefined;
        }
      | undefined,
  };
});

vi.mock("../src/lib/showcase-preference", () => {
  return {
    default: {
      useShowcasePreference: (
        options: Readonly<{
          readonly defaultValue: string;
          readonly resolveBridge: () =>
            | ShowcasePreferenceBridge<string>
            | undefined;
        }>,
      ): readonly [() => string, (value: string) => void] => {
        captured.options = options;
        return [() => options.defaultValue, () => undefined];
      },
    },
  };
});
vi.mock("solid-js", () => {
  return {
    createEffect: (
      source: () => unknown,
      effect: (value: unknown) => unknown,
    ): unknown => {
      return effect(source());
    },
    createMemo: <Value>(factory: () => Value): (() => Value) => {
      return factory;
    },
  };
});
vi.mock("@solidjs/router", () => {
  return {
    useLocation: () => ({
      hash: "",
      pathname: "/catalog/all-notes",
      search: "",
    }),
    useNavigate: () => vi.fn(),
  };
});

import catalogLayoutModule from "../src/lib/catalog-layout";
import lastVisitedRouteModule from "../src/lib/last-visited-route";
import photoSizeModule from "../src/lib/photo-size";

describe("desktop bridge fallbacks outside a window", () => {
  test("photo size and catalog layout resolve no bridge when window is undefined", () => {
    expect.hasAssertions();
    expect(typeof window).toBe("undefined");
    photoSizeModule.usePhotoSize();
    const photoBridge = captured.options?.resolveBridge();
    expect(photoBridge).toBeUndefined();
    catalogLayoutModule.useCatalogLayout();
    const layoutBridge = captured.options?.resolveBridge();
    expect(layoutBridge).toBeUndefined();
  });

  test("visited-route syncing resolves no desktop bridge when window is undefined", () => {
    expect.hasAssertions();
    expect(lastVisitedRouteModule.LastVisitedRouteSync).toBeTypeOf("function");
    expect(() => lastVisitedRouteModule.LastVisitedRouteSync()).not.toThrow();
    expect(lastVisitedRouteModule.readStoredLastVisitedRoute()).toBeUndefined();
  });
});
