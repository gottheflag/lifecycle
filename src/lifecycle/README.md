# Lifecycle

`Lifecycle` owns everything that exists for one synchronous lifetime, and
ends all of it with one `destroy()`.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `lifecycle.ts` | `Lifecycle` | Registers work, resources, children and listeners; ends them in order. |
| `options.ts` | `LifecycleOptions` | `signal`: end the lifetime when an `AbortSignal` aborts. |

It builds on [`cleanup/`](../cleanup/README.md) to store work,
[`events/`](../events/README.md) for its events,
[`signal/`](../signal/README.md) for `signal`, and
[`errors/`](../errors/README.md) to report failures.

## What it owns

| Method | Registers | On a destroyed lifecycle |
| :-- | :-- | :-- |
| `defer(fn)` | `fn`, run at teardown; returns a function that runs it early, once | runs `fn` at once |
| `own(resource)` | `resource.destroy()` | destroys it at once |
| `child()` | a child lifecycle, destroyed with this one | returns a destroyed child |
| `on()`, `once()` | a listener (see [events](../events/README.md)) | throws |

## Teardown

```mermaid
flowchart TD
	start["destroy()"] --> first{"already destroyed?"}
	first -- yes --> noop["return: nothing happens"]
	first -- no --> flag["destroyed = true: events stop"]
	flag --> parent["detach from the parent"]
	parent --> listeners["remove every listener"]
	listeners --> run["run cleanups, last registered first"]
	run --> each{"another cleanup?"}
	each -- yes --> once{"already ran early or detached?"}
	once -- yes --> each
	once -- no --> runIt["run it; keep its error, if any"]
	runIt --> each
	each -- no --> errors{"any errors?"}
	errors -- yes --> throw["throw AggregateError"]
	errors -- no --> done["done"]
```

- **Reverse order.** What was set up last is torn down first, because it
  may depend on what came before. `using` declarations dispose in the same
  order.
- **Every cleanup runs.** One that throws does not stop the rest; all the
  errors are thrown together afterwards.
- **At most once.** Each cleanup runs once, whether early, at teardown, or
  never (a child destroyed first detaches itself). A cleanup that runs
  another early during teardown is safe: that one is then skipped.
- **Reentrant.** A cleanup that calls `destroy()` again gets the first
  call's outcome: nothing more happens.

## Parent and child

```mermaid
sequenceDiagram
	participant Parent
	participant Child
	Parent->>Child: child() registers "destroy the child"
	alt the child ends first
		Child->>Parent: detach its entry
		Note over Parent: the parent's teardown skips it
	else the parent ends first
		Parent->>Child: destroy()
		Child->>Parent: detach (already taken: no effect)
	end
```

A child has its own event map: events never pass between parent and child.

## `using`

`Lifecycle` implements `Disposable`: `[Symbol.dispose]()` calls `destroy()`,
so a block can own a lifecycle.

```ts
{
	using scope = new Lifecycle();

	scope.defer(() => console.log("done"));
} // destroyed here, also when the block throws
```

- **Standard.** `using` comes from the ECMAScript Explicit Resource
  Management proposal, which reached Stage 4 at TC39 on 28 May 2025.
- **TypeScript.** Supported since TypeScript 5.2 (24 August 2023), which
  also added the `Disposable` types this package's declarations reference.
- **Runtimes.** Native `using` ships in Chrome and Edge 134 (March 2025),
  Firefox 141 (July 2025) and Node.js 24.0.0 (May 2025); MDN lists it as
  Baseline 2026. Elsewhere, TypeScript or Babel compile `using` down to
  `try`/`finally`.
- **The symbol.** Calling `destroy()` needs no new syntax. Defining the
  `[Symbol.dispose]` method only needs the symbol, which Node.js has since
  18.18.0: the oldest version this package supports.
- **Errors.** When the block throws and `destroy()` throws too, the runtime
  throws a `SuppressedError` with both, as the standard defines.

## Limits

- Teardown is synchronous. Async cleanup is rejected at compile time:
  use [`AsyncLifecycle`](../async/README.md).
- `destroyed` turns `true` once and never back; a destroyed lifecycle
  cannot be reused.

## References

- [TC39: Explicit Resource Management](https://github.com/tc39/proposal-explicit-resource-management)
- [MDN: `using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using)
  and [`Symbol.dispose`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/dispose)
- [TypeScript 5.2 release notes](https://devblogs.microsoft.com/typescript/announcing-typescript-5-2/)
- [Node.js 18.18.0 release](https://github.com/nodejs/node/releases/tag/v18.18.0)
