# AsyncLifecycle

`AsyncLifecycle` is [`Lifecycle`](../lifecycle/README.md) for teardown that
has to be awaited: closing a database, flushing a file, stopping a worker.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `async-lifecycle.ts` | `AsyncLifecycle` | Same ownership as `Lifecycle`, with cleanups awaited one by one. |

## How it differs from `Lifecycle`

| | `Lifecycle` | `AsyncLifecycle` |
| :-- | :-- | :-- |
| Cleanup work | synchronous; async rejected at compile time | sync or async; each awaited |
| `destroy()` | returns when done | returns a promise, the same one to every caller |
| Registering after destruction | runs or destroys at once | throws: async work cannot finish at registration |
| `signal` option | yes | no |
| `using` | `using` (`Symbol.dispose`) | `await using` (`Symbol.asyncDispose`) |
| Events | synchronous | the same synchronous events |

## Teardown

```mermaid
sequenceDiagram
	participant Caller
	participant AL as AsyncLifecycle
	participant C2 as Cleanup 2 (last added)
	participant C1 as Cleanup 1

	Caller->>AL: destroy()
	AL->>AL: destroyed = true, detach, remove listeners
	AL-->>Caller: promise P (stored before any cleanup runs)
	AL->>C2: run and await
	C2-->>AL: settled (an error is kept)
	AL->>C1: run and await
	C1-->>AL: settled
	alt any cleanup failed
		AL-->>Caller: P rejects with AggregateError
	else
		AL-->>Caller: P resolves
	end
```

- **One promise.** The first call stores its promise before any cleanup
  runs (it waits one microtask first). A cleanup that calls `destroy()`
  again receives that same promise instead of starting a second teardown.
- **One at a time.** Cleanups run in sequence, last registered first, never
  in parallel: a later one may depend on an earlier one still being there.
- **Every cleanup runs.** A rejection or throw is kept, and the rest still
  run; the promise then rejects with all of them as an `AggregateError`.
- **At most once.** The same rules as `Lifecycle`: early runs and detached
  children are skipped at teardown.

## `await using`

```ts
async function importFile(path: string): Promise<void> {
	await using scope = new AsyncLifecycle();

	const file = scope.own(await open(path));
} // destroyed and awaited here
```

`[Symbol.asyncDispose]()` returns `destroy()`. `await using` is part of the
same ECMAScript proposal as `using` (Stage 4, May 2025) and shipped with it
in the same runtimes; see [`lifecycle/`](../lifecycle/README.md#using).
Promises returned by `[Symbol.dispose]()` are not awaited by `await using`,
which is why async teardown needs its own symbol and its own class.

## References

- [MDN: `await using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/await_using)
- [MDN: `Symbol.asyncDispose`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/asyncDispose)
- [TC39: Explicit Resource Management](https://github.com/tc39/proposal-explicit-resource-management)
