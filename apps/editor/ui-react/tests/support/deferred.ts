const noop = function noop(): void {},
  deferred = function deferred<T>(): {
    promise: Promise<T>;
    reject: (error: unknown) => void;
    resolve: (value: T) => void;
  } {
    let resolve: (value: T) => void = noop,
      reject: (error: unknown) => void = noop;
    const promise = new Promise<T>((resource, rej) => {
      resolve = resource;
      reject = rej;
    });
    return { promise, reject, resolve };
  };

export default deferred;
