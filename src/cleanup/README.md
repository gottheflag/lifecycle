# Cleanup

Where both lifecycles keep their cleanup work. Internal: not exported from
the package.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `registry.ts` | `CleanupRegistry` | Stores work in order, hands each piece out at most once, empties in reverse for teardown. |
| `types.ts` | `CleanupEntry` | One stored piece of work, its `active` flag, and whether it is still in the registry's array. |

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
		drain() empties the registry for teardown
		and returns the active entries, last first.
		They stay active: teardown still takes
		each one, and skips any that another
		cleanup ran early meanwhile.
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
- **Removal without searching.** Entries are kept in a plain array, in
  order of registration. Running one early only marks it and counts it; the
  array is rebuilt without the marked entries once they are the majority.
  So adding and running early stay constant time on average, and no
  cleanup run early ever walks the others.
- **Small.** The array is made by the first `add()`, sized for one entry. A
  lifecycle that never defers anything has no array at all, and a few
  entries cost a few words each. A `Set`, used up to 0.2.0, costs about
  160 bytes even when empty.
- **Teardown is not counted.** `drain()` marks every entry as no longer in
  the array, so taking them during teardown does not touch the counts of a
  registry that was already emptied.

## References

- [MDN: disposal order of `using`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using)
