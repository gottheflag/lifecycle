# Architecture

Lifecycle is a small ownership library: it knows nothing about the DOM,
timers or any framework. Applications build on it to make sure that what
one part of them starts ends with that part. In the GTF projects, Wode
gives each editor and each plugin a lifecycle, so removing a plugin removes
every listener, layer and timer it registered.

## One entry

The package has a single entry, `@gottheflag/lifecycle`, with two classes
and their types. It is small enough that subpaths would only add names to
learn.

```
Lifecycle       ─┐
                 ├─ extends Eventful: on, once, emit, clear
AsyncLifecycle  ─┘
```

- **`Eventful`** (internal base class) holds the typed events of one
  lifecycle in an `EventStore`, and stops delivery when its subclass says it
  is destroyed.
- **`Lifecycle`** keeps a set of cleanup entries. `own()` and `child()` are
  `defer()` with a cleanup that destroys the resource or the child.
- **`AsyncLifecycle`** is the same with promises: cleanups are awaited one
  by one, and one promise answers every `destroy()` call.

## Source layout

```
src/
  index.ts           entry: the two classes and the public types
  types.ts           shared types: Cleanup, Destroyable, NoEvents, …
  options.ts         LifecycleOptions and LifecycleSignal
  errors.ts          collecting errors into one AggregateError
  events/            typed events
    eventful.ts        on, once, emit, clear
    store.ts           listener lists by event, priority order
    emission.ts        the emission handed to listeners (cancel)
    options.ts         ListenOptions (priority)
    types.ts           Emission, EventArguments, EventListener
  lifecycle/         Lifecycle
  async/             AsyncLifecycle
```

## Events

Each event has a list of entries sorted by priority, highest first, with
equal priorities in order of registration. The list is built for the case
that matters most, emitting often:

- An emission walks the array it started with and copies nothing.
- A listener added or removed during an emission first copies the array,
  so the running emission is not disturbed: new listeners wait for the next
  one, removed ones are skipped by their `active` flag.
- Removal only marks the entry. The array is compacted once removed entries
  are the majority, so adding and removing stay constant time however many
  listeners an event has.

Each emission creates one `Emission`. After a listener returns, the store
stops if the emission was canceled; when the delivery ends, the emission
is closed, so a late `cancel()` does nothing.

## Teardown

Cleanups are kept in insertion order and run in reverse. Each entry runs at
most once: running it early through the function `defer()` returns removes
it, and a child that ends on its own detaches its entry from the parent.
Errors never stop the loop; they are thrown together at the end.
