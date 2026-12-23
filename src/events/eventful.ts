/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
	Cleanup,
	RejectPromiseReturn,
} from "../types.js";
import type { ListenOptions } from "./options.js";
import { EventStore } from "./store.js";
import type {
	EventArguments,
	EventListener,
} from "./types.js";

/**
 * Typed, synchronous events shared by `Lifecycle` and `AsyncLifecycle`.
 * Delivery stops the moment the lifecycle is destroyed.
 */
export abstract class Eventful<TEvents extends object> {
	readonly #events = new EventStore<TEvents>();

	abstract get destroyed(): boolean;

	/**
	 * Calls `listener` on every `type` event until the returned cleanup runs
	 * or the lifecycle is destroyed.
	 */
	on<
		TKey extends keyof TEvents,
		TListener extends EventListener<TEvents[ TKey ]>,
	>(
		type: TKey,
		listener: TListener & RejectPromiseReturn<TListener>,
		options?: ListenOptions,
	): Cleanup {
		this.#assertActive();

		return this.#events.on(type, listener, options);
	}

	/**
	 * Calls `listener` on the next `type` event only. It is removed before it
	 * runs, so emitting the same event from inside it does not call it again.
	 */
	once<
		TKey extends keyof TEvents,
		TListener extends EventListener<TEvents[ TKey ]>,
	>(
		type: TKey,
		listener: TListener & RejectPromiseReturn<TListener>,
		options?: ListenOptions,
	): Cleanup {
		this.#assertActive();

		return this.#events.once(type, listener, options);
	}

	/**
	 * Calls the listeners of `type`, highest priority first.
	 *
	 * Returns `false` when a listener canceled the event, so the work it
	 * announced can be skipped, and when the lifecycle is destroyed. A
	 * listener that throws does not stop the others; their errors are thrown
	 * together afterwards as an `AggregateError`.
	 *
	 * @example
	 * ```ts
	 * if (lifecycle.emit("save", file)) {
	 *   write(file);
	 * }
	 * ```
	 */
	emit<TKey extends keyof TEvents>(
		type: TKey,
		...args: EventArguments<TEvents[ TKey ]>
	): boolean {
		if (this.destroyed) {
			return false;
		}

		const values = args as readonly unknown[];

		return this.#events.emit(
			type,
			values[ 0 ] as TEvents[ TKey ],
			values.length > 0,
		);
	}

	/**
	 * Removes every listener of `type`, or of every event.
	 */
	clear(): void;
	clear<TKey extends keyof TEvents>(type: TKey): void;
	clear(type?: keyof TEvents): void {
		this.#events.clear(type);
	}

	protected clearListeners(): void {
		this.#events.clear();
	}

	#assertActive(): void {
		if (!this.destroyed) {
			return;
		}

		throw new Error("Cannot subscribe to a destroyed lifecycle.");
	}
}
