import type { JSX } from "@solidjs/web";

const RouteFallback = function RouteFallback(): JSX.Element {
  return (
    <section class="screen-stack narrow-stack">
      <div class="panel">
        <p class="muted">Loading…</p>
      </div>
    </section>
  );
};

export default RouteFallback;
