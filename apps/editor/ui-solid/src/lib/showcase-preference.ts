/* oxlint-disable eslint/max-lines-per-function, eslint/max-params, typescript/consistent-return, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/try-complexity -- Shared preference controller mirrors the desktop hydration lifecycle, cleanup closure, and option callbacks. */
import { type Accessor, createEffect, createSignal, onSettled } from "solid-js";

interface ShowcasePreferenceBridge<Value extends string> {
  readonly read: () => Promise<string | undefined>;
  readonly write: (value: Value) => Promise<void>;
}

interface ShowcasePreferenceOptions<Value extends string> {
  readonly defaultValue: Value;
  readonly normalize: (value?: unknown) => Value;
  readonly resolveBridge: () => ShowcasePreferenceBridge<Value> | undefined;
  readonly storageKey: string;
}

interface ShowcasePreferenceReferences<Value extends string> {
  readonly currentReference: LockedReferenceObject<Value>;
  readonly desktopReadyReference: LockedReferenceObject<boolean>;
  readonly initialReference: LockedReferenceObject<Value>;
}

const readStoredPreference = function readStoredPreference<
    Value extends string,
  >(options: Readonly<ShowcasePreferenceOptions<Value>>): Value {
    if (typeof window === "undefined") {
      return options.defaultValue;
    }
    return options.normalize(localStorage.getItem(options.storageKey));
  },
  writeStoredPreference = function writeStoredPreference<Value extends string>(
    options: Readonly<ShowcasePreferenceOptions<Value>>,
    value: Value,
  ): void {
    if (typeof window === "undefined") {
      return;
    }
    localStorage.setItem(options.storageKey, options.normalize(value));
  },
  persistToBridge = async function persistToBridge<Value extends string>(
    bridge: Readonly<ShowcasePreferenceBridge<Value>>,
    value: Value,
  ): Promise<void> {
    try {
      await bridge.write(value);
    } catch {
      // A missing bridge or failed write leaves the stored value unchanged.
    }
  },
  hydratedValue = function hydratedValue<Value extends string>(
    value: string | undefined,
    references: Readonly<ShowcasePreferenceReferences<Value>>,
    options: Readonly<ShowcasePreferenceOptions<Value>>,
  ): Value | undefined {
    if (value === undefined) {
      return undefined;
    }
    const normalized = options.normalize(value);
    if (
      references.currentReference.current ===
        references.initialReference.current &&
      normalized !== references.currentReference.current
    ) {
      return normalized;
    }
    return undefined;
  },
  hydrateFromBridge = function hydrateFromBridge<Value extends string>(
    bridge: Readonly<ShowcasePreferenceBridge<Value>>,
    references: Readonly<ShowcasePreferenceReferences<Value>>,
    setValue: (next: Value) => void,
    options: Readonly<ShowcasePreferenceOptions<Value>>,
  ): () => void {
    const cancellation = { cancelled: false };
    void (async (): Promise<void> => {
      try {
        const value = await bridge.read();
        if (!cancellation.cancelled) {
          const next = hydratedValue(value, references, options);
          if (next !== undefined) {
            setValue(next);
          }
        }
      } catch {
        // A missing bridge or failed read leaves the local value in place.
      } finally {
        if (!cancellation.cancelled) {
          references.desktopReadyReference.current = true;
        }
      }
    })();
    return (): void => {
      cancellation.cancelled = true;
    };
  },
  useShowcasePreference = function useShowcasePreference<Value extends string>(
    options: Readonly<ShowcasePreferenceOptions<Value>>,
  ): readonly [
    Accessor<Value>,
    (value: Value | ((current: Value) => Value)) => void,
  ] {
    const initial = readStoredPreference(options),
      [value, setValue] = createSignal<Value>(() => initial),
      references: ShowcasePreferenceReferences<Value> = {
        currentReference: { current: initial },
        desktopReadyReference: { current: false },
        initialReference: { current: initial },
      };
    createEffect(
      () => value(),
      (currentValue: Value): void => {
        references.currentReference.current = currentValue;
        writeStoredPreference(options, currentValue);
        if (!references.desktopReadyReference.current) {
          return;
        }
        const bridge = options.resolveBridge();
        if (!bridge) {
          return;
        }
        void persistToBridge(bridge, currentValue);
      },
    );
    onSettled(() => {
      const bridge = options.resolveBridge();
      if (bridge) {
        return hydrateFromBridge(bridge, references, setValue, options);
      }
    });
    return [value, setValue] as const;
  },
  showcasePreferenceModule = { useShowcasePreference };

// eslint-disable-next-line import/no-named-export -- Shared preference bridge type rides beside the module default.
export type { ShowcasePreferenceBridge };

export default showcasePreferenceModule;
