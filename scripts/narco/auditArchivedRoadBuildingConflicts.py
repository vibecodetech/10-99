"""scripts/narco/auditArchivedRoadBuildingConflicts.py — independent L2 geometry screen.

Purpose: enumerate archived source road/building conflicts before construction;
not a runtime dependency, cadastral survey, resolved-width or mesh/collider audit.
Owns only an offline report; reads immutable NarcoChunkData pack JSON files.
Dependencies: Python 3, pyproj 3.7.2 (PROJ), shapely 2.1.2 (GEOS), stdlib;
consumer: engineering R110 register and physical-world-roadmap.md. Public CLI:
  python scripts/narco/auditArchivedRoadBuildingConflicts.py PACKS OUT EPSG:32616
Coordinates: source WGS84 [lat,lon], caller-selected local metric projection
(must use metres and cover the input region); WGS84 inverse for line length.
No assumed global planar chart or support for an unpartitioned dateline region.
Deterministic for fixed pack bytes, versions and projection. No network or
source edits; reports may be overwritten only in the provided output directory.
Conflicting duplicate identities and invalid numeric coordinates fail explicitly.
Invalid or sub-6 m² rings are listed, not repaired. Includes only specified
vehicle-road classes, not known grade-separated/covered roads. Unknown grades,
roof/eave semantics, incomplete geometry and estimated widths are not resolved.
A raw buffered polyline is a screening envelope, not an actual road polygon.
Thresholds: 0.01 m² positive intersection, 0.01 m centreline length; 6 m²
projected area matches the existing ordinary builder's approximate admission.
Tests: R110 exact archived replay and resident-building-road-context.ts witness;
knowledge physical-world-roadmap.md, unified-construction.md, R110 register.
Status: offline audit implemented, independent survey and full runtime census open.
"""
from __future__ import annotations

import argparse
import collections
import csv
import hashlib
import json
import math
from pathlib import Path
from typing import Any

import pyproj
import shapely
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree

VEHICLE_CLASSES = frozenset({
    'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link',
    'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified',
    'residential', 'service', 'living_street', 'road', 'track',
})
Record = dict[str, Any]


def load_packs(pack_dir: Path) -> tuple[dict, dict, dict, dict, dict, dict, collections.Counter]:
    """Deduplicate exact whole-way records; retain membership for ownership analysis."""
    roads: dict[str, Record] = {}
    buildings: dict[str, Record] = {}
    road_cells: dict[str, set[str]] = collections.defaultdict(set)
    building_cells: dict[str, set[str]] = collections.defaultdict(set)
    coords: dict[str, tuple[int, int]] = {}
    hashes: dict[str, str] = {}
    counts: collections.Counter = collections.Counter()
    for path in sorted(pack_dir.glob('*.json')):
        raw = path.read_bytes()
        hashes[path.name] = hashlib.sha256(raw).hexdigest()
        for cid, chunk in json.loads(raw).items():
            if cid in coords or chunk['id'] != cid:
                raise ValueError(f'Duplicate or inconsistent chunk identity {cid}')
            counts['chunks'] += 1
            coords[cid] = (chunk['row'], chunk['col'])
            for key, table, cells in (
                ('roads', roads, road_cells), ('buildings', buildings, building_cells)
            ):
                for record in chunk[key]:
                    rid = record['id']
                    counts[key + '_copies'] += 1
                    if rid in table and table[rid] != record:
                        raise ValueError(f'Conflicting duplicate {key} record {rid}')
                    table.setdefault(rid, record)
                    cells[rid].add(cid)
    if not hashes:
        raise ValueError(f'No JSON packs in {pack_dir}')
    return roads, buildings, road_cells, building_cells, coords, hashes, counts


def require_metric_projection(value: str) -> pyproj.Transformer:
    """Refuse geographic degrees or feet; caller must choose regional coverage."""
    crs = pyproj.CRS.from_user_input(value)
    if not crs.is_projected or any(abs(axis.unit_conversion_factor - 1) > 1e-12 for axis in crs.axis_info[:2]):
        raise ValueError('Screen requires a projected CRS with metre axes')
    return pyproj.Transformer.from_crs(4326, crs, always_xy=True)


def project(coords: list, transformer: pyproj.Transformer) -> list[tuple[float, float]]:
    """Reject nonfinite or illegal WGS84 inputs, preserving source axis order."""
    result = []
    for lat, lon in coords:
        if not all(math.isfinite(v) for v in (lat, lon)) or not -90 <= lat <= 90 or not -180 <= lon <= 180:
            raise ValueError(f'Invalid WGS84 coordinate {(lat, lon)}')
        result.append(transformer.transform(lon, lat, errcheck=True))
    return result


def protected_road(road: Record) -> bool:
    """Exclude known non-ground structures; absence of tags is not a survey."""
    tags = road.get('sourceTags', {})
    return (road['bridge'] or any(tags.get(k) not in (None, 'no', '0')
            for k in ('bridge', 'tunnel', 'layer', 'covered', 'indoor'))
            or tags.get('location') in ('underground', 'overground'))


