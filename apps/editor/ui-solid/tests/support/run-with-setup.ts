type Cleanup = () => void;
type RegisterCleanup = (cleanup: Cleanup) => void;

const runWithSetup = async function runWithSetup(
  setup: (registerCleanup: RegisterCleanup) => void | Promise<void>,
  run: () => void | Promise<void>,
): Promise<void> {
  const cleanups: Cleanup[] = [];

  try {
    await setup((cleanup) => {
      cleanups.push(cleanup);
    });
    await Promise.resolve(run());
  } finally {
    for (const cleanup of cleanups) {
      cleanup();
    }
  }
};

export default runWithSetup;
