/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Throws the errors gathered while running several callbacks as one
 * `AggregateError`, so one failure never stops the others from running.
 * Does nothing when there are none.
 *
 * @param errors - What the callbacks threw, in the order they ran.
 * @param message - The message of the `AggregateError`.
 * @throws AggregateError - Whose `errors` are `errors`, when there is one or more.
 *
 * @internal
 */
export function throwCollectedErrors(
	errors: readonly unknown[],
	message: string,
): void {
	if (!errors.length) {
		return;
	}

	throw new AggregateError(errors, message);
}