def write_csv(path: Path, rows: list[Record], fields: list[str]) -> None:
    """Stable output including empty-report headers."""
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def screen(pack_dir: Path, output: Path, metric_crs: str) -> dict:
    """Screen raw source geometry, not the road builder's resolved shapes."""
    roads, buildings, road_cells, building_cells, cells, hashes, counts = load_packs(pack_dir)
    projection = require_metric_projection(metric_crs)
    geod = pyproj.Geod(ellps='WGS84')
    ids: list[str] = []
    polygons: list[Polygon] = []
    excluded: list[Record] = []
    for bid, building in buildings.items():
        points = project(building['footprint'], projection)
        # Invalid boundaries are evidence gaps, never silently made valid.
        if len(points) < 3:
            excluded.append({'id': bid, 'reason': 'fewer-than-three-vertices'})
            continue
        polygon = Polygon(points)
        if not polygon.is_valid or polygon.area < 6:
            excluded.append({'id': bid, 'reason': 'invalid-polygon' if not polygon.is_valid else 'sub-6-m2'})
            continue
        ids.append(bid)
        polygons.append(polygon)
    index = STRtree(polygons)
    rows: list[Record] = []
    for rid, road in roads.items():
        if road['highway'] not in VEHICLE_CLASSES or len(road['coords']) < 2:
            continue
        # Count excluded known grade-separated or covered infrastructure separately.
        if protected_road(road):
            counts['protected_roads_excluded'] += 1
            continue
        width = road['width']
        if not math.isfinite(width) or width <= 0:
            raise ValueError(f'Invalid archived road width {rid}')
        line = LineString(project(road['coords'], projection))
        if not line.is_valid or line.length <= 0:
            counts['invalid_lines_excluded'] += 1
            continue
        envelope = line.buffer(width / 2, cap_style='flat', join_style='mitre')
        counts['road_screened'] += 1
        for i in index.query(envelope, predicate='intersects'):
            polygon = polygons[i]
            overlap = polygon.intersection(envelope)
            if overlap.area < 0.01:
                continue
            bid = ids[i]
            length = polygon.intersection(line).length
            # Candidate road owners lacking this building despite possible
            # co-residency in the existing radius-one (3x3) neighborhood.
            missing = road_cells[rid] - building_cells[bid]
            co = sorted(c for c in missing if any(
                max(abs(cells[c][0] - cells[d][0]), abs(cells[c][1] - cells[d][1])) <= 2
                for d in building_cells[bid]))
            point = overlap.representative_point()
            lon, lat = projection.transform(point.x, point.y, direction='INVERSE', errcheck=True)
            lats, lons = zip(*road['coords'])
            rows.append(dict(
                road_id=rid, road_name=road['name'], highway=road['highway'],
                building_id=bid, building_name=buildings[bid]['name'],
                raw_width_m=width, width_basis=road.get('widthEvidence', {}).get('source', 'legacy_unknown'),
                road_length_geodesic_m=round(geod.line_length(lons, lats), 3),
                building_area_projected_m2=round(polygon.area, 3),
                overlap_m2=round(overlap.area, 3), centreline_inside_m=round(length, 3),
                lat=round(lat, 7), lon=round(lon, 7),
                road_chunks=';'.join(sorted(road_cells[rid])),
                building_chunks=';'.join(sorted(building_cells[bid])),
                missing_owner_candidates=';'.join(co),
                qualification='archived-width screen; grade and source accuracy unresolved',
            ))
    rows.sort(key=lambda r: (-r['centreline_inside_m'], -r['overlap_m2'], r['road_id'], r['building_id']))
    output.mkdir(parents=True, exist_ok=True)
    fields = ['road_id', 'road_name', 'highway', 'building_id', 'building_name', 'raw_width_m', 'width_basis',
              'road_length_geodesic_m', 'building_area_projected_m2', 'overlap_m2', 'centreline_inside_m',
              'lat', 'lon', 'road_chunks', 'building_chunks', 'missing_owner_candidates', 'qualification']
    write_csv(output / 'archived-source-conflicts.csv', rows, fields)
    write_csv(output / 'excluded-building-rings.csv', excluded, ['id', 'reason'])
    summary = dict(counts, unique_roads=len(roads), unique_buildings=len(buildings),
                   excluded_buildings=len(excluded), exclusions_by_reason=dict(collections.Counter(r['reason'] for r in excluded)),
                   screened_pairs=len(rows), centreline_pairs=sum(r['centreline_inside_m'] > .01 for r in rows),
                   potential_missing_owner_pairs=sum(bool(r['missing_owner_candidates']) for r in rows),
                   potential_missing_owner_centreline_pairs=sum(bool(r['missing_owner_candidates']) and r['centreline_inside_m'] > .01 for r in rows),
                   source_packs=len(hashes), metric_crs=metric_crs, pyproj=pyproj.__version__, shapely=shapely.__version__)
    (output / 'source-census.json').write_text(json.dumps(summary, indent=2) + '\n')
    (output / 'pack-checksums.json').write_text(json.dumps(hashes, indent=2) + '\n')
    return summary


def main() -> None:
    """Explicit CLI; no import-time execution or application-side network calls."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pack_dir', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('metric_crs')
    args = parser.parse_args()
    print(json.dumps(screen(args.pack_dir, args.output, args.metric_crs), indent=2))


if __name__ == '__main__':
    main()
