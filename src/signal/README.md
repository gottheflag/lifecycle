# Signal

Ending a lifecycle with an `AbortSignal`:

```ts
const controller = new AbortController();
const request = new Lifecycle({ signal: controller.signal });

controller.abort(); // destroys request
```

## Pieces

| File | What it is | Why it exists |
| :-- | :-- | :-- |
| `watch.ts` | `watchSignal` | Calls back once when the signal aborts, and returns how to stop listening. |
| `types.ts` | `LifecycleSignal` | The part of `AbortSignal` the package uses, so any compatible object works. |

## How it works

```mermaid
flowchart TD
	start["new Lifecycle({ signal })"] --> aborted{"signal.aborted?"}
	aborted -- yes --> now["destroy() at once, inside the constructor"]
	aborted -- no --> listen["addEventListener('abort', ..., { once: true })"]
	listen --> defer["defer(removeEventListener)"]
	defer --> wait{"which ends first?"}
	wait -- "the signal aborts" --> destroy["destroy(); the deferred removal runs too"]
	wait -- "destroy() is called" --> remove["the deferred removal stops listening"]
```

- **Already aborted.** A signal fires `"abort"` at most once: the DOM
  Standard's "signal abort" steps return at once when the signal is already
  aborted. A listener added afterwards would never run, so the lifecycle
  checks `aborted` first and ends at once.
- **No leak either way.** When the lifecycle ends first, it removes its
  listener, so a long-lived signal does not keep the lifecycle reachable.
- **Shape, not class.** `LifecycleSignal` asks only for `aborted`,
  `addEventListener` and `removeEventListener`, so a signal from any realm
  or runtime fits, and a test can pass a plain object.

## Support

`AbortController` and `AbortSignal` are defined by the WHATWG DOM Standard
and are available in every current browser. In Node.js they are globals
since 15.0.0 and 14.17.0, stable since 15.4.0. Only `AsyncLifecycle` has no
`signal` option.

## References

- [DOM Standard: aborting ongoing activities](https://dom.spec.whatwg.org/#aborting-ongoing-activities)
- [MDN: `AbortSignal`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal)
- [Node.js: `AbortController`](https://nodejs.org/api/globals.html#class-abortcontroller)
