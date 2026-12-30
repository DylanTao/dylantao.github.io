# A step before the floor

Choose Speakeasy at 8:45 pm and press Walk as soon as the room opens. On Windows Chromium, the visitor stayed at the view of the booth and never took a step. The floor arrived 160 ms after the failed placement in this trace.

| Browser clock, ms | Observation before the fix                                                |
| ----------------: | ------------------------------------------------------------------------- |
|            31,057 | The worker delivered the near floor. One wider map was still outstanding. |
|            31,541 | Walk tried the selected room.                                             |
|            31,543 | No valid stand at the requested point on the near map.                    |
|            31,703 | The second map arrived. The request had already ended.                    |
|            33,043 | The same point passed the collision test on the wider map.                |

The near map stays useful. Walk still begins immediately on a valid stand. If a strict placement fails with another map already on the way, keep the request in the usual preparation state. Its next chance comes from the worker or local builder. A second press cancels. A final map with no room to stand still fails, and a stalled map times out after 20 seconds.

[Replay](hold.cjs) holds only the wider worker reply, then checks the pending caption, cancels with V, requests the same spot again and releases the reply. [The browser record](walk.json) shows the final position and module versions. One reply was held. The visitor landed at the requested point, with no fallback position or camera reset.

```powershell
node --test test/coastal-walk.test.mjs
node artwork/concepts/coastal-home/2026-12-30-second-map/hold.cjs "$env:TEMP/second-floor-check"
```

Use the local Docker preview at port 8080 and a new output directory. The replay depends on this fixture having separate near and wide maps. A single-map build cannot exercise this race.
