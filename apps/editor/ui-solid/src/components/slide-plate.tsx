/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/no-ternary, typescript/prefer-readonly-parameter-types -- Slide plate owns thumbnail, deferred full preview, and failure state. */
import { Show, createMemo, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";

interface SlidePlateProperties {
  readonly alt: string;
  readonly failed?: boolean;
  readonly fileName?: string;
  readonly holdFull?: boolean;
  readonly noteId: number;
  readonly onError: () => void;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface PlateFullState {
  readonly fullLoaded: boolean;
  readonly fullKey: string | undefined;
  readonly fullSrc: string | undefined;
  readonly showFull: boolean;
}

const resolveFullSource = function resolveFullSource(
    source: string | undefined,
    thumb: string | undefined,
  ): string | undefined {
    if (source !== undefined && source.length > 0 && source !== thumb) {
      return source;
    }
    return undefined;
  },
  resolvePlateFullState = function resolvePlateFullState(options: {
    readonly failedFullKey: string | undefined;
    readonly holdFull: boolean;
    readonly loadedFullKey: string | undefined;
    readonly noteId: number;
    readonly src: string | undefined;
    readonly thumb: string | undefined;
  }): PlateFullState {
    const fullSource = resolveFullSource(options.src, options.thumb),
      fullKey =
        fullSource === undefined
          ? undefined
          : `${String(options.noteId)}:${fullSource}`,
      fullLoaded = Boolean(fullKey) && options.loadedFullKey === fullKey,
      fullBroken = Boolean(fullKey) && options.failedFullKey === fullKey;
    return {
      fullKey,
      fullLoaded,
      fullSrc: fullSource,
      showFull:
        Boolean(fullSource) && !fullBroken && (fullLoaded || !options.holdFull),
    };
  },
  SlidePlateUnavailable = function SlidePlateUnavailable(properties: {
    readonly fileName: string | undefined;
  }): JSX.Element {
    return (
      <span class="slide-plate slide-plate--unavailable">
        <span class="slide-plate-unavailable-title">Image unavailable</span>
        <span class="slide-plate-unavailable-file">{properties.fileName}</span>
      </span>
    );
  },
  SlidePlateImage = function SlidePlateImage(
    properties: SlidePlateProperties,
  ): JSX.Element {
    const [loadedFullKey, setLoadedFullKey] = createSignal<
        string | undefined
      >(),
      [failedFullKey, setFailedFullKey] = createSignal<string | undefined>(),
      fullState = createMemo(() => {
        return resolvePlateFullState({
          failedFullKey: failedFullKey(),
          holdFull: properties.holdFull ?? false,
          loadedFullKey: loadedFullKey(),
          noteId: properties.noteId,
          src: properties.src,
          thumb: properties.thumb,
        });
      });
    return (
      <span class="slide-plate">
        <img
          alt={properties.alt}
          class="slide-plate-thumb"
          decoding="async"
          onError={(): void => {
            properties.onError();
          }}
          src={properties.thumb ?? undefined}
        />
        <Show when={fullState().showFull}>
          <Show keyed when={fullState().fullKey}>
            {(fullKey) => {
              return (
                <img
                  alt=""
                  aria-hidden="true"
                  class={[
                    "slide-plate-full",
                    { "slide-plate-full--loaded": fullState().fullLoaded },
                  ]}
                  decoding="async"
                  fetchpriority="low"
                  onError={(): void => {
                    setFailedFullKey(fullKey);
                  }}
                  onLoad={(): void => {
                    setLoadedFullKey(fullKey);
                  }}
                  src={fullState().fullSrc}
                />
              );
            }}
          </Show>
          <Show when={!fullState().fullLoaded}>
            <span aria-hidden="true" class="image-loading-spinner" />
          </Show>
        </Show>
      </span>
    );
  },
  SlidePlate = function SlidePlate(
    properties: SlidePlateProperties,
  ): JSX.Element {
    return (
      <Show
        when={properties.failed !== true}
        fallback={<SlidePlateUnavailable fileName={properties.fileName} />}
      >
        <SlidePlateImage
          alt={properties.alt}
          failed={properties.failed}
          fileName={properties.fileName}
          holdFull={properties.holdFull}
          noteId={properties.noteId}
          onError={properties.onError}
          src={properties.src}
          thumb={properties.thumb}
        />
      </Show>
    );
  };

export default SlidePlate;
