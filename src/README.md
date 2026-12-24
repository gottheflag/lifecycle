# Source

The package has one entry, `index.ts`. Each folder holds one
responsibility: `index.ts` re-exports it by name, `types.ts` and
`options.ts` hold its types and options, and every other file holds one
concept: a class, or the functions of one idea such as listener lists. Each folder has a README that explains its pieces.

| Folder | Responsibility | Public |
| :-- | :-- | :-- |
| [`lifecycle/`](./lifecycle/README.md) | `Lifecycle`: one synchronous lifetime | `Lifecycle`, `LifecycleOptions` |
| [`async/`](./async/README.md) | `AsyncLifecycle`: teardown that is awaited | `AsyncLifecycle` |
| [`events/`](./events/README.md) | Typed events: priorities, canceling, patterns | `Emission`, `ListenOptions` and the event types |
| [`cleanup/`](./cleanup/README.md) | Storing cleanup work, running each at most once | internal |
| [`signal/`](./signal/README.md) | Ending a lifetime with an `AbortSignal` | `LifecycleSignal` |
| [`errors/`](./errors/README.md) | Reporting every failure of a teardown or delivery | internal |
| `types.ts` | Types shared by all: `Cleanup`, `Destroyable`, `NoEvents`, … | most |

## How the parts depend on each other

```mermaid
flowchart TD
	index["index.ts (package entry)"]
	lifecycle["lifecycle/ Lifecycle"]
	async["async/ AsyncLifecycle"]
	events["events/ Eventful + EventStore"]
	cleanup["cleanup/ CleanupRegistry"]
	signal["signal/ watchSignal"]
	errors["errors/ throwCollectedErrors"]

	index --> lifecycle
	index --> async
	index --> events
	index --> signal
	lifecycle --> events
	lifecycle --> cleanup
	lifecycle --> signal
	lifecycle --> errors
	async --> events
	async --> cleanup
	async --> errors
	events --> errors
```

Both lifecycles extend `Eventful` for their events and keep their work in a
`CleanupRegistry`. Neither knows the other, and nothing below them knows
about lifecycles, so each piece can be read and tested alone.

## What the package relies on

| Feature | Standard | Used for |
| :-- | :-- | :-- |
| `Symbol.dispose`, `Symbol.asyncDispose` | ECMAScript Explicit Resource Management | `using` and `await using` |
| `AggregateError` | ECMAScript 2021 | every failure of a teardown or delivery in one error |
| `AbortSignal` (shape only) | WHATWG DOM Standard | `new Lifecycle({ signal })` |
| `Map` iteration order | ECMAScript 2015 | registration order of event names, when `clear()` removes them all |

Node.js 18.18.0 (2023-09-18) is the first 18.x release that defines
`Symbol.dispose` and `Symbol.asyncDispose`, which the classes use as method
names: hence `engines.node` in `package.json`. The declarations reference
TypeScript's `esnext.disposable` library, available from TypeScript 5.2.
The sections in [`lifecycle/`](./lifecycle/README.md#using) and
[`async/`](./async/README.md) give the details and the sources.
