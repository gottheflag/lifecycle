# Events

Events are typed by the map the lifecycle is created with. A `void` event
takes no payload:

```ts
type Events = {
	ready: void;
	save: string;
};

const lifecycle = new Lifecycle<Events>();

lifecycle.emit("ready");
lifecycle.emit("save", "notes.md");
```

Delivery is synchronous. Async listeners are rejected at compile time,
because `emit()` would not wait for them.

## Listening

```ts
const off = lifecycle.on("save", (name) => {
	console.log("saved", name);
});

lifecycle.once("ready", () => {
	console.log("called on the next ready only");
});

off();                    // removes the listener; calling it again does nothing
lifecycle.clear("save");  // removes every save listener
lifecycle.clear();        // removes every listener
```

A `once` listener is removed before it runs. A listener added while an
event is being delivered waits for the next emission; one removed meanwhile
is not called.

## Priority

```ts
lifecycle.on("save", format, { priority: 10 });
lifecycle.on("save", lint);                     // priority 0
lifecycle.on("save", log, { priority: -10 });
```

Higher priorities are called first, and listeners with the same priority in
the order they were added. A priority must be a finite number; anything else
throws a `RangeError`.

## Canceling

Every listener receives the emission after the payload. Calling
`cancel()` on it stops the delivery:

```ts
lifecycle.on("save", (name, event) => {
	if (!tests.passed) {
		event.cancel();
	}
}, { priority: 10 });
```

Listeners after the one that canceled are not called and never hear of the
event. `emit()` returns `false`, so the emitter can skip the work the event
announced:

```ts
if (lifecycle.emit("save", name)) {
	write(name);
}
```

For a `void` event the emission is the listener's only argument:

```ts
lifecycle.on("ready", (event) => {
	event.cancel();
});
```

- `event.canceled` tells whether this delivery was canceled.
- `cancel()` after the delivery ended does nothing, and the next emission
  starts uncanceled.
- `emit()` returns `true` when no listener canceled, including when nobody
  listens, and `false` on a destroyed lifecycle, which calls nobody.

## Errors

A listener that throws does not stop the others. After the delivery,
`emit()` throws every error together as an `AggregateError`. A cancel still
stops the listeners after it, and the errors of the listeners before it are
still thrown.
