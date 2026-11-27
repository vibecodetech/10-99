/**
 * Assign each road and junction to one currently active chunk. Road IDs refer
 * to whole source ways. Their geometry can extend beyond a chunk boundary.
 */
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';

export function assignRoadOwners(chunks: readonly NarcoChunkData[]): Map<string, string> {
  const owners = new Map<string, string>();
  for (const chunk of [...chunks].sort((a, b) => a.id.localeCompare(b.id))) {
    for (const road of chunk.roads) {
      if (!owners.has(road.id)) owners.set(road.id, chunk.id);
    }
  }
  return owners;
}
