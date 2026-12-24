# Tests

Run with `pnpm test` (Vitest) and `pnpm typecheck:tests`. Every test
imports from `src/index.ts` only, so the suite checks the public API, not
the internals.

## Behaviour (`*.test.ts`)

| File | Covers |
| :-- | :-- |
| `lifecycle.test.ts` | `defer`, `own`, `child`, teardown order, early runs, errors, `using`, the `signal` option |
| `async-lifecycle.test.ts` | Awaited teardown, the shared promise, rejections, `await using` |
| `events.test.ts` | `on`, `once`, `emit`, `clear`, payloads, delivery after destruction |
| `priority.test.ts` | Priority order, ties, invalid priorities; a seeded random test against a plain sorted list, with changes made during deliveries |
| `cancel.test.ts` | `event.cancel()`, `emit()` returning `false`, late cancels, nested deliveries, errors around a cancel |
| `patterns.test.ts` | `"*"` and `"name:*"`, merged order, payloads, cleanup; a seeded random test against a plain model |
| `regression.test.ts` | Bugs that were fixed once, kept so they stay fixed |

The random tests use a fixed linear congruential generator and fixed seeds,
so a failure prints its seed and step and can be replayed exactly.

## Types (`*.ts`, checked by the compiler)

| File | Covers |
| :-- | :-- |
| `types.ts` | What must compile, and what must not (`@ts-expect-error`): event names, payloads, async callbacks, priorities, patterns |
| `public-types.ts` | Exported types used the way a consumer would |
| `type-limitations.ts` | What TypeScript cannot reject (an explicit `any` return), recorded so it is a known limit and not a surprise |

A `@ts-expect-error` that no longer has an error fails the type check, so
these files prove both directions.
