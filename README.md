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
- **Small and portable.** No dependencies, under 2 KB gzipped, ESM and
  CommonJS, `using` and `await using` support, any JavaScript runtime.

## What's inside

| Export | Highlights |
| :-- | :-- |
| [`Lifecycle`](./docs/guide/ownership.md) | `defer`, `own`, `child`, `destroy`, `using`, abort signals |
| [`AsyncLifecycle`](./docs/guide/async.md) | The same with awaited, sequential teardown and `await using` |
| [Events](./docs/guide/events.md) | `on`, `once`, `emit`, `clear`; priorities, canceling and patterns |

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
