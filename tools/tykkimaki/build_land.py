import json, math, random, struct, sys, zlib
from array import array

REFERENCES = 'references/tykkimaki'
LAT0, LON0 = 60.8845, 26.776
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111400
WEST, SOUTH, EAST, NORTH = -330, -340, 1420, 310
HEIGHT_CELL, KIND_CELL = 5, 2.5
FOREST, GRASS, SAND, GRAVEL = range(4)
clamp = lambda x, low, high: min(high, max(low, x))


def read_png(path):
    data = open(path, 'rb').read()
    at, packed = 8, b''
    while at < len(data):
        size, = struct.unpack('>I', data[at:at + 4])
        name, body = data[at + 4:at + 8], data[at + 8:at + 8 + size]
        if name == b'IHDR': width, height, _, colour_type = struct.unpack('>IIBB', body[:10])
        if name == b'IDAT': packed += body
        at += 12 + size
    raw, channels = zlib.decompress(packed), {2: 3, 6: 4}[colour_type]
    stride, rows, above, at = width * channels, [], bytearray(width * channels), 0
    for _ in range(height):
        method, row = raw[at], bytearray(raw[at + 1:at + 1 + stride])
        at += 1 + stride
        for x in range(stride):
            left = row[x - channels] if x >= channels else 0
            up, corner = above[x], above[x - channels] if x >= channels else 0
            if method == 1: row[x] = (row[x] + left) & 255
            elif method == 2: row[x] = (row[x] + up) & 255
            elif method == 3: row[x] = (row[x] + (left + up) // 2) & 255
            elif method == 4:
                guess = left + up - corner
                a, b, c = abs(guess - left), abs(guess - up), abs(guess - corner)
                row[x] = (row[x] + (left if a <= b and a <= c else up if b <= c else corner)) & 255
        rows.append(row)
        above = row
    return width, height, channels, rows


def write_png(path, width, height, pixel):
    raw = b''.join(b'\0' + bytes(v for x in range(width) for v in pixel(x, y)) for y in range(height))
    chunk = lambda name, body: struct.pack('>I', len(body)) + name + body + struct.pack('>I', zlib.crc32(name + body))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


def create_elevation():
    tiles = {(x, y): read_png(f'{REFERENCES}/dem_{x}_{y}.png') for x in range(9409, 9413) for y in range(4675, 4678)}

    def sample(px, py):
        _, _, channels, rows = tiles[px // 256, py // 256]
        row, at = rows[py % 256], (px % 256) * channels
        return row[at] * 256 + row[at + 1] + row[at + 2] / 256 - 32768

    def at(east, north):
        size = 2 ** 14 * 256
        x = (LON0 + east / KX + 180) / 360 * size - .5
        y = (1 - math.asinh(math.tan(math.radians(LAT0 + north / KY))) / math.pi) / 2 * size - .5
        i, j = int(x), int(y)
        a, b = x - i, y - j
        return (sample(i, j) * (1 - a) + sample(i + 1, j) * a) * (1 - b) + (sample(i, j + 1) * (1 - a) + sample(i + 1, j + 1) * a) * b
    return at


def blur(grid, columns, rows, radius):
    def pass_along(values, count, stride, lines, line_stride):
        out = values[:]
        for line in range(lines):
            base = line * line_stride
            for i in range(count):
                span = range(max(0, i - radius), min(count, i + radius + 1))
                out[base + i * stride] = sum(values[base + k * stride] for k in span) / len(span)
        return out
    return pass_along(pass_along(grid, columns, 1, rows, columns), rows, columns, columns, 1)


def build_heights():
    elevation = create_elevation()
    columns, rows = (EAST - WEST) // HEIGHT_CELL + 1, (NORTH - SOUTH) // HEIGHT_CELL + 1
    heights = [elevation(WEST + c * HEIGHT_CELL, SOUTH + r * HEIGHT_CELL) for r in range(rows) for c in range(columns)]
    for _ in range(2): heights = blur(heights, columns, rows, 3)
    return columns, rows, heights


def create_aerial():
    width, height, channels, rows = read_png(f'{REFERENCES}/region.png')

    def average(east, north, reach):
        x0, x1 = (east - reach - WEST) / (EAST - WEST) * width, (east + reach - WEST) / (EAST - WEST) * width
        y0, y1 = (NORTH - north - reach) / (NORTH - SOUTH) * height, (NORTH - north + reach) / (NORTH - SOUTH) * height
        total, count = [0, 0, 0], 0
        for y in range(clamp(int(y0), 0, height - 1), clamp(int(y1), 0, height - 1) + 1):
            for x in range(clamp(int(x0), 0, width - 1), clamp(int(x1), 0, width - 1) + 1):
                for k in range(3): total[k] += rows[y][x * channels + k]
                count += 1
        return [t / count for t in total]
    return average


def classify(red, green, blue):
    light = red * .3 + green * .55 + blue * .15
    if light < 78 and green > red - 4: return FOREST
    if green > red + 3: return GRASS
    if light < 78: return FOREST
    return SAND if red > blue + 34 else GRAVEL


def main():
    columns, rows, heights = build_heights()
    lowest = min(heights)
    aerial = create_aerial()
    kind_columns, kind_rows = int((EAST - WEST) / KIND_CELL), int((NORTH - SOUTH) / KIND_CELL)
    kinds = bytes(classify(*aerial(WEST + (c + .5) * KIND_CELL, SOUTH + (r + .5) * KIND_CELL, 1.6)) for r in range(kind_rows) for c in range(kind_columns))

    dice = random.Random(1998)
    trees, spacing = [], 5.3
    for r in range(int((NORTH - SOUTH) / spacing)):
        for c in range(int((EAST - WEST) / spacing)):
            east = WEST + (c + .5 * (r % 2) + dice.uniform(.15, .85)) * spacing
            north = SOUTH + (r + dice.uniform(.15, .85)) * spacing
            red, green, blue = aerial(clamp(east, WEST, EAST - 1), clamp(north, SOUTH, NORTH - 1), 1.3)
            if classify(red, green, blue) != FOREST or green < blue + 5: continue
            roll = dice.random()
            species = 0 if roll < .72 else 1 if roll < .88 else 2
            tall = dice.uniform(13, 21) * (1, .85, .8)[species]
            trees += [round(east, 1), round(north, 1), round(tall, 1), species]

    json.dump({'west': WEST, 'south': SOUTH, 'heightCell': HEIGHT_CELL, 'columns': columns, 'rows': rows, 'kindCell': KIND_CELL, 'kindColumns': kind_columns, 'kindRows': kind_rows, 'trees': trees}, open('public/tykkimaki/land.json', 'w'), separators=(',', ':'))
    centimetres = array('h', (round((h - lowest) * 100) for h in heights))
    open('public/tykkimaki/land.bin', 'wb').write(centimetres.tobytes() + kinds)
    print('height range', lowest, max(heights), 'trees', len(trees) // 4)
    for label, line in {'lot': [(80, -66), (30, -83), (26, -120), (60, -118), (95, -110)], 'karjalankatu': [(x, y) for x, y in [(110, -150), (200, -107), (350, -12), (500, 42), (650, 42), (800, 42), (930, 60)]], 'track': [(860, -140), (930, -120), (1010, -165), (975, -60), (1060, -40), (1150, -30), (1180, -60), (1140, -90), (1180, -140), (1100, -118), (1060, -160), (1070, -90), (1005, -70)]}.items():
        print(label, [round(heights[round((n - SOUTH) / HEIGHT_CELL) * columns + round((e - WEST) / HEIGHT_CELL)] - lowest, 1) for e, n in line])
    if '--preview' in sys.argv:
        shades = [(30, 60, 30), (90, 150, 60), (220, 190, 140), (150, 140, 140)]
        spots = {(int((trees[i] - WEST) / KIND_CELL * 2), int((trees[i + 1] - SOUTH) / KIND_CELL * 2)) for i in range(0, len(trees), 4)}
        write_png(f'{REFERENCES}/kinds.png', kind_columns * 2, kind_rows * 2, lambda x, y: (255, 0, 0) if (x, kind_rows * 2 - 1 - y) in spots else shades[kinds[(kind_rows - 1 - y // 2) * kind_columns + x // 2]])


main()
