# figures

What the site shows about plugins from services it does not run: server counts, SpigotMC listings,
usage and the newest release. Everything here is server side except `core/` and `model/`, which
components may import too.

```
pages -> service -> core + model
            |
            +----> ports <- adapters -> bStats, Spiget, trace, GitHub
```

| Port | Question it answers | Adapter |
| --- | --- | --- |
| `ServerCounts` | How many servers run a plugin? | `BStatsServerCounts` |
| `ResourceListings` | What does its SpigotMC listing say? | `SpigetResourceListings` |
| `ProgramUsageSource` | How much is it used? | `TraceProgramUsage` |
| `LatestRelease` | What is its newest release? | `GitHubLatestRelease` |

- **`model/`**: the values, with no behaviour.
- **`core/`**: the rules (when a rating is shown, how versions are worded, what counts as a valid
  answer from trace) and the one background cache. No network, environment or globals.
- **`service/`**: `figures`, which the pages call, and how long each figure is kept and waited for
  (`timings.ts`). Nothing in it rejects: a figure that cannot be had is `undefined` and the page
  leaves it out.

`__tests__/figuresLayers.test.ts` keeps the layers apart. `__tests__/fixtures/fakeFigures.ts` has a
fake for each port, held to the same contract as its adapter.

**To read a figure from somewhere new:** add a port and an adapter, one file each, and pass the
adapter in at the bottom of `service/index.ts`.
