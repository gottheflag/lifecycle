# Lifecycle

**One owner for everything that lives as long as something else.** A
`Lifecycle` holds the cleanup work, resources, child lifecycles and typed
events of one lifetime, and ends all of them with one `destroy()`, in a
safe order, even when some of them fail.

```ts
import { Lifecycle } from "@gottheflag/lifecycle";

type Events = {
	save: string;
};

const panel = new Lifecycle<Events>();

const timer = setInterval(refresh, 1000);
panel.defer(() => clearInterval(timer));

panel.on("save", (name, event) => {
	if (name.endsWith(".lock")) {
		event.cancel(); // nobody after this listener hears of it
	}
}, { priority: 10 });

if (panel.emit("save", "notes.md")) {
	write("notes.md"); // no listener canceled the save
}

panel.destroy(); // the timer, listeners and children end together
```

## Why lifecycle

- **Nothing outlives its owner.** Cleanups, owned resources, children and
  listeners all end with `destroy()`, so a removed panel, plugin or
  connection cannot keep timers running or objects alive.
- **Safe teardown.** Cleanups run once, in reverse order of registration.
  A failing one never stops the others; their errors come back together as
  an `AggregateError`.
- **Events that can say no.** Listeners run by priority, and one can cancel
  an event before the work it announces happens. Patterns such as
  `"before:*"` hear many events with one listener.
- **Typed end to end.** Event names and payloads are checked, and async
  callbacks are rejected where they would not be awaited.
- **Fast and light.** An emit to ten listeners takes less than half the
  time of Node.js `EventEmitter`, and an empty lifecycle weighs less than
  half of an empty `EventEmitter`. [See the numbers](#performance).
- **Small and portable.** No dependencies, about 2 KB minified and gzipped,
  ESM and CommonJS, `using` and `await using` support, any JavaScript
  runtime.

## What's inside

| Export | Highlights |
| :-- | :-- |
| [`Lifecycle`](./docs/guide/ownership.md) | `defer`, `own`, `child`, `destroy`, `using`, abort signals |
| [`AsyncLifecycle`](./docs/guide/async.md) | The same with awaited, sequential teardown and `await using` |
| [Events](./docs/guide/events.md) | `on`, `once`, `emit`, `clear`; priorities, canceling and patterns |

## Performance

Measured with `pnpm bench` on Node.js 22.23, Linux x64, a two-core cloud
machine. Each case runs in a fresh process, best of seven rounds. Lower is
better.

**One emit**

| Listeners | lifecycle | `EventEmitter` | `EventTarget` |
| :-- | --: | --: | --: |
| 0 | **1 ns** | 8 ns | 73 ns |
| 1 | **9 ns** | 8 ns | 96 ns |
| 10 | **34 ns** | 80 ns | 222 ns |
| 100 | **358 ns** | 579 ns | 1.61 µs |

With ten or more listeners, lifecycle delivers faster than `EventEmitter`,
while giving every listener a priority and the power to cancel, and
skipping listeners removed during the emit. With no listeners, an emit is
a single check.

**Lifetimes and listeners**

| Case | lifecycle | `EventEmitter` | `EventTarget` |
| :-- | --: | --: | --: |
| Add a listener, then remove it | **43 ns** | 61 ns | 103 ns |
| Create a lifecycle and destroy it | **25 ns** | | |
| Create, defer 5 cleanups, destroy | **130 ns** | | |
| Create a child and destroy it | **50 ns** | | |
| 10 listeners, the first cancels | **8 ns** | | |
| 3 listeners and 1 matching `before:*` pattern | **101 ns** | | |

Starting and ending a lifetime costs about as much as an emit to a few
listeners, so a lifecycle per panel, plugin, request or connection is
cheap.

**Memory kept per object**

| Object | lifecycle | `EventEmitter` | `EventTarget` |
| :-- | --: | --: | --: |
| Empty | **121 B** | 257 B | 433 B |
| With 1 listener | **370 B** | 258 B | 546 B |

Nothing is allocated before it is needed: no event storage until the first
listener, no cleanup storage until the first `defer()`.

**Compared with 0.2.0** (same machine, both builds minified, each case in a
fresh process)

| Case | 0.2.0 | 0.3.0 |
| :-- | --: | --: |
| Emit to 1 listener | 20 ns | **8 ns** |
| Emit to 10 listeners | 46 ns | **31 ns** |
| `once()`, then emit | 118 ns | **60 ns** |
| Create and destroy a lifecycle | 109 ns | **27 ns** |
| Create, defer 5 cleanups, destroy | 300 ns | **100 ns** |
| Create a child and destroy it | 174 ns | **54 ns** |
| Memory, empty lifecycle | 457 B | **121 B** |
| Memory, lifecycle with 1 listener | 738 B | **370 B** |
| Memory, child lifecycle | 692 B | **347 B** |

Numbers depend on the machine and the runtime; run `pnpm bench` to see
yours. How the script measures:
[`scripts/`](https://github.com/gottheflag/lifecycle/blob/main/scripts/README.md#why-benchmarkmjs-runs-each-case-alone).

## Install

```sh
pnpm add @gottheflag/lifecycle
```

Requires Node.js 18.18 or newer, or any modern browser, and TypeScript 5.2
or newer for TypeScript users. Start with the
[getting started guide](./docs/guide/getting-started.md), browse the
[documentation](./docs/README.md), or open the
[API reference](./docs/index.html) in a browser.

## License

[Apache-2.0](./LICENSE) © Got The Flag (GTF)
