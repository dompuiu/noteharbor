/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- Fake observer forwards test resize entries to the captured callback. */
export default class FakeResizeObserver {
  public static instances: FakeResizeObserver[] = [];
  public callback: ResizeObserverCallback;
  public observed: LockedElement[] = [];
  public disconnected = false;

  public constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }

  public observe(element: LockedElement): void {
    this.observed.push(element);
  }

  public unobserve(element: LockedElement): void {
    this.observed = this.observed.filter((entry) => entry !== element);
  }

  public disconnect(): void {
    this.disconnected = true;
  }

  public notify(): void {
    this.callback([], this);
  }

  public notifyEntries(
    entries: readonly {
      readonly borderBoxSize?: readonly {
        readonly blockSize: number;
        readonly inlineSize: number;
      }[];
      readonly contentRect: { readonly height: number; readonly width: number };
      readonly target: Element;
    }[],
  ): void {
    this.callback(entries as unknown as ResizeObserverEntry[], this);
  }
}
