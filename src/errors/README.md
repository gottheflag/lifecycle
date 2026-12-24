# Errors

How a teardown or an event delivery reports failures. Internal: not
exported from the package.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `collect.ts` | `throwCollectedErrors` | Throws the failures of several callbacks as one `AggregateError`, or nothing. |

## How it is used

```mermaid
flowchart LR
	run["run each callback"] --> fails{"it threw?"}
	fails -- yes --> keep["keep the error"]
	fails -- no --> next["next callback"]
	keep --> next
	next --> run
	run -- "all ran" --> any{"any kept?"}
	any -- yes --> agg["throw AggregateError(errors)"]
	any -- no --> ok["return normally"]
```

Used by `Lifecycle.destroy()` (cleanups), by `AsyncLifecycle.destroy()`
(through its promise) and by `emit()` (listeners). In each, one failure
never stops the others from running: a teardown that stopped at the first
error would leave the rest of the lifetime running.

## Why `AggregateError`

`AggregateError` represents several errors that are unrelated to each
other, in its `errors` array. It is part of ECMAScript 2021 and has been
available in every major browser since September 2020.

`SuppressedError`, from the Explicit Resource Management proposal, is for
the other case: an error raised while handling another one. The package
does not throw it itself; the runtime does, when a block owning a lifecycle
through `using` throws and `destroy()` throws too.

## References

- [MDN: `AggregateError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AggregateError)
- [MDN: `SuppressedError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SuppressedError)
