/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
	Cleanup,
	RejectPromiseReturn,
} from "../types.js";
import type { Call } from "./list.js";
import type { ListenOptions } from "./options.js";
import { EventStore } from "./store.js";
import type {
	EventArguments,
	EventListener,
	EventPattern,
	PatternListener,
} from "./types.js";

/**
 * What `on()` and `once()` accept as an event: a name of the event map, or
 * a pattern that matches some (`"*"`, `"before:*"`, …).
 */
type EventOrPattern<TEvents extends object> =
	| keyof TEvents
	| EventPattern<TEvents>;

/**
 * The listener of a name or of a pattern.
 */
type ListenerOf<TEvents extends object, TType> =
	TType extends keyof TEvents
	? EventListener<TEvents[ TType ], TType>
	: TType extends string
		? PatternListener<TEvents, TType>
		: never;

/**
 * Typed, synchronous events shared by `Lifecycle` and `AsyncLifecycle`.
 * Delivery stops the moment the lifecycle is destroyed.
 */
export abstract class Eventful<TEvents extends object> {
	/** Created by the first listener, so a lifecycle without any costs nothing here. */
	#events: EventStore | undefined;

	/**
	 * Whether the lifecycle is destroyed: from then on, events are not
	 * delivered and listeners cannot be added.
	 */
	abstract get destroyed(): boolean;

	/**
	 * Calls `listener` on every `type` event until the returned cleanup runs
	 * or the lifecycle is destroyed.
	 *
	 * `type` may also be a pattern: `"*"` hears every event, and
	 * `"before:*"` every event whose name starts with `before:`. A pattern's
	 * listener always receives a payload (`undefined` for `void` events) and
	 * tells the events apart by `event.type`.
	 *
	 * @example
	 * ```ts
	 * lifecycle.on("before:*", (payload, event) => {
	 *   if (readOnly) event.cancel();
	 * });
	 * ```
	 */
	on<
		TType extends EventOrPattern<TEvents>,
		TListener extends ListenerOf<TEvents, TType>,
	>(
		type: TType,
		listener: TListener & RejectPromiseReturn<TListener>,
		options?: ListenOptions,
	): Cleanup {
		this.#assertActive();

		this.#events ??= new EventStore();

		return this.#events.on(type, listener as unknown as Call, options);
	}

	/**
	 * Calls `listener` on the next `type` event only. It is removed before it
	 * runs, so emitting the same event from inside it does not call it again.
	 */
	once<
		TType extends EventOrPattern<TEvents>,
		TListener extends ListenerOf<TEvents, TType>,
	>(
		type: TType,
		listener: TListener & RejectPromiseReturn<TListener>,
		options?: ListenOptions,
	): Cleanup {
		this.#assertActive();

		this.#events ??= new EventStore();

		return this.#events.once(type, listener as unknown as Call, options);
	}

	/**
	 * Calls the listeners of `type` and of the patterns that match it,
	 * highest priority first.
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

		const events = this.#events;

		if (!events) {
			return true;
		}

		const values = args as readonly unknown[];

		return events.emit(
			type,
			values[ 0 ],
			values.length > 0,
		);
	}

	/**
	 * Removes every listener of `type` (an event or a pattern), or of every
	 * event. Clearing a pattern removes the pattern's listeners, not those of
	 * the events it matches.
	 */
	clear(): void;
	clear<TType extends EventOrPattern<TEvents>>(type: TType): void;
	clear(type?: PropertyKey): void {
		this.#events?.clear(type);
	}

	/**
	 * Removes every listener: the first step of a lifecycle's teardown.
	 */
	protected clearListeners(): void {
		// Clearing marks every listener removed, which also stops a delivery
		// that is running right now.
		this.#events?.clear();
		this.#events = undefined;
	}

	#assertActive(): void {
		if (!this.destroyed) {
			return;
		}

		throw new Error("Cannot subscribe to a destroyed lifecycle.");
	}
}
