import {
	describe,
	expect,
	it,
} from "vitest";

import { Lifecycle } from "../src/index.js";

type Events = {
	ready: void;
	message: string;
};

describe("listener priority", () => {
	it("calls higher priorities first", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("ready", () => {
			calls.push("low");
		}, { priority: -5 });

		lifecycle.on("ready", () => {
			calls.push("default");
		});

		lifecycle.on("ready", () => {
			calls.push("high");
		}, { priority: 10 });

		lifecycle.emit("ready");

		expect(calls).toEqual([
			"high",
			"default",
			"low",
		]);
	});

	it("keeps the order of registration within one priority", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: number[] = [];

		for (const index of [ 1, 2, 3 ]) {
			lifecycle.on("ready", () => {
				calls.push(index);
			}, { priority: 1 });
		}

		lifecycle.on("ready", () => {
			calls.push(0);
		}, { priority: 2 });

		lifecycle.emit("ready");

		expect(calls).toEqual([
			0,
			1,
			2,
			3,
		]);
	});

	it("applies to once listeners", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("message", (text) => {
			calls.push(`on ${text}`);
		});

		lifecycle.once("message", (text) => {
			calls.push(`once ${text}`);
		}, { priority: 1 });

		lifecycle.emit("message", "a");
		lifecycle.emit("message", "b");

		expect(calls).toEqual([
			"once a",
			"on a",
			"on b",
		]);
	});

	it("waits until the next emission for a listener added meanwhile", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];
		let added = false;

		lifecycle.on("ready", () => {
			calls.push("first");

			if (added) {
				return;
			}

			added = true;

			lifecycle.on("ready", () => {
				calls.push("late");
			}, { priority: -1 });
		});

		lifecycle.emit("ready");
		lifecycle.emit("ready");

		expect(calls).toEqual([
			"first",
			"first",
			"late",
		]);
	});

	it("skips a listener removed by an earlier one in the same emission", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("ready", () => {
			calls.push("first");
			offSecond();
		}, { priority: 1 });

		const offSecond = lifecycle.on("ready", () => {
			calls.push("second");
		});

		lifecycle.emit("ready");

		expect(calls).toEqual([
			"first",
		]);
	});

	it("rejects a priority that is not a finite number", () => {
		const lifecycle = new Lifecycle<Events>();

		for (const priority of [ Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY ]) {
			expect(() => {
				lifecycle.on("ready", () => { }, { priority });
			}).toThrow(RangeError);

			expect(() => {
				lifecycle.once("ready", () => { }, { priority });
			}).toThrow(RangeError);
		}

		expect(lifecycle.emit("ready")).toBe(true);
	});

	it("matches a plain sorted list through random changes, also during emission", () => {
		for (const seed of [ 1, 7, 42, 2026 ]) {
			let state = seed;

			const random = (limit: number): number => {
				state = (state * 1103515245 + 12345) % 2147483648;

				return state % limit;
			};

			type Model = {
				id: number;
				priority: number;
				off: () => void;
			};

			const lifecycle = new Lifecycle<Events>();
			let model: Model[] = [];
			let next = 0;
			let emitting = false;
			let calls: number[] = [];
			let skipped = new Set<number>();

			const remove = (): void => {
				const target = model[ random(model.length || 1) ];

				if (!target) {
					return;
				}

				target.off();
				model = model.filter((entry) => entry !== target);

				// Removed before its turn in this emission: it must be skipped.
				if (emitting && !calls.includes(target.id)) {
					skipped.add(target.id);
				}
			};

			const add = (): void => {
				const id = next++;
				const priority = random(5) - 2;

				const off = lifecycle.on("ready", () => {
					calls.push(id);

					const change = random(6);

					if (change === 0 && model.length < 30) {
						add();
					} else if (change === 1) {
						remove();
					}
				}, { priority });

				model.push({ id, priority, off });
			};

			for (let step = 0; step < 400; step++) {
				const choice = random(3);

				if (choice === 0) {
					add();
				} else if (choice === 1) {
					remove();
				} else {
					// Listeners added during the emission wait for the next one.
					const expected = [ ...model ]
						.sort((a, b) => b.priority - a.priority || a.id - b.id)
						.map((entry) => entry.id);

					calls = [];
					skipped = new Set();
					emitting = true;
					lifecycle.emit("ready");
					emitting = false;

					expect(calls, `seed ${seed}, step ${step}`).toEqual(
						expected.filter((id) => !skipped.has(id)),
					);
				}
			}
		}
	});

	it("removes a listener of any priority with its cleanup", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		const offHigh = lifecycle.on("ready", () => {
			calls.push("high");
		}, { priority: 3 });

		lifecycle.on("ready", () => {
			calls.push("low");
		}, { priority: -3 });

		offHigh();
		offHigh();
		lifecycle.emit("ready");

		expect(calls).toEqual([
			"low",
		]);
	});
});
