"""Turns references/jokisilta/route.json into the playable Rantatie in public/rantatie. Run from the repository root."""
import json, math, random, struct
import multiprocessing
import junction as traced

route = json.load(open('references/jokisilta/route.json'))
CELL, TILE_CELLS = 3.0, 96
TILE = CELL * TILE_CELLS
DETAIL_REACH = 260
FAR_CELL, FAR_MARGIN = 24.0, 1000
JUNCTION, BRIDGE = (1318, -3065), (1379.6, -3016.2)
TURN_RADIUS = 23.0
WEST_TRACK = [22740615, 478504806, 478504807, 218851630, 218851649, 218851637, 218851628, 152325800, 401821122]
RAILWAY_REACH = (950, -4000)


def resample(points, spacing):
    out, carried = [points[0]], 0.0
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        at = spacing - carried
        while at <= length:
            t = at / length
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            at += spacing
        carried = (carried + length) % spacing
    return out


def round_corner(points, corner, radius):
    turn = min(range(len(points)), key=lambda i: math.dist(points[i], corner))
    tip = points[turn]
    def towards(step):
        i = turn
        while math.dist(points[i], tip) < 35: i += step
        length = math.dist(points[i], tip)
        return i, ((points[i][0] - tip[0]) / length, (points[i][1] - tip[1]) / length)
    (before, back), (after, onward) = towards(-1), towards(1)
    half = math.acos(back[0] * onward[0] + back[1] * onward[1]) / 2
    reach, centre_reach = radius / math.tan(half), radius / math.sin(half)
    middle = ((back[0] + onward[0]) / (2 * math.cos(half)), (back[1] + onward[1]) / (2 * math.cos(half)))
    hub = (tip[0] + middle[0] * centre_reach, tip[1] + middle[1] * centre_reach)
    arc = []
    for step in range(13):
        t = step / 12
        chord = [tip[k] + back[k] * reach * (1 - t) + onward[k] * reach * t - hub[k] for k in (0, 1)]
        scale = radius / math.hypot(*chord)
        arc.append((hub[0] + chord[0] * scale, hub[1] + chord[1] * scale))
    return points[:before + 1] + arc + points[after:]


def smooth(values, reach):
    return [sum(values[max(0, i - reach): i + reach + 1]) / len(values[max(0, i - reach): i + reach + 1]) for i in range(len(values))]


