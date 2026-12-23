# Ownership

A `Lifecycle` owns three kinds of things, and `destroy()` ends them all.

## Cleanup work: `defer()`

```ts
const off = lifecycle.defer(() => clearInterval(timer));

off(); // runs it now; destroy() will not run it again
```

The returned function runs the cleanup early, exactly once. A cleanup
registered on a destroyed lifecycle runs at once. Async cleanups are
rejected at compile time: their teardown would not be awaited, so they
belong to [`AsyncLifecycle`](./async.md).

## Resources: `own()`

```ts
const socket = lifecycle.own(new Socket(url));
```

`own()` takes anything with a synchronous `destroy()`, returns it
unchanged, and destroys it with the lifecycle.

## Children: `child()`

```ts
const app = new Lifecycle();
const tab = app.child<TabEvents>();

tab.destroy(); // ends the tab alone, and detaches it from app
app.destroy(); // ends app and every child still alive
```

A child has its own event map: events never pass between parent and
child.

## Abort signals

```ts
const controller = new AbortController();
const request = new Lifecycle({ signal: controller.signal });

controller.abort(); // destroys request
```

A signal that has already aborted destroys the lifecycle at once. Any
object shaped like an `AbortSignal` works (`LifecycleSignal`).

## Teardown

`destroy()` runs once; later calls do nothing.

1. `destroyed` becomes `true` and events stop being delivered.
2. The lifecycle detaches from its parent.
3. Every listener is removed.
4. Cleanups, owned resources and children end in reverse order of
   registration.

Every cleanup is attempted even when an earlier one throws; the errors are
thrown afterwards as one `AggregateError`. Registering anything on a
destroyed lifecycle does not keep it: `on` and `once` throw, `defer` runs
the cleanup at once, `own` destroys the resource at once, and `child`
returns a destroyed child.
