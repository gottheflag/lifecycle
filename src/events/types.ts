/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One delivery of an event, handed to each listener after the payload.
 */
export interface Emission<TType extends PropertyKey = PropertyKey> {
	/**
	 * The event being delivered: useful to a listener of a pattern such as
	 * `"before:*"`, which hears several events.
	 */
	readonly type: TType;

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
export type EventListener<
	TPayload,
	TType extends PropertyKey = PropertyKey,
> = (
	...args: [ ...EventArguments<TPayload>, event: Emission<TType> ]
) => void;

/**
 * The patterns that match an event name: `"*"` for every event, and for
 * each `:` in a name, the part before it followed by `:*`. The name
 * `"before:session:format"` is matched by `"*"`, `"before:*"` and
 * `"before:session:*"`.
 */
export type EventPattern<TEvents extends object> =
	| "*"
	| PatternsOf<Extract<keyof TEvents, string>>;

type PatternsOf<TName extends string> =
	TName extends `${infer THead}:${infer TRest}`
	? `${THead}:*` | `${THead}:${PatternsOf<TRest>}`
	: never;

/**
 * The event names a pattern matches.
 */
export type EventsMatching<
	TEvents extends object,
	TPattern extends string,
> =
	TPattern extends "*"
	? keyof TEvents
	: TPattern extends `${infer TPrefix}*`
		? Extract<keyof TEvents, `${TPrefix}${string}`>
		: never;

/**
 * A listener of a pattern. It hears several events, so it always receives
 * a payload (`undefined` for `void` events) and reads `event.type` to tell
 * them apart.
 */
export type PatternListener<
	TEvents extends object,
	TPattern extends string,
> = (
	payload: PayloadOf<TEvents, EventsMatching<TEvents, TPattern>>,
	event: Emission<EventsMatching<TEvents, TPattern>>,
) => void;

type PayloadOf<TEvents extends object, TKey extends keyof TEvents> =
	TKey extends keyof TEvents
	? [ TEvents[ TKey ] ] extends [ void ]
		? undefined
		: TEvents[ TKey ]
	: never;
