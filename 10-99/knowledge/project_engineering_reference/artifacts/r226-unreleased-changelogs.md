# R224–R226 proposed changelog entries (UNRELEASED)

[Audit](r226-release-audit.md) · [Overall ledger](../../../../CHANGELOG.md) · [Backend ledger](../../../../CHANGELOG_BACKEND.md) · [Frontend ledger](../../../../CHANGELOG_FRONTEND.md)

Proposed version 0.1.157-alpha only after mandatory release gates. Do not insert a released heading or synchronize release identities until validated.

- Overall: Correct polar ocean topology, share mapped marine palette and tangent clipping, and maintain the same finite mapped water geometry on both sides of the water stage.
- Backend: Validate patch footprint, basis, mask and shader anchors; bound mesh extent; release borrowed masks; share curved render geometry and disable horizon-only fade for finite mapped water. No geographic or physical collision data changes.
- Frontend: Intended to reduce abrupt water representation changes during flight and swimming. Not visually accepted. Test Barrack Road and Marine Parade from both camera media, actor/camera offsets, low land, channel masks and local/distant transition. No performance gain or global geographic activation claim.
