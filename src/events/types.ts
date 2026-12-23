/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One delivery of an event, handed to each listener after the payload.
 */
export interface Emission {
	/**
	 * Whether a listener canceled this delivery.
	 */
	readonly canceled: boolean;

	/**
	 * Stops the delivery: listeners after this one are not called, and
	 * `emit()` returns `false` so the emitter can skip the work the event
	 * announced. Calling it after the delivery ended does nothing.
	 */
	cancel(): void;
}

/**
 * The arguments `emit()` takes after the event name: none for a `void`
 * event, the payload otherwise.
 */
export type EventArguments<TPayload> =
	[ TPayload ] extends [ void ]
	? []
	: [ payload: TPayload ];

/**
 * A listener: the payload (when the event has one), then the emission.
 */
export type EventListener<TPayload> = (
	...args: [ ...EventArguments<TPayload>, event: Emission ]
) => void;