class Segments:
    def __init__(self, lines, bucket=40.0):
        self.bucket, self.cells = bucket, {}
        for line in lines:
            for a, b in zip(line, line[1:]):
                steps = max(1, int(math.dist(a, b) / bucket * 2) + 1)
                keys = {(int((a[0] + (b[0] - a[0]) * s / steps) // bucket), int((a[1] + (b[1] - a[1]) * s / steps) // bucket)) for s in range(steps + 1)}
                for key in keys:
                    self.cells.setdefault(key, []).append((a, b))

    def distance(self, p, limit):
        reach = int(limit // self.bucket) + 1
        cx, cy = int(p[0] // self.bucket), int(p[1] // self.bucket)
        best = limit
        for x in range(cx - reach, cx + reach + 1):
            for y in range(cy - reach, cy + reach + 1):
                for a, b in self.cells.get((x, y), ()):
                    dx, dy = b[0] - a[0], b[1] - a[1]
                    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    best = min(best, math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t))
        return best


def join_rings(parts):
    parts, rings = [list(p) for p in parts], []
    while parts:
        ring = parts.pop()
        extended = True
        while extended and math.dist(ring[0], ring[-1]) > 1:
            extended = False
            for i, part in enumerate(parts):
                if math.dist(ring[-1], part[0]) < 1: ring += part[1:]
                elif math.dist(ring[-1], part[-1]) < 1: ring += part[::-1][1:]
                else: continue
                parts.pop(i); extended = True
                break
        rings.append(ring)
    return rings


def spans_at(rings, y):
    xs = []
    for ring in rings:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            if (y1 > y) != (y2 > y): xs.append(x1 + (y - y1) / (y2 - y1) * (x2 - x1))
    return sorted(xs)


ease = lambda t: (lambda c: c * c * (3 - 2 * c))(max(0.0, min(1.0, t)))


def railway_from_bridge():
    ways = {way['id']: way['geometry'] for way in json.load(open('references/jokisilta/rail.json'))['elements']}
    east_metres = 111320 * math.cos(math.radians(60.8025))
    track = [((node['lon'] - 26.757) * east_metres, (node['lat'] - 60.8025) * 111400) for way in WEST_TRACK for node in ways[way]]
    track = [p for i, p in enumerate(track) if i == 0 or math.dist(p, track[i - 1]) > 0.5]
    gentle = resample(track, 20.0)
    for _ in range(3): gentle = list(zip(smooth([p[0] for p in gentle], 2), smooth([p[1] for p in gentle], 2)))
    points = [p for p in gentle if RAILWAY_REACH[1] < p[1] < RAILWAY_REACH[0]]
    between_tracks = []
    for i, (x, y) in enumerate(points):
        (ax, ay), (bx, by) = points[max(0, i - 1)], points[min(len(points) - 1, i + 1)]
        length = math.dist((ax, ay), (bx, by))
        between_tracks.append((round(x - (by - ay) / length * 2.25, 2), round(y + (bx - ax) / length * 2.25, 2)))
    clear = [p for p in between_tracks if math.dist(p, BRIDGE) > 16]
    return {'north': [p for p in clear if p[1] > BRIDGE[1]][::-1], 'south': [p for p in clear if p[1] < BRIDGE[1]]}


RAILWAY = railway_from_bridge()
railway = Segments([RAILWAY['north'][::-1] + RAILWAY['south']])


def inside(crossings, x):
    return sum(1 for v in crossings if v < x) % 2 == 1



road = resample(round_corner([tuple(p) for p in route['road']], JUNCTION, TURN_RADIUS), 5.0)
road = list(zip(smooth([p[0] for p in road], 2), smooth([p[1] for p in road], 2)))
outer = join_rings([m['pts'] for m in route['river'] if m['role'] == 'outer'])
inner = join_rings([m['pts'] for m in route['river'] if m['role'] == 'inner'])
banks = Segments([r + r[:1] for r in outer + inner])
centre = Segments([road])
profile = route['profile']
raw = [profile[min(len(profile) - 1, round(i * 5 / route['length'] * (len(profile) - 1)))] for i in range(len(road))]
rolling, valley = smooth(smooth(raw, 24), 14), smooth(raw, 160)
road_height = [round(4.4 + max(-1.4, min(3.4, (h - low) * 1.1)), 3) for h, low in zip(rolling, valley)]
road_height = [round(h, 3) for h in smooth(road_height, 8)]
near_junction = [i for i, p in enumerate(road) if math.dist(p, JUNCTION) < 42]
junction_level = sum(road_height[i] for i in near_junction) / len(near_junction)
for i in range(len(road)):
    distance = math.dist(road[i], JUNCTION)
    weight = max(0.0, min(1.0, (110 - distance) / 68))
    road_height[i] = round(road_height[i] + (junction_level - road_height[i]) * weight * weight * (3 - 2 * weight), 3)
stations = {}
for i, p in enumerate(road): stations.setdefault((int(p[0] // 100), int(p[1] // 100)), []).append(i)

KINDS = {'forest': 0, 'field': 1, 'meadow': 2, 'yard': 3}
KIND_OF = {'farmland': 'field', 'meadow': 'meadow', 'grass': 'meadow', 'grassland': 'meadow', 'farmyard': 'yard', 'residential': 'yard', 'wood': 'forest', 'forest': 'forest', 'scrub': 'forest', 'wetland': 'meadow'}
order = ['residential', 'farmyard', 'farmland', 'meadow', 'grass', 'grassland', 'wetland', 'scrub', 'forest', 'wood']
areas = sorted((order.index(a['kind']), KINDS[KIND_OF[a['kind']]], [tuple(p) for p in a['pts']]) for a in route['areas'] if a['kind'] in KIND_OF)
areas = [(kind, ring, min(p[1] for p in ring), max(p[1] for p in ring)) for _, kind, ring in areas]


def southward_road():
    ways = [line['pts'] for line in route['lines'] if line['kind'] == 'tertiary']
    way = next(way for way in ways if min(math.dist(way[0], JUNCTION), math.dist(way[-1], JUNCTION)) < 3 and min(p[1] for p in way) < JUNCTION[1] - 200)
    return [tuple(p) for p in (way if math.dist(way[0], JUNCTION) < 3 else way[::-1])]


past_hillock = resample([p for p in road if 24 < math.dist(p, JUNCTION) < 150 and p[0] < JUNCTION[0]] + southward_road(), 3.0)
hillock_peak = min(range(len(past_hillock)), key=lambda i: math.dist(past_hillock[i], JUNCTION))


def hillock_depth(x, y):
    if math.dist((x, y), JUNCTION) > 240: return None
    i = min(range(1, len(past_hillock) - 1), key=lambda k: math.dist(past_hillock[k], (x, y)))
    (ax, ay), (bx, by) = past_hillock[i - 1], past_hillock[i + 1]
    is_right = (bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0
    length = abs((i - hillock_peak) * 3 - 8)
    return (math.dist(past_hillock[i], (x, y)), 1 - ease((length - 55) / 55)) if is_right else None


def hillock_height(x, y):
    place = hillock_depth(x, y)
    if not place: return 0
    depth, presence = place
    return 7.5 * presence * ease((depth - 8.5) / 24) * (1 - ease((depth - 55) / 60)) * (1 + 0.18 * math.sin(x * 0.19) * math.cos(y * 0.23))


def lumps(x, y):
    return 0.5 * math.sin(x * 0.021 + 1.3) * math.cos(y * 0.017) + 0.25 * math.sin(x * 0.06 + y * 0.045)


def height_along(p):
    cx, cy = int(p[0] // 100), int(p[1] // 100)
    for reach in range(1, 40):
        near = [i for x in range(cx - reach, cx + reach + 1) for y in range(cy - reach, cy + reach + 1) for i in stations.get((x, y), ())]
        if near: return road_height[min(near, key=lambda i: math.dist(road[i], p))]
    return 4.4


def survey(west, south, cell, columns, rows):
    cells = []
    for row in range(rows):
        y = south + row * cell
        water, islands = spans_at(outer, y), spans_at(inner, y)
        kinds = [(kind, spans_at([ring], y)) for kind, ring, low, high in areas if low <= y <= high]
        for column in range(columns):
            x = west + column * cell
            is_water = inside(water, x) and not inside(islands, x)
            shore = banks.distance((x, y), 120) * (-1 if is_water else 1)
            beside = centre.distance((x, y), 400)
            level = height_along((x, y)) - 0.35 + lumps(x, y) * ease((beside - 12) / 50) + 2.2 * ease((beside - 60) / 200) + hillock_height(x, y)
            height = -2.4 * ease(-shore / 14) - 0.25 if is_water else -0.25 + (level + 0.25) * ease((shore + 1.5) / 17) ** 0.8
            kind = 0
            for candidate, crossings in kinds:
                if inside(crossings, x): kind = candidate
            cells.append((round(height * 100), round(beside * 50), round(shore * 100), kind))
    return cells


west, east = min(p[0] for p in road) - FAR_MARGIN, max(p[0] for p in road) + FAR_MARGIN
south, north = min(p[1] for p in road) - FAR_MARGIN, max(p[1] for p in road) + FAR_MARGIN
WIDTHS = {'track': 2.8, 'service': 3.6, 'residential': 5.4, 'unclassified': 5.6, 'tertiary': 6.4, 'secondary': 7.2}
PAVED = {'residential', 'unclassified', 'tertiary', 'secondary'}


def straight_through_junction():
    on_main = [p for p in road if 24 < math.dist(p, JUNCTION) < 32 and p[0] < JUNCTION[0]]
    return resample(on_main + southward_road(), 1.5)


def junction_roads():
    straight = straight_through_junction()
    rounded = lambda points: [(round(x, 2), round(y, 2)) for x, y in points]
    paths = [{'width': 3.0, 'isPaved': True, 'isMarked': False, 'points': rounded(resample(path, 1.5))} for path in (traced.APPROACHING_PATH, traced.LEAVING_PATH)]
    return [{'width': 7.6, 'isPaved': True, 'isMarked': True, 'points': rounded(straight)}, *paths]


def closure_beyond_junction(straight):
    i = next(i for i, p in enumerate(straight) if p[1] < JUNCTION[1] and math.dist(p, JUNCTION) > 52)
    (ax, ay), (bx, by) = straight[i - 1], straight[i + 1]
    length = math.dist((ax, ay), (bx, by))
    side = (-(by - ay) / length * 5, (bx - ax) / length * 5)
    return [[straight[i][0] + side[0], straight[i][1] + side[1]], [straight[i][0] - side[0], straight[i][1] - side[1]]]


def side_roads(at_junction):
    found = list(at_junction)
    junction_lines = Segments([lane['points'] for lane in at_junction])
    for line in route['lines']:
        if line['kind'] not in WIDTHS: continue
        piece = []
        for p in resample([tuple(q) for q in line['pts']], 1.5) + [None]:
            if p and 2.9 < centre.distance(p, 260) < 250 and banks.distance(p, 5) > 4 and junction_lines.distance(p, 5) > 4.2 and railway.distance(p, 12) > 10: piece.append((round(p[0], 1), round(p[1], 1)))
            else:
                if len(piece) > 6: found.append({'width': WIDTHS[line['kind']], 'isPaved': line['kind'] in PAVED, 'isMarked': False, 'points': piece})
                piece = []
    return found


def tile_job(key):
    return survey(west + key[0] * TILE, south + key[1] * TILE, CELL, TILE_CELLS + 1, TILE_CELLS + 1)


def far_job(row):
    return survey(west, south + row * FAR_CELL, FAR_CELL, far_columns, 1)


far_columns, far_rows = int((east - west) / FAR_CELL) + 1, int((north - south) / FAR_CELL) + 1
tiles = [(x, y) for y in range(int((north - south) / TILE) + 1) for x in range(int((east - west) / TILE) + 1)
         if centre.distance((west + (x + 0.5) * TILE, south + (y + 0.5) * TILE), 900) < DETAIL_REACH + TILE * 0.5]

if __name__ == '__main__':
    with multiprocessing.get_context('fork').Pool() as pool:
        detail, far = pool.map(tile_job, tiles, 1), pool.map(far_job, range(far_rows), 8)
    with open('public/rantatie/terrain.bin', 'wb') as f:
        for cells in detail + far: f.write(b''.join(struct.pack('<4h', *cell) for cell in cells))
    tile_cells = dict(zip(tiles, detail))

    def at(x, y):
        key = (int((x - west) // TILE), int((y - south) // TILE))
        if key in tile_cells: return tile_cells[key][round((y - south - key[1] * TILE) / CELL) * (TILE_CELLS + 1) + round((x - west - key[0] * TILE) / CELL)]
        return far[min(far_rows - 1, round((y - south) / FAR_CELL))][min(far_columns - 1, round((x - west) / FAR_CELL))]

    at_junction = junction_roads()
    lanes = side_roads(at_junction)
    through_line = Segments([at_junction[0]['points']])
    lane_lines = Segments([lane['points'] for lane in lanes])
    buildings = []
    for b in route['buildings']:
        corners = [tuple(p) for p in b['pts']][:-1]
        middle = (sum(p[0] for p in corners) / len(corners), sum(p[1] for p in corners) / len(corners))
        if b['kind'] != 'roof' and 11 < centre.distance(middle, 400) < 330 and min(centre.distance(p, 30) for p in corners) > 6: buildings.append((middle, corners))
    yards = {}
    for middle, corners in buildings:
        reach = 4 + max(math.dist(middle, p) for p in corners)
        for x in range(int((middle[0] - reach) // 40), int((middle[0] + reach) // 40) + 1):
            for y in range(int((middle[1] - reach) // 40), int((middle[1] + reach) // 40) + 1): yards.setdefault((x, y), []).append((middle, reach))

    buildings = [b for b in buildings if railway.distance(b[0], 40) > 20]
    is_on_hillock = lambda p: (hillock_depth(*p) or (999, 0))[0] < 75 and hillock_depth(*p)[1] > 0.3
    buildings = [b for b in buildings if not is_on_hillock(b[0])]
    random.seed(1998)
    trees = []
    for _ in range(2600):
        x, y = JUNCTION[0] + random.uniform(-150, 150), JUNCTION[1] + random.uniform(-150, 150)
        place = hillock_depth(x, y)
        if not place or place[1] < 0.15 or not 11 < place[0] < 52 or centre.distance((x, y), 14) < 11.5 or lane_lines.distance((x, y), 5) < 4.6: continue
        if any(math.dist(t[:2], (x, y)) < 2.6 for t in trees): continue
        species = random.choices([0, 1, 2], [4, 2, 4])[0]
        trees.append((round(x, 1), round(y, 1), round(random.uniform(6, 11) + min(7, place[0] * 0.2), 1), species))
    for x, y, pine, pine_h, spruce, spruce_h, leafy, leafy_h, _ in route['cells']:
        if not (west + 20 < x < east - 20 and south + 20 < y < north - 20): continue
        beside = at(x, y)[1] / 50
        if beside > 395: continue
        share = 0.8 if beside < 45 else 0.42 if beside < 110 else 0.2 if beside < 220 else 0.11
        for species, (stems, height) in enumerate([(pine, pine_h), (spruce, spruce_h), (leafy, leafy_h)]):
            if height < 3.5: continue
            expected = min(14, stems * 0.0256 * share)
            for _ in range(int(expected) + (random.random() < expected % 1)):
                tx, ty = x + (random.random() - 0.5) * 16, y + (random.random() - 0.5) * 16
                _, d, shore, _ = at(tx, ty)
                if d / 50 < 13.5 or shore / 100 < 1.2 or lane_lines.distance((tx, ty), 5) < 4.6: continue
                if is_on_hillock((tx, ty)) or railway.distance((tx, ty), 20) < 16 or math.dist((tx, ty), JUNCTION) < 45 or math.dist((tx, ty), BRIDGE) < 32 or through_line.distance((tx, ty), 9) < 8: continue
                if any(math.dist(middle, (tx, ty)) < reach for middle, reach in yards.get((int(tx // 40), int(ty // 40)), ())): continue
                trees.append((round(tx, 1), round(ty, 1), round(height * (0.78 + random.random() * 0.4), 1), species))
    finish = min(range(len(road)), key=lambda i: math.dist(road[i], BRIDGE)) * 5
    path_end = min(range(len(road)), key=lambda i: math.dist(road[i], traced.to_metres(58, 233))) * 5
    json.dump({
        'finish': finish, 'pathEnd': path_end, 'railway': RAILWAY, 'junction': {**traced.PLAN, 'level': round(junction_level, 3)}, 'closure': closure_beyond_junction(at_junction[0]['points']),
        'grid': {'west': round(west, 3), 'south': round(south, 3), 'cell': CELL, 'tileCells': TILE_CELLS, 'tiles': tiles, 'far': {'cell': FAR_CELL, 'columns': far_columns, 'rows': far_rows}},
        'road': [[round(p[0], 2), round(p[1], 2), h] for p, h in zip(road, road_height)],
        'trees': [v for t in trees for v in t], 'buildings': [corners for _, corners in buildings], 'sideRoads': lanes,
    }, open('public/rantatie/route.json', 'w'), separators=(',', ':'))
    print('finish', finish, 'of', len(road) * 5)
    print('tiles', len(tiles), 'far', far_columns, far_rows, 'trees', len(trees), 'buildings', len(buildings), 'side roads', len(lanes), 'road height', min(road_height), max(road_height))
