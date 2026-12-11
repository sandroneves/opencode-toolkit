export type Cleanup = () => void | Promise<void>
export type Setup<Context> = (context: Context) => Cleanup | void
export type AsyncSetup<Context> = (context: Context) => Cleanup | void | Promise<Cleanup | void>

function dispose(cleanups: Cleanup[]): Promise<void> {
  const errors: unknown[] = []
  const pending: Promise<void>[] = []

  for (const cleanup of cleanups.reverse()) {
    try {
      const result = cleanup()
      if (result) pending.push(Promise.resolve(result).catch((error) => {
        errors.push(error)
      }))
    } catch (error) {
      errors.push(error)
    }
  }

  return Promise.all(pending).then(() => {
    if (errors.length) throw new AggregateError(errors, "One or more setup cleanups failed")
  })
}

export function composeSetup<Context>(
  setups: readonly Setup<Context>[],
): Setup<Context> {
  return (context) => {
    const cleanups: Cleanup[] = []
    try {
      for (const setup of setups) {
        const cleanup = setup(context)
        if (cleanup) cleanups.push(cleanup)
      }
    } catch (error) {
      void dispose(cleanups).catch(() => {})
      throw error
    }

    return () => dispose(cleanups)
  }
}

export function composeAsyncSetup<Context>(
  setups: readonly AsyncSetup<Context>[],
): (context: Context) => Promise<Cleanup> {
  return async (context) => {
    const cleanups: Cleanup[] = []
    try {
      for (const setup of setups) {
        const cleanup = await setup(context)
        if (cleanup) cleanups.push(cleanup)
      }
    } catch (error) {
      await dispose(cleanups).catch(() => {})
      throw error
    }

    return () => dispose(cleanups)
  }
}
