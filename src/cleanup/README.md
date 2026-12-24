# Cleanup

Where both lifecycles keep their cleanup work. Internal: not exported from
the package.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `registry.ts` | `CleanupRegistry` | Stores work in order, hands each piece out at most once, empties in reverse for teardown. |
| `types.ts` | `CleanupEntry` | One stored piece of work and its `active` flag. |

The registry stores work and hands it out; it never runs it. `Lifecycle`
calls what it gets, `AsyncLifecycle` awaits it, so one registry serves
both.

## An entry's life

```mermaid
stateDiagram-v2
	[*] --> Active: add(cleanup)
	Active --> Taken: take(entry), the work is returned to run
	Active --> Detached: detach(entry), never runs
	Taken --> [*]
	Detached --> [*]
	note right of Active
		drain() empties the registry for teardown,
		but entries stay active: teardown still
		takes each one, and skips those already
		taken or detached.
	end note
```

| Operation | Used by | Effect |
| :-- | :-- | :-- |
| `add(cleanup)` | `defer`, `own`, `child` | Stores the work after everything before it. |
| `take(entry)` | the early-run function, teardown | Returns the work and deactivates it; returns nothing the second time. |
| `detach(entry)` | a child destroyed first | Deactivates without running. |
| `drain()` | `destroy()` | Empties the registry; returns the entries last first. |

## Why it works this way

- **At most once.** `active` turns `false` the moment an entry is taken or
  detached, and every path that could run the work checks it. So a cleanup
  that runs another one early during teardown cannot make it run twice.
- **Reverse order.** Teardown runs the newest work first, because it may
  depend on what was set up before it. This is the order `using`
  declarations dispose in (see [lifecycle](../lifecycle/README.md#using)).
- **Removal without searching.** Entries are kept in a `Set`, which iterates
  in insertion order, and adds and deletes in sublinear time on average as
  the ECMAScript specification requires. Running one cleanup early does not
  walk the others.

## References

- [MDN: `Set`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set)
- [MDN: disposal order of `using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using)
