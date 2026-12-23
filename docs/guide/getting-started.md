# Getting started

```sh
pnpm add @gottheflag/lifecycle
```

## A first lifecycle

Make one lifecycle for each thing that comes and goes (a panel, a plugin,
a connection), and register on it everything that thing starts:

```ts
import { Lifecycle } from "@gottheflag/lifecycle";

const panel = new Lifecycle();

const timer = setInterval(refresh, 1000);
panel.defer(() => clearInterval(timer));

const socket = panel.own(openSocket()); // anything with destroy()

window.addEventListener("resize", layout);
panel.defer(() => window.removeEventListener("resize", layout));
```

When the panel goes, one call ends all of it, last registered first:

```ts
panel.destroy();
```

## Events

Give the lifecycle an event map to get typed events. Listeners end with
the lifecycle too:

```ts
type Events = {
	open: void;
	save: string;
};

const editor = new Lifecycle<Events>();

editor.on("save", (name) => {
	console.log("saved", name);
});

editor.emit("open");
editor.emit("save", "notes.md");
```

Listeners can also run by priority and cancel an event: see
[events](./events.md).

## `using`

A lifecycle is `Disposable`, so a block can own one:

```ts
function measure(): void {
	using scope = new Lifecycle();

	scope.defer(() => console.log("done"));
	// …
} // destroyed here, even when the block throws
```

For teardown that must be awaited, use [`AsyncLifecycle`](./async.md).
