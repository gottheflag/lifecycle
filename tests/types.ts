import {
	AsyncLifecycle,
	Lifecycle,
	type AsyncCleanup,
	type AsyncDestroyable,
	type Cleanup,
	type Destroyable,
	type Emission,
	type EventListener,
	type EventPattern,
	type EventsMatching,
	type ListenOptions,
	type PatternListener,
} from "../src/index.js";

type Events = {
	ready: void;
	change: {
		from: number;
		to: number;
	};
	message: string;
};

type ChildEvents = {
	close: void;
};

const lifecycle = new Lifecycle<Events>();

const cleanup: Cleanup = lifecycle.defer(() => { });
const child: Lifecycle<ChildEvents> = lifecycle.child<ChildEvents>();
const disposable: Disposable = lifecycle;

const resource = lifecycle.own({
	name: "resource",
	destroy(): void { },
});

const destroyable: Destroyable = resource;
const name: string = resource.name;

const offChange: Cleanup = lifecycle.on("change", (change) => {
	const from: number = change.from;
	const to: number = change.to;

	void from;
	void to;
});

const readyListener: EventListener<void> = () => { };
const offReady: Cleanup = lifecycle.once("ready", readyListener);

lifecycle.emit("ready");
lifecycle.emit("message", "hello");
lifecycle.emit("change", {
	from: 1,
	to: 2,
});
lifecycle.clear("change");
lifecycle.clear();
child.emit("close");

const delivered: boolean = lifecycle.emit("ready");

lifecycle.on("ready", (event: Emission) => {
	const canceled: boolean = event.canceled;

	void canceled;
	event.cancel();
}, { priority: 1 });

lifecycle.on("message", (text, event) => {
	const value: string = text;

	void value;
	event.cancel();
});

lifecycle.once("change", (change, event) => {
	void change.from;
	void event;
}, { priority: -1 });

const listenOptions: ListenOptions = {};

lifecycle.on("ready", () => { }, listenOptions);

// @ts-expect-error a priority is a number
lifecycle.on("ready", () => { }, { priority: "high" });
// @ts-expect-error unknown option
lifecycle.on("ready", () => { }, { order: 1 });
// @ts-expect-error a void event's listener receives only the emission
lifecycle.on("ready", (event: Emission, extra: string) => {
	void event;
	void extra;
});

// @ts-expect-error unknown event
lifecycle.emit("missing");
// @ts-expect-error payload is required
lifecycle.emit("message");
// @ts-expect-error void events do not accept a payload
lifecycle.emit("ready", undefined);
// @ts-expect-error wrong payload
lifecycle.emit("message", 123);
// @ts-expect-error unknown event
lifecycle.on("missing", () => { });
// @ts-expect-error async listeners would be silently ignored by synchronous emit
lifecycle.on("ready", async () => { });
// @ts-expect-error async cleanup belongs to AsyncLifecycle
lifecycle.defer(async () => { });
// @ts-expect-error async resources belong to AsyncLifecycle
lifecycle.own({
	async destroy(): Promise<void> { },
});

const asyncLifecycle = new AsyncLifecycle<Events>();
const asyncDisposable: AsyncDisposable = asyncLifecycle;
const asyncCleanup: AsyncCleanup = asyncLifecycle.defer(async () => { });

const asyncResource = asyncLifecycle.own({
	name: "async resource",
	async destroy(): Promise<void> { },
});

const asyncDestroyable: AsyncDestroyable = asyncResource;

asyncLifecycle.on("ready", () => { });
asyncLifecycle.emit("ready");

// Events remain synchronous even on AsyncLifecycle.
// @ts-expect-error async event listeners are not awaited
asyncLifecycle.on("ready", async () => { });

void cleanup;
void delivered;
void child;
void disposable;
void destroyable;
void name;
void offChange;
void offReady;
void asyncDisposable;
void asyncCleanup;
void asyncDestroyable;

export function usingLifecycle(): void {
	using scope = new Lifecycle();

	scope.defer(() => { });
}

export async function usingAsyncLifecycle(): Promise<void> {
	await using scope = new AsyncLifecycle();

	scope.defer(async () => {
		await Promise.resolve();
	});
}

// Patterns
type PhaseEvents = {
	"before:session:format": { lines: number };
	"after:session:format": { lines: number };
	"before:editor:focus": void;
	ready: void;
};

const phases = new Lifecycle<PhaseEvents>();

phases.on("before:*", (payload, event) => {
	const known: { lines: number } | undefined = payload;
	const type: "before:session:format" | "before:editor:focus" = event.type;

	void known;
	void type;
	event.cancel();
});

phases.on("before:session:*", (payload, event) => {
	const lines: number = payload.lines;
	const type: "before:session:format" = event.type;

	void lines;
	void type;
});

phases.on("*", (_payload, event) => {
	const type: keyof PhaseEvents = event.type;

	void type;
}, { priority: 2 });

phases.once("after:*", (payload) => {
	void payload.lines;
});

phases.on("ready", (event) => {
	const type: "ready" = event.type;

	void type;
});

phases.clear("before:*");

const patternAlias: EventPattern<PhaseEvents> = "before:session:*";
const matched: EventsMatching<PhaseEvents, "after:*"> = "after:session:format";
const patternListener: PatternListener<PhaseEvents, "before:*"> = (_payload, event) => {
	void event.type;
};

void patternAlias;
void matched;
void patternListener;

// @ts-expect-error a pattern must match the event map
phases.on("during:*", () => { });
// @ts-expect-error patterns end at a colon
phases.on("before:sess*", () => { });
// @ts-expect-error emitting takes an event, not a pattern
phases.emit("before:*");
// @ts-expect-error a pattern's payload may be undefined
phases.on("before:*", (payload) => { void payload.lines; });
// @ts-expect-error pattern listeners cannot be async
phases.on("*", async () => { });
