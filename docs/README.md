# Lifecycle documentation

## Guides

- [Getting started](./guide/getting-started.md): install, a first lifecycle, `using`
- [Ownership](./guide/ownership.md): `defer`, `own`, `child`, abort signals, teardown order
- [Events](./guide/events.md): typed events, priorities, canceling
- [Async teardown](./guide/async.md): `AsyncLifecycle` and `await using`
- [Memory safety](./guide/memory-safety.md): what destruction guarantees, and what it cannot

## Reference

- [API reference](./index.html): every class, method and type. The page is
  static: open it straight from the folder, no server, build or connection
  needed. It is built on [`@gottheflag/ui`](https://github.com/gottheflag/ui),
  whose styles live in `docs/ui`, copied by `pnpm docs:ui`.

## Project

- [Architecture](./architecture.md): source layout, how events and teardown work
- [Source map](https://github.com/gottheflag/lifecycle/blob/main/src/README.md): each folder of `src/`, with its own README
- [Development](./development.md): checks, tests, code style, releasing
- [Changelog](../CHANGELOG.md)
