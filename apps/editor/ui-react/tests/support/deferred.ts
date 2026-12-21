const deferred = function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((resource, rej) => {
    resolve = resource;
    reject = rej;
  });
  return { promise, reject, resolve };
};

export default deferred;
