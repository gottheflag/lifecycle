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
- **`Lifecycle`** keeps its work in a `CleanupRegistry`. `own()` and
  `child()` are `defer()` with a cleanup that destroys the resource or the
  child.
- **`AsyncLifecycle`** keeps its work in the same registry and awaits it:
  cleanups one by one, and one promise for every `destroy()` call.

## Source layout

Each folder of `src/` holds one responsibility and has a README with its
pieces, a diagram of how they work, and references to the standards they
follow. Start with [`src/README.md`](https://github.com/gottheflag/lifecycle/blob/main/src/README.md).

```
src/
  index.ts           entry: the two classes and the public types
  types.ts           shared types: Cleanup, Destroyable, NoEvents, …
  lifecycle/         Lifecycle, LifecycleOptions
  async/             AsyncLifecycle
  events/            typed events
    eventful.ts        on, once, emit, clear
    store.ts           listeners by name or pattern, and delivery
    list.ts            ordered listener lists, safe to change mid-delivery
    patterns.ts        which patterns match a name
    merge.ts           one order across several lists
    priority.ts        reading { priority }
    emission.ts        the event a listener receives
    options.ts         ListenOptions
    types.ts           Emission, EventListener, EventPattern, …
  cleanup/           CleanupRegistry: work stored in order, run at most once
  signal/            watchSignal and LifecycleSignal
  errors/            failures thrown together as an AggregateError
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
  are the majority. Removing, and adding at the end of a priority's group,
  stay constant time on average however many listeners an event has.
- Nothing is allocated before it is needed: the store comes with the first
  listener, the `Map` of names with the second name, and the array of
  errors with the first error.

Patterns (`"*"`, `"before:*"`) are kept in the same map under their own
text. While no pattern has a listener, emitting looks up the event's own
list only. Otherwise it also looks up the patterns that match the name,
worked out once per name (for up to 1024 names), and walks a copy merged
by priority and order of registration: each list is already in that order,
so they are merged, not sorted.

Each emission creates one `Emission`. After a listener returns, the store
stops if the emission was canceled; when the delivery ends, the emission
is closed, so a late `cancel()` does nothing.

## Teardown

Cleanups are kept in a `CleanupRegistry`, a plain array in insertion order,
and run in reverse. Each entry runs at most once: running it early through the
function `defer()` returns takes it out, and a child that ends on its own
detaches its entry from the parent. Errors never stop the loop; they are
thrown together at the end. See [`src/cleanup/`](https://github.com/gottheflag/lifecycle/blob/main/src/cleanup/README.md)
and [`src/lifecycle/`](https://github.com/gottheflag/lifecycle/blob/main/src/lifecycle/README.md).
