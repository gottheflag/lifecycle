# Async teardown

`AsyncLifecycle` has the API of `Lifecycle`, with teardown that can be
awaited:

```ts
import { AsyncLifecycle } from "@gottheflag/lifecycle";

const session = new AsyncLifecycle();

session.defer(async () => {
	await database.close();
});

session.own(worker); // destroy() may return a promise

await session.destroy();
```

- Cleanups are awaited one after another, in reverse order of registration.
- `destroy()` returns the same promise to every caller, also when a cleanup
  calls it again, and the promise settles after all cleanup work.
- Registering `defer`, `own` or `child` on a destroyed `AsyncLifecycle`
  throws, because async work cannot be finished at registration time.
- Events are the same synchronous [events](./events.md) as on `Lifecycle`,
  with priorities and canceling.

## `await using`

```ts
async function importFile(path: string): Promise<void> {
	await using scope = new AsyncLifecycle();

	const file = scope.own(await open(path));
	// …
} // destroyed and awaited here
```
