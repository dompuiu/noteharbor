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

  public unobserve(): void {}

  public disconnect(): void {
    this.disconnected = true;
  }

  public notify(): void {
    this.callback([], this);
  }
}
