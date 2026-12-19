import { useState } from "react";

function sameDependencies(
  left: readonly unknown[],
  right: readonly unknown[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => Object.is(value, right[index]))
  );
}

// Bumps a render version whenever the named dependencies change, replacing an
// effect that mirrored them into state. Callers push the version into the
// dependencies of the measurement effect they want re-run.
export function useDependencyVersion(dependencies: readonly unknown[]): number {
  const [snapshot, setSnapshot] = useState(dependencies);
  const [version, setVersion] = useState(0);

  if (!sameDependencies(snapshot, dependencies)) {
    setSnapshot(dependencies);
    setVersion((current) => current + 1);
  }

  return version;
}
