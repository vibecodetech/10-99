/**
 * File: src/world/streaming/sceneMembershipPublication.ts — scene/index ownership.
 * Purpose: keep a logical resident index aligned with synchronous scene mutation.
 * L3 publication helper; owns neither geometry, leases, scheduling nor L2 assets.
 * Depends on ECMAScript; consumer src/planet/terrainQuadtree.ts.
 * Exports publishSceneMembership. Units: stable IDs and object identities.
 * Caller serializes mutation and supplies a detached object for attachment.
 * The owner mutates parent/children before notifying listeners (Three.js contract).
 * Publish the index before notifications; reconcile observed membership on failure.
 * Preserve exact callback errors; reject absent commits and inconsistent membership.
 * External callback reparenting is unsupported, detected, not silently undone.
 * Tests tests/scene-membership-publication.ts and tests/terrain-scene-membership.ts.
 * KB r189-continuity-reconciliation.md; CHANGELOG R190 pending; integration pending.
 */
interface Member { readonly parent: unknown }
interface Owner<T extends Member> {
  readonly children: readonly unknown[];
  add(member: T): unknown;
  remove(member: T): unknown;
}

/** Publish one membership change and reconcile the actual structural outcome. */
export function publishSceneMembership<T extends Member>(
  index: Map<string,T>, id: string, owner: Owner<T>, member: T, attach: boolean,
): void {
  const child = owner.children.includes(member);
  // A caller must not take over an object owned by another parent or ID.
  if (attach ? index.has(id) || child || member.parent !== null
    : index.get(id) !== member || !child || member.parent !== owner) {
    throw Error('Scene membership precondition violated');
  }
  // Publish before the scene's synchronous child-added/removed notifications.
  if (attach) index.set(id,member); else index.delete(id);
  const failures: unknown[] = [];
  try { if (attach) owner.add(member); else owner.remove(member); }
  catch (error) { failures.push(error); }
  // A notification can throw after the structure has already changed. Never
  // blindly roll back the index or retry that notification on the next frame.
  const listed = owner.children.includes(member);
  const parented = member.parent === owner;
  if (listed && parented) index.set(id,member); else index.delete(id);
  if (listed !== parented || (!parented && member.parent !== null)) {
    failures.push(Error('Inconsistent or externally reparented scene membership'));
  } else if (failures.length === 0 && listed !== attach) {
    failures.push(Error('Scene membership mutation did not commit'));
  }
  // Preserve the original thrown value unless another independent invariant fails.
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) throw new AggregateError(failures,'Scene membership publication failed');
}
