# Development

```sh
pnpm install
pnpm check            # typecheck, lint, tests, then pack and install the package
pnpm test             # Vitest suite
pnpm playground       # interactive leak and teardown checks in the browser
pnpm bench            # build, then time the package against EventEmitter and EventTarget
pnpm docs:ui          # copy the @gottheflag/ui styles the API reference links into docs/ui
```

## The API reference

`docs/index.html` is built on `@gottheflag/ui` (a dev dependency, pinned to
one version). The page links each component it uses as `./ui/<name>.css`;
`pnpm docs:ui` reads those links and copies the matching files from the
installed package into `docs/ui`, so the page works offline, inside the
published package and on GitHub Pages. `docs/ui` is committed.
`pnpm check:docs` (part of `pnpm check` and CI) fails when `docs/ui` differs
from the installed version, or holds a file the page no longer links. To use
another component, add its link and run `pnpm docs:ui`; to update ui, change
its version in `package.json`, run `pnpm install` and `pnpm docs:ui`.

## What is tested

- **Behaviour** (`tests/*.test.ts`): ownership, teardown order, errors,
  reentrant destruction, events, priorities and canceling. A seeded random
  test compares listener order with a plain sorted list while listeners are
  added and removed, also from inside an emission.
- **Types** (`tests/types.ts`, `tests/public-types.ts`): checked by
  `pnpm typecheck`. Wrong event names and payloads, async listeners and
  async cleanups must not compile (`@ts-expect-error`).
  `tests/type-limitations.ts` records what TypeScript cannot reject.
- **The package** (`pnpm check:package`): packs the package, installs it in
  an ESM and a strict CommonJS project, typechecks both and runs them. CI
  also runs the build on Node.js 18.18, the oldest supported version.

See [`tests/README.md`](https://github.com/gottheflag/lifecycle/blob/main/tests/README.md) and
[`scripts/README.md`](https://github.com/gottheflag/lifecycle/blob/main/scripts/README.md).

## Code style

- Folder layout as in [architecture](./architecture.md#source-layout):
  `index.ts` re-exports by name (no `export *`), `options.ts` and `types.ts`
  hold the folder's options and types, and every other file holds one
  concept: a class, or the functions of one idea.
- Every folder has a README: its pieces and why each exists, a diagram of
  how they work together, limits, and references to the standards they
  follow. Update it with the code.
- Exported functions, classes and their members carry JSDoc: what they do,
  what they return or throw, and why when it is not obvious.
- Every source file starts with the copyright header.
- One declaration per `const` or `let`, braces on every body, a blank line
  between logical steps, long parameter and object lists one item per line.
- Internal helpers are marked `@internal` and stay out of `src/index.ts`.

## Releasing

1. Update [the changelog](../CHANGELOG.md) and the version in
   `package.json`.
2. Update the version in `docs/index.html` (its title, header, overview and
   footer). `pnpm check:package` fails when it does not match.
3. Run `pnpm check`, merge `dev` into `main`, and publish from `main`.
