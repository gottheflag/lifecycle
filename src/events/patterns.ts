/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Whether `type` is a pattern: `"*"`, or text that ends in `":*"`.
 *
 * @internal
 */
export function isPattern(type: PropertyKey): type is string {
	return typeof type === "string" && (type === "*" || type.endsWith(":*"));
}

/**
 * The patterns that match an event name, most specific first. Each `:` in
 * the name gives one: `"before:session:format"` is matched by
 * `"before:session:*"`, `"before:*"` and `"*"`. A `:` at the very start
 * gives none.
 *
 * @internal
 */
export function patternsOf(type: string): readonly string[] {
	const patterns: string[] = [];

	let end = type.lastIndexOf(":");

	while (end > 0) {
		patterns.push(`${type.slice(0, end)}:*`);
		end = type.lastIndexOf(":", end - 1);
	}

	patterns.push("*");

	return patterns;
}
