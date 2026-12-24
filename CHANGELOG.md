# Changelog

## 0.3.0

### Features

- **Listening to patterns.** `on()` and `once()` take a pattern as well as
  an event name. `"*"` hears every event, and a name ending in `:*` hears
  every event whose name starts with the part before the `*`: `"before:*"`
  hears `before:session:format` and `before:editor:focus`. Listeners of an
  event and of the patterns that match it run together by priority, then in
  order of registration, and any of them can cancel the event. A pattern's
  listener always receives a payload (`undefined` for `void` events).
- **`event.type`.** The emission names the event being delivered.
- New types: `EventPattern`, `EventsMatching` and `PatternListener`;
  `Emission` takes the event's name as a type parameter.

### Changes

- A name ending in `:*` is now a pattern, so no event can be named that way.
- The patterns worked out for each event name are kept for up to 1024 names,
  so names made on the fly cannot grow memory without end.

### Performance

Same behaviour, less work. Measured against 0.2.0 on the same machine:

- Creating and destroying a lifecycle: about 4× faster (109 → 27 ns); with
  5 cleanups, about 3× (300 → 100 ns); a child, about 3× (174 → 54 ns).
- Emitting: 1 listener about 2.5× faster (20 → 8 ns), 10 listeners about
  1.5× (46 → 31 ns). An emit to an event with a matching pattern merges two
  lists with two cursors.
- Memory: an empty lifecycle keeps 121 bytes instead of 457, one with a
  listener 370 instead of 738, a child 347 instead of 692.
- How: event storage is created by the first listener, the `Map` of event
  names by the second name, and the array of listener errors by the first
  error. Cleanups live in a plain array instead of a `Set`, and new arrays
  start sized for one entry.

### Project

- Sources split by responsibility: `cleanup/` (the registry both lifecycles
  share), `signal/`, `errors/`, and `events/` divided into lists,
  patterns, merging, priority and emission. Behaviour is unchanged.
- Every folder has a README: its pieces and why each exists, diagrams of
  how they work, limits, and references to the standards they follow.
- JSDoc on every exported class, function and member.
- `pnpm bench` (`scripts/benchmark.mjs`) times the built package against
  Node.js `EventEmitter` and `EventTarget`, each case in a fresh process. The
  README shows its results.

## 0.2.0

### Features

- **Listener priority.** `on()` and `once()` take `{ priority }`. Higher
  priorities are called first; equal priorities keep the order of
  registration. A priority that is not a finite number throws a
  `RangeError`.
- **Canceling events.** Listeners receive an `Emission` after the payload
  (as the only argument for `void` events). `event.cancel()` stops the
  delivery, so later listeners are not called, and `emit()` returns
  `false`.
- New types: `Emission` and `ListenOptions`.

### Changes

- `emit()` returns a `boolean`: `true` when no listener canceled the event,
  `false` when one did or the lifecycle is destroyed. It returned `void`
  before; code that only called it is unaffected, but a subclass that
  overrides `emit()` must now return a `boolean`.
- Adding and removing listeners is constant time however many listeners an
  event has, and emitting no longer copies the listener list.

### Project

- Sources follow the GTF layout: `events/`, `lifecycle/` and `async/`
  folders, with options and types in their own files.
- Markdown documentation: a new README, guides for getting started,
  ownership, events and async teardown, architecture and development notes.
- The API reference is built on `@gottheflag/ui`, with its styles copied into
  `docs/ui` by `pnpm docs:ui` and checked by `pnpm check:docs`.

## 0.1.0

First public release: `Lifecycle` and `AsyncLifecycle` with cleanup work,
owned resources, child lifecycles, typed synchronous events, abort signals,
and `using` / `await using`.
