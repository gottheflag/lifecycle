# Events

Typed, synchronous events, shared by `Lifecycle` and `AsyncLifecycle`:
listeners run by priority, can cancel an event, and can listen to patterns
such as `"before:*"`.

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `eventful.ts` | `Eventful`: `on`, `once`, `emit`, `clear` | The typed surface. Base class of both lifecycles; stops delivery once the lifecycle is destroyed. |
| `store.ts` | `EventStore` | Keeps the listeners and runs a delivery. Untyped, so the types stay in one place. |
| `list.ts` | Listener lists: `createList`, `insertEntry`, `forgetEntry` | Keeps each list ordered, and changes it without disturbing a delivery that is walking it. |
| `patterns.ts` | `isPattern`, `patternsOf` | Tells patterns from event names, and lists the patterns that match a name. |
| `merge.ts` | `mergeLists` | Joins an event's listeners with its patterns' listeners in one order. |
| `priority.ts` | `readPriority` | Reads and checks `{ priority }`. |
| `emission.ts` | `Delivery` | The `event` a listener receives: `type`, `canceled`, `cancel()`. |
| `options.ts` | `ListenOptions` | Options of `on()` and `once()`. |
| `types.ts` | `Emission`, `EventListener`, `EventPattern`, … | Public types, including the pattern types. |

## A delivery

```mermaid
sequenceDiagram
	participant Code as Any code holding the lifecycle
	participant Eventful
	participant Store as EventStore
	participant L1 as Listener (priority 10)
	participant L2 as Listener (priority 0)

	Code->>Eventful: on("save", L1, { priority: 10 })
	Eventful->>Store: insert by priority
	Eventful-->>Code: off()
	Code->>Eventful: emit("save", file)
	alt lifecycle destroyed
		Eventful-->>Code: false, nobody called
	else
		Eventful->>Store: emit(type, payload)
		Store->>L1: (file, event)
		L1->>L1: event.cancel()
		Note over Store,L2: canceled: L2 is not called
		Store-->>Eventful: false
		Eventful-->>Code: false, skip the save
	end
```

- **Who can listen:** anything holding the lifecycle, until it is
  destroyed. After that, `on()` and `once()` throw.
- **Who can emit:** anything holding the lifecycle. On a destroyed one,
  `emit()` calls nobody and returns `false`.
- **Who can cancel:** any listener, through `event.cancel()`, while the
  delivery runs. The listeners after it are not called and never hear of
  the event. Calling it after the delivery ended does nothing.
- **Stopping:** the function `on()` returns, `clear(type)`, `clear()`, or
  destroying the lifecycle.

## Order and changes during a delivery

Listeners run highest priority first, and equal priorities in the order
they were added. A delivery calls the listeners registered when it
started: one added meanwhile waits for the next delivery, and one removed
before its turn is not called. A `once` listener is removed just before it
runs.

This is the rule of the DOM Standard's event dispatch, which runs a clone
of the listener list (so "event listeners added after this point" are not
run) and skips listeners marked removed. Node.js `EventEmitter` differs: a
listener removed during `emit()` is still called in that emission.

| | lifecycle | DOM `EventTarget` | Node.js `EventEmitter` |
| :-- | :-- | :-- | :-- |
| Order | priority, then registration | registration | registration (`prependListener` puts one first) |
| Added during a delivery | waits for the next | waits for the next | not documented |
| Removed during a delivery | skipped | skipped | still called |
| Stop the rest | `event.cancel()` | `stopImmediatePropagation()` | none |
| Tell the emitter | `emit()` returns `false` | `dispatchEvent()` returns `false` when canceled | `emit()` returns whether there were listeners |
| Patterns | `"*"`, `"name:*"` | none | none |

The list is never copied for a delivery. A change made while a delivery
walks it copies the array first, and the delivery keeps walking the old
one. Removal only marks the entry; the array is compacted once removed
entries are the majority. Removing, and adding at the end of a priority's
group (the usual case), stay constant time on average; adding before lower
priorities shifts the entries after it.

## What a lifecycle pays for events

- **Nothing until the first listener.** `EventStore` is created by the
  first `on()` or `once()`. Emitting on a lifecycle that has no listeners
  checks one field.
- **No `Map` for one event name.** The first name's list sits in two fields
  of the store; a `Map` is made only for a second name. Most lifecycles
  listen to a single name, and a `Map` is the largest part of a small store.
- **Arrays sized for one.** A new list starts with an array holding just
  its first listener.
- **No error array per delivery.** The array that collects listener errors
  is made by the first error only.
- **Merging two lists, the usual case, uses two cursors.** More lists are
  merged two at a time.

## Patterns

```mermaid
flowchart LR
	emit["emit('before:session:format')"] --> own["listeners of before:session:format"]
	emit --> p1["listeners of before:session:*"]
	emit --> p2["listeners of before:*"]
	emit --> p3["listeners of *"]
	own & p1 & p2 & p3 --> merged["one order: priority, then registration"]
	merged --> calls["called one by one; any can cancel"]
```

- `"*"` matches every event. A name ending in `:*` matches every event
  whose name starts with the text before the `*`.
- A pattern's listener always receives a payload, `undefined` for `void`
  events, because it hears events of different shapes. `event.type` tells
  them apart.
- While no pattern has a listener, a delivery looks up its own list only.
  With pattern listeners, the patterns of a name are worked out once and
  kept for up to 1024 names (then the cache starts over, so names made on
  the fly, such as `file:${path}`, cannot grow it without end), and the
  lists are merged into a copy for the delivery.
- A name ending in `:*` is always a pattern, so no event can be named that
  way.
- Patterns are typed: `EventPattern<TEvents>` lists the patterns that match
  at least one event, and the listener's payload and `event.type` are those
  of the events matched.

There is no standard for event patterns: neither the DOM nor Node.js has
them. The syntax here is this package's own.

## Errors

A listener that throws does not stop the others. After the delivery,
`emit()` throws every error together as an `AggregateError` (see
[errors](../errors/README.md)). A cancel still stops the listeners after it,
and the errors of those before it are still thrown.

## Limits

- Delivery is synchronous. Async listeners are rejected at compile time,
  since nothing would wait for them; `any` slips past that check (see
  `tests/type-limitations.ts`).
- Events stay on the lifecycle that emits them: they never pass between a
  parent and its children.

## References

- [DOM Standard: dispatching events](https://dom.spec.whatwg.org/#concept-event-dispatch)
  and [inner invoke](https://dom.spec.whatwg.org/#concept-event-listener-inner-invoke)
- [Node.js: Events](https://nodejs.org/api/events.html)
- [MDN: `AggregateError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AggregateError)
