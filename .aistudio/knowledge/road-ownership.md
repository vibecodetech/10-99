# Road ownership and traversal

Active chunks retain the complete local road records while resolving topology. Each road ID is emitted by the first sorted active chunk containing it. Junctions use the available candidate with the most connected roads, and the sorted chunk ID breaks ties. Road lanes, bridges, sidewalks, median and culvert geometry, road furniture and their collision records follow their source road's owner.

An active-chunk change synchronously rebuilds the active set before the next frame and recalculates ownership. This trades transient CPU work and inactive GPU caching for consistent handoff. Source packages are unchanged. Their stable feature identities remain available to other consumers.

The current Belize packages contain 38,283 road IDs and 9,059 repeated records. A full scan found no differing records for a repeated road ID. Tests use the existing North Front Street way w_30751890 and verify a single emitter and owner transfer. Chromium software-WebGL gameplay crossed from bz_r89_c57 to bz_r90_c57 on foot while reporting North Front Street road support and grounded state. The test instruments the built application only to read its state. It exercises one boundary and one rendering configuration. Full-country junction accuracy, waterway duplication, player traversal, and the cost of rebuilding up to 25 active chunks require further measurement.
