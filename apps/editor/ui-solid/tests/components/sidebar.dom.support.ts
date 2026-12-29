import { vi } from "vitest";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: (format: string) => string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: LockedElement | null | undefined,
    x: number,
    y: number,
  ) => void;
}

const dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>> = {},
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  sidebarDomSupport = { dragEvent, makeDataTransfer };

export default sidebarDomSupport;
