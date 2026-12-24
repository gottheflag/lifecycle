/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import {
	CleanupRegistry,
	type CleanupEntry,
} from "../cleanup/index.js";
import { throwCollectedErrors } from "../errors/index.js";
import { Eventful } from "../events/eventful.js";
import type {
	AsyncCleanup,
	AsyncDestroyable,
	Cleanup,
	NoEvents,
} from "../types.js";

/**
 * {@link Lifecycle} for teardown that has to be awaited: closing a
 * database, flushing a file, stopping a worker.
 *
 * Cleanup work is awaited one after another, last registered first. One
 * promise answers every call to {@link AsyncLifecycle.destroy}. Events are
 * the same synchronous events as on `Lifecycle`.
 *
 * @typeParam TEvents - The event map: event names to payload types, with
 * `void` for events that carry none.
 *
 * @example
 * ```ts
 * const session = new AsyncLifecycle();
 *
 * session.defer(async () => {
 *   await database.close();
 * });
 *
 * await session.destroy();
 * ```
 */
export class AsyncLifecycle<
	TEvents extends object = NoEvents,
> extends Eventful<TEvents> implements AsyncDestroyable, AsyncDisposable {
	readonly #cleanups = new CleanupRegistry<AsyncCleanup>();

	#destroyed = false;
	#destroying: Promise<void> | undefined;
	#detachParent: Cleanup | undefined;

	/**
	 * Whether destruction has started. Once `true`, it stays `true`.
	 */
	get destroyed(): boolean {
		return this.#destroyed;
	}

	/**
	 * Registers sync or async cleanup work to run when the lifecycle is
	 * destroyed, and returns a function that runs it early, exactly once.
	 *
	 * @throws Error - On a destroyed lifecycle: async work cannot be finished
	 * at the moment it is registered.
	 *
	 * @example
	 * ```ts
	 * lifecycle.defer(async () => {
	 *   await someAsyncOperation();
	 * });
	 * ```
	 */
	defer(cleanup: AsyncCleanup): AsyncCleanup {
		this.#assertActive("defer cleanup");

		const entry = this.#cleanups.add(cleanup);

		return async () => {
			await this.#cleanups.take(entry)?.();
		};
	}

	/**
	 * Destroys `resource` with the lifecycle, and returns it unchanged. Its
	 * `destroy()` may return a promise, which is awaited.
	 *
	 * @throws Error - On a destroyed lifecycle.
	 */
	own<TResource extends AsyncDestroyable>(resource: TResource): TResource {
		this.#assertActive("own a resource");

		this.defer(() => resource.destroy());

		return resource;
	}

	/**
	 * Creates an async lifecycle that this one destroys and awaits, with its
	 * own event map. Destroying the child first detaches it from the parent.
	 *
	 * @throws Error - On a destroyed lifecycle.
	 */
	child<
		TChildEvents extends object = NoEvents,
	>(): AsyncLifecycle<TChildEvents> {
		this.#assertActive("create a child lifecycle");

		const child = new AsyncLifecycle<TChildEvents>();
		const entry: CleanupEntry<AsyncCleanup> = this.#cleanups.add(() => child.destroy());

		child.#detachParent = () => {
			this.#cleanups.detach(entry);
		};

		return child;
	}

	/**
	 * Ends the lifetime and resolves once every cleanup has settled.
	 *
	 * Every call, also one made by a cleanup while teardown runs, gets the
	 * same promise. `destroyed` turns `true`, the lifecycle detaches from its
	 * parent and removes every listener synchronously, before the returned
	 * promise; the cleanups then run one after another, last registered
	 * first, each attempted even when another fails.
	 *
	 * @throws AggregateError - Through the promise, with every error the
	 * cleanups threw or rejected with.
	 */
	destroy(): Promise<void> {
		if (this.#destroying) {
			return this.#destroying;
		}

		this.#destroyed = true;

		this.#detachParent?.();
		this.#detachParent = undefined;

		this.clearListeners();

		this.#destroying = this.#runAll(this.#cleanups.drain());

		return this.#destroying;
	}

	/**
	 * Destroys the lifecycle: what an `await using` declaration calls and
	 * awaits at the end of its block.
	 */
	[ Symbol.asyncDispose ](): Promise<void> {
		return this.destroy();
	}

	async #runAll(entries: CleanupEntry<AsyncCleanup>[]): Promise<void> {
		// Let destroy() store its promise before any cleanup runs. A cleanup
		// that runs synchronously and calls destroy() again must find it, or it
		// would start a second teardown.
		await Promise.resolve();

		const errors: unknown[] = [];

		for (const entry of entries) {
			try {
				await this.#cleanups.take(entry)?.();
			} catch (error) {
				errors.push(error);
			}
		}

		throwCollectedErrors(
			errors,
			"Errors occurred while destroying an async lifecycle.",
		);
	}

	#assertActive(action: string): void {
		if (!this.#destroyed) {
			return;
		}

		throw new Error(`Cannot ${action} on a destroyed async lifecycle.`);
	}
}
