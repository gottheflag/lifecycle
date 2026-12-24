# Playground

An interactive page for checking ownership and teardown by hand, in a real
browser. Start it with `pnpm playground` (Vite) and open the address it
prints.

| File | What it is |
| :-- | :-- |
| `index.html` | The page |
| `index.ts` | The demos, built on `src/index.ts` directly |
| `style.css` | The page's styles |
| `vite.config.ts` | Serves this folder |

## What it shows

- **Ownership:** add timers, resources, children, deferred cleanup and
  listeners to a lifecycle, watch the list, run the newest cleanup early,
  then destroy it and see everything end.
- **Events:** listen with `on` or `once`, emit, clear.
- **Stress test:** creates and destroys 2,000 lifecycles in batches of 100,
  each with a timer, a resource, a child and listeners, and checks that no
  timer fires after destruction, no resource is destroyed twice, and no
  event is delivered after destruction.

The playground is not part of the package and is not published.
