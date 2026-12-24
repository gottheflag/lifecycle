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
import { watchSignal } from "../signal/index.js";
import type {
	Cleanup,
	Destroyable,
	NoEvents,
	RejectPromiseReturn,
	SyncDestroyable,
} from "../types.js";
import type { LifecycleOptions } from "./options.js";

/** What `defer()` returns on a destroyed lifecycle: the work already ran. */
const doNothing: Cleanup = () => { };

/**
 * Owns everything that exists for one synchronous lifetime: cleanup work,
 * destroyable resources, child lifecycles and event listeners. One call to
 * {@link Lifecycle.destroy} ends all of it.
 *
 * @typeParam TEvents - The event map: event names to payload types, with
 * `void` for events that carry none.
 *
 * @example
 * ```ts
 * const panel = new Lifecycle<{ save: string }>();
 *
 * panel.defer(() => clearInterval(timer));
 * panel.on("save", (name) => console.log(name));
 *
 * panel.destroy();
 * ```
 */
export class Lifecycle<
	TEvents extends object = NoEvents,
> extends Eventful<TEvents> implements Destroyable, Disposable {
	readonly #cleanups = new CleanupRegistry<Cleanup>();

	#destroyed = false;
	#detachParent: Cleanup | undefined;

	/**
	 * @param options - `signal` destroys the lifecycle when it aborts.
	 */
	constructor(options: LifecycleOptions = {}) {
		super();

		const { signal } = options;

		if (!signal) {
			return;
		}

		const stopWatching = watchSignal(signal, () => {
			this.destroy();
		});

		// Ending first, stop listening so the signal does not keep this alive.
		if (stopWatching) {
			this.defer(stopWatching);
		}
	}

	/**
	 * Whether destruction has started. Once `true`, it stays `true`.
	 */
	get destroyed(): boolean {
		return this.#destroyed;
	}

	/**
	 * Registers cleanup work to run when the lifecycle is destroyed.
	 *
	 * Returns a function that runs the work early, exactly once; after that,
	 * destroying does not run it again. On a destroyed lifecycle the work runs
	 * at once. Async work is rejected at compile time, because nothing would
	 * wait for it: use {@link AsyncLifecycle} instead.
	 */
	defer<TCleanup extends Cleanup>(
		cleanup: TCleanup & RejectPromiseReturn<TCleanup>,
	): Cleanup {
		if (this.#destroyed) {
			cleanup();

			return doNothing;
		}

		const entry = this.#cleanups.add(cleanup);

		return () => {
			this.#cleanups.take(entry)?.();
		};
	}

	/**
	 * Destroys `resource` with the lifecycle, and returns it unchanged. Its
	 * `destroy()` must be synchronous. On a destroyed lifecycle the resource
	 * is destroyed at once.
	 */
	own<TResource extends Destroyable>(
		resource: SyncDestroyable<TResource>,
	): TResource {
		this.defer(() => {
			resource.destroy();
		});

		return resource;
	}

	/**
	 * Creates a lifecycle that this one destroys, with its own event map:
	 * events never pass between parent and child. Destroying the child first
	 * detaches it from the parent. On a destroyed lifecycle the child is
	 * returned already destroyed.
	 */
	child<
		TChildEvents extends object = NoEvents,
	>(): Lifecycle<TChildEvents> {
		const child = new Lifecycle<TChildEvents>();

		if (this.#destroyed) {
			child.destroy();

			return child;
		}

		const entry: CleanupEntry<Cleanup> = this.#cleanups.add(() => {
			child.destroy();
		});

		child.#detachParent = () => {
			this.#cleanups.detach(entry);
		};

		return child;
	}

	/**
	 * Ends the lifetime. Only the first call does anything.
	 *
	 * 1. `destroyed` becomes `true`, so events stop being delivered.
	 * 2. The lifecycle detaches from its parent and removes every listener.
	 * 3. Cleanup work, owned resources and children end, last registered first.
	 *
	 * Every cleanup is attempted even when one throws.
	 *
	 * @throws AggregateError - With every error the cleanups threw.
	 */
	destroy(): void {
		if (this.#destroyed) {
			return;
		}

		this.#destroyed = true;

		this.#detachParent?.();
		this.#detachParent = undefined;

		this.clearListeners();

		// Made by the first error only: most teardowns have none.
		let errors: unknown[] | undefined;

		for (const entry of this.#cleanups.drain()) {
			try {
				this.#cleanups.take(entry)?.();
			} catch (error) {
				(errors ??= []).push(error);
			}
		}

		if (errors) {
			throwCollectedErrors(
				errors,
				"Errors occurred while destroying a lifecycle.",
			);
		}
	}

	/**
	 * Destroys the lifecycle: what a `using` declaration calls at the end of
	 * its block.
	 */
	[ Symbol.dispose ](): void {
		this.destroy();
	}
}
