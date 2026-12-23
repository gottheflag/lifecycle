# Changelog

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
