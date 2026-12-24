"""The Karttenniementie junction, traced from an aerial picture in which 1 px is 0.143 m."""

METRES_PER_PIXEL = 0.143
to_metres = lambda x, y: (round(1318.1 + (x - 300) * METRES_PER_PIXEL, 2), round(-3065.7 - (y - 440) * METRES_PER_PIXEL, 2))
trace = lambda *pixels: [to_metres(x, y) for x, y in pixels]

LEFT_KERB = trace((119, 248), (165, 275), (205, 295), (240, 311), (272, 318), (305, 316), (338, 304), (372, 281), (420, 246), (480, 211), (542, 174))
RIGHT_KERB = trace((653, 162), (600, 196), (548, 240), (508, 288), (482, 325), (464, 362), (452, 402), (449, 445), (453, 490), (462, 545), (475, 599))
MIDDLE = trace((435, 590), (297, 434), (103, 267))

PLAN = {
    'asphalt': LEFT_KERB + RIGHT_KERB + MIDDLE,
    'leftKerb': LEFT_KERB, 'rightKerb': RIGHT_KERB,
    'islands': [
        trace((391, 341), (412, 359), (398, 377), (384, 393), (369, 405), (358, 407), (352, 401), (355, 389), (366, 370), (379, 353)),
        trace((411, 317), (432, 335), (440, 325), (443, 314), (439, 306), (431, 302), (421, 306)),
    ],
    'crossing': {'centre': to_metres(411, 337), 'across': (0.76, -0.65), 'spans': [(-8.4, -1.9), (1.9, 8.6)]},
    'hatching': trace((432, 292), (455, 310), (510, 256), (560, 211), (606, 172), (600, 164), (548, 193), (492, 238)),
    'lane': trace((164, 336), (215, 380), (262, 415), (305, 436), (345, 440), (380, 428), (408, 402), (433, 367), (460, 328), (500, 282), (552, 231), (605, 190), (655, 158)),
    'lamps': [{'foot': to_metres(318, 286), 'head': to_metres(330, 306)}, {'foot': to_metres(486, 470), 'head': to_metres(466, 462)}],
    'signs': {
        'dividers': [{'at': to_metres(363, 396), 'facing': (-0.65, -0.76)}, {'at': to_metres(431, 313), 'facing': (0.65, 0.76)}],
        'rautakorpi': {'at': to_metres(389, 366), 'facing': (0.65, 0.76)},
        'directions': {'at': to_metres(236, 438), 'facing': (0.65, 0.76)},
        'crossings': [{'at': to_metres(378, 262), 'facing': (0.65, 0.76), 'yields': True}, {'at': to_metres(476, 392), 'facing': (-0.65, -0.76), 'yields': False}],
    },
}
APPROACHING_PATH = trace((98, 180), (128, 203), (165, 214), (225, 210), (285, 217), (332, 243), (366, 278))
CLOSURE = trace((365, 520), (415, 482))
WALL_BEHIND_CLOSURE = trace((336, 786), (292, 582), (562, 380), (684, 372))
LEAVING_PATH = trace((460, 380), (474, 398), (489, 442), (520, 520), (576, 644), (650, 780), (731, 910))
