#!/usr/bin/env python3
"""Every sound cue of the film -> assets/audio/cues.json (input of mix.py).

Times are film seconds, volumes are linear (1 = the sfx's default gain).
"""
import json, math, os, random

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'assets', 'audio', 'cues.json')
rnd = random.Random(8)
cues = []


def c(t, sfx, vol=1.0):
    cues.append({'t': round(t, 3), 'sfx': sfx, 'gain': round(20 * math.log10(vol), 1)})


def keys(a, b, n, vol=0.5, cap=26):
    """a typed line: evenly spread keys with a human wobble; a real hand does not make more than ~26 clicks/s"""
    m = max(2, min(n, int((b - a) * cap)))
    for i in range(m):
        t = a + (b - a) * i / (m - 1) + rnd.uniform(-.008, .008)
        c(t, 'key_space' if rnd.random() < .16 else f'key_{rnd.randint(1, 8)}', vol * rnd.uniform(.75, 1.1))


def drops(*times, vol=.7):
    """the pink dot lands: each landing uses the next bead sound"""
    for i, t in enumerate(times):
        c(t, ['dot_drop', 'dot_drop_b', 'dot_drop_c', 'dot_drop_d', 'dot_drop_e'][i % 5], vol)


# a1 ask, a2 retry (0-16)
keys(.60, 4.75, 104)
c(5.0, 'key_enter', .7); c(5.6, 'glass_whoosh_m', .5)
for t in (6.1, 6.5, 6.9): c(t, 'ui_scroll', .4)
c(7.1, 'glass_whoosh_s', .5); c(8.1, 'glass_whoosh_m', .5); c(8.3, 'paper_soft', .4); c(9.7, 'glass_whoosh_s', .4)
keys(9.95, 10.88, 20); c(11.0, 'key_enter', .7); c(11.6, 'notify_soft', .3)
keys(12.30, 13.42, 30); c(13.5, 'key_enter', .7); c(14.05, 'glass_whoosh_m', .5)
for t in (14.5, 15.0, 15.5): c(t, 'ui_pop', .5)
# a3 pile (16-24)
c(16.0, 'glass_whoosh_l', .5); c(16.32, 'impact_deep', .4)
for t in (17.92, 19.52, 21.12): c(t, 'glass_whoosh_m', .45)
c(18.22, 'ui_pop', .5); c(19.82, 'notify_soft', .5); c(21.22, 'impact_deep', .45); c(23.5, 'clutter_swell', .4)
for t, v in ((22.55, .4), (22.75, .45), (22.92, .5)): c(t, 'ui_pop', v)
for t, v in ((23.05, .5), (23.16, .55), (23.25, .55), (23.33, .6), (23.41, .6)): c(t, 'ui_tick', v)
c(23.5, 'power_down', .7)
# b1 mark (24-30)
c(25.52, 'glass_whoosh_s', .15); c(26.0, 'dot_drop', .8); c(26.0, 'glass_whoosh_l', .4); c(26.14, 'paper_soft', .2)
c(26.3, 'glass_whoosh_m', .32); c(26.95, 'notify_soft', .25); c(29.3, 'glass_whoosh_l', .5)
# b2 install (30-38)
c(30.02, 'glass_whoosh_s', .6); keys(30.6, 31.85, 37, .55); c(32.0, 'key_enter', .8)
for i in range(8): c(32.12 + i * .16, 'ui_scroll', .3)
c(33.4, 'notify_soft', .6); c(33.5, 'glass_whoosh_m', .6); c(33.85, 'ui_pop', .6); c(33.95, 'glass_whoosh_l', .7)
drops(35.0, 35.5, 36.0, 36.5, vol=.75); c(37.0, 'glass_whoosh_l', .7)
# c1 skill (38-62)
keys(38.2, 40.6, 104, .45); c(41.0, 'key_enter', .8); c(41.5, 'paper_soft', .5); drops(41.72, 42.25, vol=.6)
c(43.4, 'glass_whoosh_m', .5); c(44.2, 'glass_whoosh_l', .7); drops(45.0, 46.5, 48.0, vol=.7)
c(46.75, 'glass_whoosh_s', .4); c(48.25, 'glass_whoosh_m', .4); c(50.3, 'glass_whoosh_l', .6)
drops(51.65, 53.05, vol=.5)
for t in (53.7, 54.15, 54.6): c(t, 'ui_ratchet', .4)
c(55.0, 'glass_whoosh_l', .7); keys(56.4, 57.0, 14, .3); c(57.0, 'glass_whoosh_m', .6)
for i in range(10): c(57.05 + i * .09, 'ui_tick', .3)
c(58.6, 'paper_page_turn', .7); c(58.62, 'glass_whoosh_m', .5); drops(59.2, 59.6, vol=.6)
c(60.4, 'glass_whoosh_s', .6); c(60.6, 'notify_1', .8); c(61.4, 'glass_whoosh_l', .6)
# c2 codex (62-78)
c(62.05, 'glass_whoosh_l', .8); keys(63.3, 63.85, 8, .5); c(64.25, 'ui_pop', .5); keys(64.4, 64.85, 9, .5)
c(65.0, 'key_enter', .8)
for t in (65.25, 65.5, 65.75): c(t, 'caret_tick', .8)
drops(65.95, vol=.6); c(65.95, 'glass_whoosh_m', .7); drops(67.0, 68.0, 69.0, vol=.75); c(69.75, 'glass_whoosh_l', .8)
for i in range(14): c(70.5 + i * .25, 'ui_tick', .4)
c(74.0, 'notify_soft', .7); c(75.5, 'glass_whoosh_m', .6); c(76.45, 'glass_whoosh_s', .5); c(77.2, 'glass_whoosh_m', .5)
# c3 cursor, c4 antigravity (78-92)
c(78.0, 'glass_whoosh_m', .8); c(78.5, 'glass_whoosh_s', .5)
keys(79.5, 81.75, 34, .4); drops(80.0, 81.0, 81.5, 81.75, vol=.45); c(82.05, 'key_enter', .8)
c(83.2, 'glass_whoosh_l', .8); c(84.0, 'glass_whoosh_l', .5)
for t in (85.0, 85.5, 86.0, 86.5): c(t, 'ui_scroll', .4)
drops(87.0, vol=.9); c(87.05, 'glass_whoosh_m', .8); c(87.15, 'paper_slide', .5); c(87.4, 'paper_soft', .5)
c(87.9, 'notify_soft', .4); c(88.2, 'caret_tick', .6); c(89.4, 'paper_soft', .8); c(89.45, 'glass_whoosh_m', .5)
c(91.2, 'glass_whoosh_l', .9)
# d1 many (92-100)
c(92.02, 'whoosh_long', .5); c(92.5, 'ui_pop', .5); c(93.5, 'paper_slide', .7); c(93.58, 'whoosh_short', .5)
c(93.98, 'paper_page_turn', .5); c(94.45, 'paper_soft', .35); c(95.0, 'stamp', 1); c(95.55, 'paper_soft', .4)
c(95.62, 'glass_whoosh_m', .6); c(95.95, 'glass_ting', .6); c(96.0, 'notify_2', .5); c(97.0, 'whoosh_long', .6)
c(99.1, 'riser_2s', .5)
for t in (97.5, 98.0, 98.5): c(t, 'ui_pop', .7)
c(99.25, 'whoosh_reverse', .7); drops(99.93, vol=.8); c(100.0, 'impact_deep', .4)
# d2 proof (100-106)
c(100.02, 'glass_whoosh_m', .7); drops(100.32, vol=.4); c(101.5, 'glass_whoosh_s', .5); drops(101.95, vol=.5)
c(102.2, 'glass_whoosh_m', .4); c(103.4, 'glass_whoosh_s', .5); drops(104.0, 104.25, vol=.5)
for t, n in ((100.5, 1), (102.5, 2), (104.5, 3)): c(t, f'notify_{n}', .7)
c(105.58, 'glass_whoosh_l', .7)
# e1 end, e2 loop (106-116)
c(106.0, 'dot_drop', .6); c(106.0, 'glass_whoosh_m', .3); c(106.5, 'dot_drop_b', .4); c(106.72, 'glass_whoosh_m', .3)
keys(107.5, 108.1, 19, .4); c(108.15, 'notify_soft', .2); c(112.6, 'glass_whoosh_l', .25)
c(114.15, 'glass_whoosh_m', .3); c(114.72, 'glass_whoosh_s', .25)

cues.sort(key=lambda x: x['t'])
json.dump(cues, open(OUT, 'w'), indent=0)
print(len(cues), 'cues ->', os.path.normpath(OUT))
