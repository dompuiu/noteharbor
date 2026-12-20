import { useState } from "react";

let sameDependencies = function sameDependencies(
  left: readonly unknown[],
  right: readonly unknown[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => Object.is(value, right[index]))
  );
};

// Bumps a render version whenever the named dependencies change, replacing an
// Effect that mirrored them into state. Callers push the version into the
// Dependencies of the measurement effect they want re-run.
const useDependencyVersion = function useDependencyVersion(
  dependencies: readonly unknown[],
): number {
  const [snapshot, setSnapshot] = useState(dependencies),
    [version, setVersion] = useState(0);

  if (!sameDependencies(snapshot, dependencies)) {
    setSnapshot(dependencies);
    setVersion((current) => current + 1);
  }

  return version;
};

export default useDependencyVersion;
