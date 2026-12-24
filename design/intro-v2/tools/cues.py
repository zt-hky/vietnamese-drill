#!/usr/bin/env python3
"""Every sound cue of the film (300 s) -> assets/audio/cues.json, the input of mix.py.

Scene starts and the film length are read from index.html, so moving a scene costs nothing.  One function per scene
(registered with @scene), written from ref/cues/<scene-id>.md, with times in SCENE seconds (0 = the scene's first frame;
the cue files list film seconds, subtract the scene start).
A cue is  q(t, sound, gain_db, pan)  -  t = scene second of the PICTURE event (mix.py aligns the sound's
manifest transient there), `sound` is a file stem from assets/audio/sfx/manifest.json, `gain_db` goes on top of the
sound's default gain (0 = family level, usual range -3 .. -14), `pan` -1..1 (balance; 0 = as recorded).
Helpers that make many cues (typing, ripples, counters, flips) tag them as bulk groups.  After building, check()
prints warnings (it never fails the build):
  - one file twice within 3 s (bulk groups exempt),
  - one family above 12 % of the non-key cues,
  - more than 2 air/whoosh sounds in any 6 s,
  - 140 key sounds or more in the film,
  - sounds missing from the manifest, cues outside the film, scenes without a cue file.
"""
import json, math, os, random, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
V2 = os.path.normpath(os.path.join(HERE, '..'))
OUT = os.path.join(V2, 'assets', 'audio', 'cues.json')
MAN = json.load(open(os.path.join(V2, 'assets', 'audio', 'sfx', 'manifest.json')))
INDEX = open(os.path.join(V2, 'index.html'), encoding='utf-8').read()
SCENES = [(m[0], float(m[1]), float(m[1]) + float(m[2])) for m in
          re.findall(r'data-composition-id="([a-z0-9-]+)" data-composition-src="[^"]+" data-start="([\d.]+)" data-duration="([\d.]+)"', INDEX)]
TOTAL = float(re.search(r'data-composition-id="main" data-start="0" data-duration="([\d.]+)"', INDEX).group(1))
BUILDERS = {}
# Per-scene level trim (dB on every cue of the scene): the music bed is -16 dBFS RMS in the loud scenes and -26..-32 in the quiet
# ones, so a fixed sfx level would be masked in the first and jump out of the second.  Values bring the median cue to about 9 dB
# under the music of its scene (measure with tools/levels.py after any change to the music or the cues).
TRIM = {'a1-ask': 0, 'a2-build': -5, 'a3-copy': -6, 'b1-mark': 6, 'b2-merge': 3, 'b3-install': 0, 'c1-skill': 7, 'c2-apply': 6,
        't1-tools': -9, 't2-assemble': 2, 't3-check': -2, 'c3-agents': 7, 'c4-chatgpt': 7, 'c5-grok': 6, 'c6-antigravity': 6,
        'd2-proof': 4, 'e1-end': 4, 'e2-loop': -1}
SCENE_ID = ['']
T0 = [0.0]                     # start of the scene being built: scene tables use scene seconds, q() adds this
rnd = random.Random(27)
CUES = []
_grp = [0]
MOVE_FAMILIES = {'air', 'cloth', 'sub', 'breath', 'whip', 'spin', 'tunnel', 'swirl'}


def family(name):
    f = MAN[name].get('family')
    if f: return f
    return 'oldwhoosh' if name.startswith(('glass_whoosh', 'whoosh_')) else 'old:' + re.sub(r'(_\d+|_[a-z])?$', '', name)


def scene(sid):
    def reg(fn): BUILDERS[sid] = fn; return fn
    return reg


def q(t, sfx, gain=0.0, pan=0.0, grp=None, **kw):
    if sfx not in MAN: raise SystemExit(f'cues.py: unknown sound "{sfx}"')
    c = dict(t=round(T0[0] + t, 3), sfx=sfx, gain=round(gain + TRIM.get(SCENE_ID[0], 0), 1))
    if pan: c['pan'] = round(pan, 2)
    c.update(kw)
    if grp is not None: c['_grp'] = grp
    CUES.append(c)
    return c


def group():
    _grp[0] += 1
    return _grp[0]


# ------------------------------------------------------------------ variation pickers: never the same file twice in a row
_last, _bag = {}, {}


def variants(prefix):
    v = sorted((k for k in MAN if re.fullmatch(re.escape(prefix) + r'_\d+', k)), key=lambda k: int(k.rsplit('_', 1)[1]))
    if not v: raise SystemExit(f'cues.py: no variations for "{prefix}"')
    return v


def pick(prefix):
    bag = _bag.get(prefix) or []
    if not bag:
        bag = variants(prefix)[:]
        rnd.shuffle(bag)
        if bag[-1] == _last.get(prefix) and len(bag) > 1: bag[0], bag[-1] = bag[-1], bag[0]
    s = bag.pop(); _bag[prefix] = bag; _last[prefix] = s
    return s


def pick_at(prefix, t, win=0.3):
    """like pick(), but never a file already sounding within `win` s of the scene second t (no stacked identical samples)"""
    near = {c['sfx'] for c in CUES if abs(c['t'] - (T0[0] + t)) < win}
    free = [v for v in variants(prefix) if v not in near]
    if free:
        s = pick(prefix)
        return s if s in free else rnd.choice(free)
    return pick(prefix)


def nth(prefix, i): return variants(prefix)[i % len(variants(prefix))]


# ------------------------------------------------------------------ helpers
def typing(a, b, n, gain=-4, cap=14, tail=1.0, pan=0.0, space=0.15):
    """a typed line at a natural, irregular rhythm (log-normal gaps, a longer pause after every word) between a and b.
    Typing is kept quiet (3 dB under the cue gain) and thinned by the key budget (140 in the film): at most `cap` keys/s
    and `n` characters; it is audible at the start and the end (`tail` s each) and 12 dB lower in between."""
    g = group(); m = max(2, min(n, int((b - a) * cap)))
    gaps = [rnd.lognormvariate(0, 0.5) * (2.2 if rnd.random() < 0.16 else 1.0) for _ in range(m - 1)]
    tot = sum(gaps); ts = [a]
    for x in gaps: ts.append(ts[-1] + x / tot * (b - a))
    word_end = {i for i, x in enumerate(gaps) if x > 1.9}
    for i, t in enumerate(ts):
        inner = (t - a > tail) and (b - t > tail)
        kind = 'kb_space' if (i - 1) in word_end or (rnd.random() < space * 0.4 and 0 < i < m - 1) else pick('kb')
        q(t, kind, gain - 3 + (-12 if inner else 0) + rnd.uniform(-1.5, 1), pan, g)
    return m


def typing_sparse(a, b, hits, gain=-8, pan=0.0):
    """long typing that the picture only needs as a texture: `hits` single keys spread over a..b"""
    g = group()
    for i in range(hits):
        q(a + (b - a) * (i + rnd.uniform(.1, .9)) / hits, pick('kb'), gain + rnd.uniform(-2, 1), pan, g)


def click(t, gain=-4, pan=0.0, hold=0.10):
    """mouse press and release (same variation number)"""
    i = pick('mouse_down').rsplit('_', 1)[1]
    q(t, f'mouse_down_{i}', gain, pan); q(t + hold, f'mouse_up_{i}', gain - 2, pan)


def ripple(a, b, n, gain=-12, pan_from=-.6, pan_to=.6, rising=True, prefix='bead_bounce'):
    """a row of glass beads hopping one after another; pitch rises along the run (E6 .. C#7 order)"""
    order = [1, 5, 2, 4, 3] if prefix == 'bead_bounce' else list(range(1, len(variants(prefix)) + 1))
    if not rising: order = order[::-1]
    g = group()
    for i in range(n):
        u = i / max(1, n - 1)
        q(a + (b - a) * u, f'{prefix}_{order[min(len(order) - 1, int(u * len(order)))]}', gain + 4 * u * (1 if rising else -1) - 4 * (not rising), pan_from + (pan_to - pan_from) * u, g)


def rattle(a, b, n, gain=-12, lead=0.0):
    """glass/ceramic beads scattering and landing: dense at the start, thinning out"""
    g = group()
    for i in range(n):
        u = (i / n) ** 1.6
        q(a + (b - a) * u + rnd.uniform(0, .01), pick_at('bead_bounce', a + (b - a) * u), gain - 7 * u + rnd.uniform(-2, 1) + lead * (1 - u), rnd.uniform(-.8, .8), g)


def counter(a, b, rate=14, gain=-14, settle=True, descend=False):
    """a number counting: soft marimba ticks while it runs, `counter_settle` on the final value at b"""
    g = group(); n = max(3, int((b - a) * rate)); order = [1, 2, 3, 4]
    if descend: order = order[::-1]
    for i in range(n):
        u = i / (n - 1)
        q(a + (b - a) * u * 0.97 + rnd.uniform(-.008, .008), f'counter_tick_{order[(i + rnd.randint(0, 1)) % 4]}', gain + rnd.uniform(-1.5, 1), 0.0, g)
    if settle: q(b, 'counter_settle', gain + 4)


def pops(a, b, n, gain=-10):
    g = group()
    for i in range(n):
        tt_ = a + (b - a) * (i + rnd.random()) / n; q(tt_, pick_at('bubble_pop', tt_), gain + rnd.uniform(-3, 1), rnd.uniform(-.7, .7), g)


def flip(t, kind, gain=-6, pan=0.0):
    """old text turns into new text; kind = splitflap | page | cloth | flick | card (rotate them, see ref/SFX.md)"""
    q(t, pick(f'flip_{kind}') if kind != 'splitflap' else nth('flip_splitflap', rnd.randint(0, 1)), gain, pan)


_tiny = ['counter_tick', 'bubble_pop', 'emoji_tap', 'check_tick']
_ti = [0]


def tiny(t, gain=-14, pan=0.0):
    """a tiny UI blip (row appears, word lands): rotates between four small sounds and skips any file heard in the last 3 s"""
    _ti[0] += 1
    for j in range(4):
        fam = _tiny[(_ti[0] + j) % 4]
        recent = {c['sfx'] for c in CUES if abs(c['t'] - (T0[0] + t)) < 3.0}
        free = [v for v in variants(fam) if v not in recent]
        if free: break
    f = free[_ti[0] % len(free)]
    q(t, f, gain + {'counter_tick': 0, 'bubble_pop': 4, 'emoji_tap': 8, 'check_tick': 0}[fam], pan)


def words(a, n, step, gain=-13):
    """a caption landing word by word: tiny blips (bulk group)"""
    g = group()
    for k in range(n): tiny(a + step * k, gain)
    for c in CUES[-n:]: c['_grp'] = g


_ring = [0]


def ceramic(t, gain=-6, pan=0.0, kind='ceramic'):
    """a block clicks into its slot on the rail; variations are used in strict rotation so that no file repeats within a cascade"""
    n = len(variants(f'rail_{kind}')); _ring[0] += 1
    q(t, f'rail_{kind}_{_ring[0] % n + 1}', gain, pan)


def cascade(times, gain=-6, pan=0.0):
    """several blocks click in one after another (a bulk group: counts once in the family statistics)"""
    g = group(); n = len(variants('rail_ceramic'))
    for k, t in enumerate(times):
        _ring[0] += 1
        q(t, f'rail_ceramic_{_ring[0] % n + 1}', gain - 0.8 * k * 0, (k - (len(times) - 1) / 2) * 0.1 + pan, g)


# ------------------------------------------------------------------ scenes
@scene('a1-ask')
def scene_a1_ask():                                         # ref/cues/a1-ask.md (film 0-10)
    q(0.0, 'ambience_dead_46s', 0, 0, align='onset')         # the cold power-less room under the whole problem act, 0-46 s
    q(0.75, 'sheet_slide_1', -12, -0.1); q(1.75, 'window_place_2', -16)   # the composer lifts out as a thick white piece, tumbles a little, lands square
    typing(0.90, 5.30, 127, -4, cap=4, tail=0.9)             # slow human typing, thinned: felt keys at the start and the end
    q(7.60, 'sheet_slide_2', -14); q(8.30, 'window_place_1', -16)   # the piece drops back into the window
    q(8.70, 'ui_press_1', -4)                                # send button, soft round press
    q(9.30, 'cloth_move_s', -13, -0.1)                       # the prompt box glides down and docks
    q(9.50, 'window_place_3', -17)                           # the user's bubble settles


@scene('a2-build')
def scene_a2_build():                                       # ref/cues/a2-build.md (film 10-30)
    for t, k in ((0.30, 1), (1.50, 2), (3.00, 3), (5.30, 4), (7.10, 1)): tiny(t, -15)   # tiny rows appear
    q(2.55, 'pane_slide', -8, 0.25)                         # Browser pane slides in from the right, lands 2.90
    for k, t in enumerate((3.30, 3.70, 4.00, 4.50, 5.20, 5.90, 6.60, 7.40)): q(t, f'block_{k + 1}', -5, -0.3 + 0.08 * k)   # the page assembles, rising scale
    tiny(5.50, -14)                                          # the second button
    q(8.60, 'block_done', -4)                               # the page is finished
    q(12.30, 'air_soft_m', -10)                              # camera moves into the page while it scrolls (11.37-13.24)
    click(13.80, -4, 0.15); q(13.92, 'dropdown_select_1', -8, 0.15)    # doctor card
    click(15.86, -4, 0.1); q(15.98, 'dropdown_select_3', -8, 0.1)      # 09:30
    typing(16.23, 17.73, 5, -6, cap=8, tail=1)               # name and phone
    click(18.10, -4, 0.0); q(18.20, 'ui_press_2', -8)        # green button
    q(18.38, 'chime_1', -8)                                  # toast pops up


@scene('a3-copy')
def scene_a3_copy():                                        # ref/cues/a3-copy.md (film 30-50)
    q(3.95, 'sheet_slide_1', -9, -0.1); q(4.45, 'error_awkward_1', -5)      # toast lifts out towards the viewer as a card; first awkward note
    q(8.00, 'sheet_slide_2', -12)                           # card goes back
    q(8.70, 'ui_scroll', -9, 0.1)                           # page scrolls to the appointment card
    q(9.00, 'menu_open', -11)                               # tooltip
    q(9.90, 'flip_cloth_1', -9); q(10.35, 'error_awkward_2', -5)             # tooltip lifts out; second awkward note
    q(13.00, 'flip_cloth_2', -11)                            # back
    q(13.65, 'ui_scroll', -9, -0.1)                          # page scrolls to the empty slot area
    q(14.70, 'page_turn_2', -9); q(15.15, 'error_awkward_3', -4)              # "no slots" lifts out; the lowest, comic note
    q(18.60, 'sheet_slide_1', -12)                           # back
    q(19.75, 'breath_reverse', -9)                           # the whole window shrinks away; the breath ends in silence


@scene('b1-mark')
def scene_b1_mark():                                        # ref/cues/b1-mark.md (film 50-60)
    g = group()
    for k in range(8): q(0.80 + 0.085 * k, f'lens_tick_{k % 4 + 1}', -14 + 0.4 * k, -0.55 + 0.157 * k, g)   # eight huge words fly through the lens and land, rising pitch
    q(3.85, 'sub_swell', -14)                                # slow push toward the last word: tension
    q(3.40, 'bubble_pop_2', -22)                             # the pink bead appears above the frame
    q(4.00, 'dot_drop', -5); q(4.00, 'color_burst', -9)      # it lands: thud, glassy tick, cobalt flood and ring
    counter(4.00, 4.60, 28, -17, settle=False)               # letters flip away as the ring crosses them
    q(4.50, 'flip_cloth_2', -14, -0.3)                       # the ê flies to the left lock-up, the bead follows
    q(4.90, 'scanner_sweep_s', -13)                          # light sweep over the pink hat
    q(5.00, 'dropdown_select_1', -9); q(5.50, 'dropdown_select_2', -12)    # word and tagline spring out of the mark
    q(6.90, 'glass_tile_6', -16)                             # last soft shimmer on the hat; then a still hold
    q(9.25, 'riser_color', -10)                              # the pink dot flies into the lens, growing: a rising swoosh
    q(9.30, 'dot_drop', -11)                                 # it floods the frame: soft filling thump


@scene('b2-merge')
def scene_b2_merge():                                       # ref/cues/b2-merge.md (film 60-70)
    q(1.10, 'breath_reverse', -10)                           # the pink shrinks as a circle: reverse whoosh, falling pitch
    q(1.00, 'water_glass_2', -10)                            # cobalt glass tile blooms open around the bead
    q(1.60, 'modal_open', -10); q(1.65, 'bubble_pop_4', -9)  # the Claude slab pops out of nothing, bigger bloom
    q(3.45, 'scanner_sweep_s', -12)                          # the tile glides to the slab, rising slide
    q(4.00, 'blob_merge_1', -8)                              # the tile sinks into the slab: liquid gloop
    q(4.30, 'bead_bounce_4', -14); q(4.85, 'bead_bounce_3', -8)    # the pink bead hops into its nest
    q(6.95, 'air_soft_m', -10)                               # the slab shrinks onto the Dock icon, suction
    q(7.20, 'bubble_pop_5', -10)                             # clay icon appears on the Dock
    q(7.70, 'dock_bounce_2', -8)                             # two soft hops
    q(8.15, 'window_open', -6)                               # the window springs out of the icon
    q(9.60, 'window_place_2', -16)                           # settles


@scene('b3-install')
def scene_b3_install():                                     # ref/cues/b3-install.md (film 70-82)
    click(1.30, -4, 0.2); q(1.38, 'menu_open', -9, 0.2)    # Add -> menu
    click(2.30, -4, 0.0); q(2.55, 'modal_open', -8)        # Add marketplace -> dialog rises
    typing(3.30, 4.70, 16, -6, cap=12, tail=0.7)           # zt-hky/vietnamese-drill
    tiny(4.80, -14)                                         # "Will add ..." line
    click(6.00, -4, -0.1); q(6.10, 'ui_press_1', -9)       # Sync
    q(6.55, 'modal_close', -8)                              # dialog closes
    q(7.50, 'pane_slide', -9, -0.15)                        # marketplace page slides in
    click(8.30, -4, 0.0)                                    # plugin card
    q(8.80, 'sheet_slide_2', -10)                           # plugin page slides in
    click(9.35, -4, 0.1); q(9.45, 'ui_press_3', -9)        # Add
    q(9.75, 'chime_1', -7)                                  # toast: added and ready
    q(9.85, 'rail_wood_1', -10, -0.2); q(10.00, 'rail_glass_2', -10, 0.0); q(10.15, 'rail_wood_3', -10, 0.2)   # MCP server, skill, agent settle one after the other


@scene('c1-skill')
def scene_c1_skill():                                       # ref/cues/c1-skill.md (film 82-100)
    q(1.10, 'sheet_slide_1', -8, 0.1)                       # plugin page pushed left, the web session comes in
    q(2.25, 'air_soft_s', -10)                              # camera moves close to the prompt box
    typing(2.40, 4.90, 70, -5, cap=6, tail=0.8)           # prompt, 70 characters
    q(6.20, 'ui_press_1', -4)                               # send
    tiny(6.35, -15)                                         # bubble settles
    tiny(7.00, -14)                                         # row "Running skill vietnamese"
    q(8.10, 'page_turn_1', -7)                              # row lifts out as a white card: Claude reads the skill
    q(10.70, 'page_turn_2', -10)                             # back
    tiny(11.40, -14)                                         # row "Using vi_lookup"
    q(12.55, 'index_riffle_1', -8)                           # drawer of index cards riffles
    for k, t in enumerate((13.50, 13.90, 14.30)): q(t, f'flip_card_{k + 1}', -8, -0.2 + 0.2 * k); q(t, f'check_tick_{k + 1}', -14, -0.2 + 0.2 * k)   # three term strips drop out, rising
    q(16.30, 'page_turn_3', -11)                             # strips and card go back


@scene('c2-apply')
def scene_c2_apply():                                       # ref/cues/c2-apply.md (film 100-140; tau = scene seconds)
    q(1.40, 'glass_tile_1', -12, -0.3); q(2.20, 'window_place_1', -13); flip(2.30, 'splitflap', -6)   # headline: tile leaves Claude, lands, text rolls
    q(3.55, 'cloth_move_s', -13)                             # camera pushes into the headline
    q(6.90, 'ui_scroll', -12, 0.1)                           # app scrolls to the date
    click(8.00, -4, 0.2); q(8.15, 'paper_fold_1', -12)       # date click: the slots collapse to the old no_slots message
    q(8.55, 'sheet_slide_1', -10)                            # the no_slots message lifts out of the page
    q(9.60, 'glass_tile_2', -12, -0.3); q(10.40, 'window_place_2', -13); flip(10.50, 'page', -6)      # tile lands on it, text rolls
    q(13.70, 'sheet_slide_2', -11)                           # the piece drops back into the page
    click(14.90, -4, 0.1)                                    # slot 09:30
    click(17.00, -4, 0.0); q(17.10, 'ui_press_2', -9); q(17.15, 'chime_1', -8)       # submit: toast, card appears
    q(17.90, 'page_turn_2', -10)                             # the toast lifts out
    q(19.00, 'glass_tile_3', -12, -0.3); q(19.80, 'window_place_3', -13); flip(20.00, 'cloth', -7)    # toast text rolls
    q(23.00, 'page_turn_1', -11)                             # the toast drops back
    q(23.65, 'flip_cloth_1', -9)                             # both card buttons lift out as one green slab
    q(24.50, 'glass_tile_4', -12, -0.2); q(25.30, 'window_place_1', -13); flip(25.40, 'card', -7)     # check_in
    q(24.90, 'glass_tile_5', -12, 0.2); q(25.70, 'window_place_2', -13); flip(25.80, 'flick', -8)     # cancel_appointment
    q(26.45, 'menu_open', -11)                               # tooltip appears
    q(26.80, 'paper_fold_2', -11)                            # tooltip lifts out below the slab
    q(28.00, 'glass_tile_1', -12, -0.3); q(28.80, 'window_place_3', -13); flip(28.90, 'splitflap', -6)  # tooltip text rolls
    q(29.00, 'dropdown_select_3', -11)                       # button slab drops back / tooltip slides to centre
    q(32.05, 'window_place_1', -10)                          # the tooltip lands: the pay-off
    q(32.90, 'air_soft_m', -11)                              # camera pulls back, scrolls to the top
    g = group()
    for k in range(9): q(32.40 + 0.1 * k, f'flip_card_{k % 3 + 1}', -11, -0.4 + 0.1 * k, g)    # nine hidden keys flip
    tiny(33.90, -13); tiny(34.20, -13); tiny(34.50, -13)     # three strings become visible
    q(35.45, 'chime_3', -9)                                  # the 18th string lands
    tiny(32.85, -13); tiny(35.40, -9); q(36.90, 'menu_open', -12)   # Claude: vi_check row, done, the answer card
    q(39.85, 'wave_ring_3', -18)                             # the green pill button grows to the whole frame and turns cobalt


@scene('t1-tools')
def scene_t1_tools():                                       # ref/cues/t1-tools.md (film 140-160)
    q(0.02, 'glass_tile_1', -8)                              # glass logo tile pops in with a spring
    q(0.40, 'window_open', -10)                              # the case opens, hinge, glow floods out
    q(0.52, 'pane_slide', -9)                                # centre slab slides out, heavy glass
    q(1.45, 'glass_touch_1', -9, -0.4); q(1.52, 'glass_touch_2', -9, 0.4)    # side slabs stand, two glass taps
    words(1.10, 5, 0.11, -13)                                # title "Ba công cụ bên trong" word by word
    q(4.15, 'index_riffle_2', -9)                            # the drawer of term cards riffles
    q(4.35, 'whip_pass', -10, 0.2)                           # whip to vi_lookup, slabs pass the lens
    q(4.60, 'menu_open', -11)                                # plate slides up
    q(4.95, 'flip_card_1', -7); q(5.02, 'glass_touch_3', -15)           # card 1 stands up: paper slap, glass ping
    q(6.05, 'paper_fold_1', -8); q(7.15, 'flip_flick_2', -7); q(8.25, 'page_turn_2', -9)    # cards 2, 3, 4 flip up
    q(9.30, 'whip_pass', -10, -0.2)                          # whip to vi_check
    q(9.60, 'dropdown_select_2', -11)                        # plate slides up
    q(10.30, 'scanner_sweep', -9, align='onset')             # glass rod of light sweeps over the lines
    q(11.20, 'error_flag_raise_1', -6); tiny(11.40, -13)     # the amber flag springs up, pill pops
    q(14.25, 'whip_pass', -10, 0.15)                         # whip to vi_brief
    q(14.55, 'dropdown_select_1', -11); q(14.80, 'ui_ratchet', -10)           # plate, Gen Z bounces in, the dial turns
    q(15.00, 'sheet_slide_2', -10); q(15.30, 'bubble_pop_1', -11)             # the note slides out of the slot
    q(16.00, 'dropdown_select_3', -13)                      # reader changes, the dial turns back
    g = group()
    for k in range(3): q(16.20 + 0.12 * k, f'flip_splitflap_{k % 2 + 1}', -8, 0.0, g)   # note lines flip like split-flaps
    q(17.50, 'ui_press_2', -14)                              # Bố mẹ trẻ, dial to the middle
    g = group()
    for k in range(3): q(17.70 + 0.12 * k, f'flip_splitflap_{(k + 1) % 2 + 1}', -8, 0.0, g)
    q(19.55, 'sub_swell', -12)                               # the slab turns face-on, a glass hum rising into the mist


@scene('t2-assemble')
def scene_t2_assemble():                                    # ref/cues/t2-assemble.md (film 160-204)
    q(0.85, 'pane_slide', -12)                               # glass rail rises from below, small thud on arrival
    q(0.90, 'emoji_tap_2', -21)                              # block 1 drops from above
    cascade((1.00, 1.35, 1.70, 2.05), -8)                    # four blocks click into the rail
    q(1.40, 'water_glass_1', -14)                            # dental world blooms outward
    q(1.75, 'menu_open', -9); q(2.40, 'window_place_2', -14)  # chat card grows out of the rail, settles
    words(2.30, 7, 0.12, -15)                                # message 1, word by word
    tiny(3.40, -13); tiny(3.50, -13)                         # two pink highlights
    pops(6.55, 6.90, 5, -14)                                 # message 1 dissolves
    ceramic(6.60, -11); ceramic(7.05, -5)                    # Gen Z lifts out, Người cao tuổi clicks in
    words(7.80, 7, 0.12, -15); tiny(8.90, -13); tiny(9.00, -13)
    pops(12.05, 12.35, 4, -14)
    ceramic(12.10, -11); ceramic(12.55, -5)                  # Người cao tuổi out, Bố mẹ trẻ in
    words(13.30, 7, 0.12, -15); tiny(14.40, -13); tiny(14.50, -13)
    q(18.40, 'menu_close', -9)                               # chat card shrinks back into the rail
    cascade((18.60, 18.66, 18.72), -7)                       # Nút bấm, Bệnh nhân, Rất ngắn
    q(18.70, 'modal_open', -9)                               # the hero button grows
    q(18.95, 'wave_ring_1', -8)                              # cobalt-pink wave with a glowing ring
    cascade((22.20, 22.28, 22.36, 22.44), -7)                # empty-state blocks
    q(22.40, 'window_place_3', -10)                          # the empty-screen card pops
    q(22.75, 'wave_ring_2', -8)                              # yellow poster wave
    g = group()
    for k, (t, p) in enumerate(((23.10, 1), (23.45, 2), (23.80, 3), (24.25, 4), (24.75, 1), (25.30, 3))):   # six cardboard parcels fall and tumble
        q(t, f'parcel_thud_{p}', -4 - 2 * (k % 3), -0.6 + 0.24 * k, g)
    q(24.10, 'tape_rustle', -12, 0.3); q(25.75, 'paper_crumple_2', -13, -0.3)    # tape rustle
    q(26.10, 'dropdown_select_2', -9)                        # notification card slides in
    q(26.40, 'wave_ring_3', -8)                              # green bank wave
    g = group()
    for t, c, gn in ((26.85, 1, -5), (27.15, 1, -10), (27.65, 2, -5), (27.95, 2, -10), (28.50, 3, -5), (28.80, 3, -10), (29.25, 4, -5), (29.55, 4, -10)):   # four gold coins drop and bounce
        q(t, f'coin_{c}', gn, -0.5 + 0.3 * c - 0.5 * (gn < -8) * 0.0, g)
    q(29.85, 'coin_arc', -6, 0.1)                            # the ₫ becomes a coin and flies on an arc
    q(30.35, 'air_soft_s', -12)                              # the wooden table opens as a circle, green flood
    q(30.40, 'bowl_thump_1', -6, -0.1)                       # the coin lands as the phở bowl
    q(30.62, 'bowl_thump_2', -12, 0.4); q(30.80, 'rail_ceramic_3', -10, 0.5)      # spring-roll plate and coffee cup slide in
    q(30.10, 'paper_fold_1', -13, -0.4)                      # the menu on paper pops in beside the bowl
    q(31.60, 'sheet_slide_1', -11, -0.4)                     # menu scrolls
    q(33.75, 'paper_fall_1', -6)                             # a paper sheet falls over the lens and lands on the table
    q(34.00, 'sheet_slide_2', -9, 0.5)                       # swiped off to the right
    q(34.00, 'wave_ring_1', -10)                             # Giáo dục wave
    q(34.60, 'window_place_1', -11)                          # A4 notice grows to the hero
    q(35.40, 'sheet_slide_1', -11)                           # notice scrolls
    q(35.80, 'air_soft_m', -10)                              # the stamp descends: rising air
    q(36.45, 'stamp', -9)                                    # the stamp hits the seal: heavy rubber thump
    q(37.45, 'pane_slide', -10)                              # cobalt flood from the ring; the rail slides down and away
    g = group()
    for k in range(8): q(37.55 + 0.1 * k, f'block_{k + 1}', -11, -0.5 + k / 7, g)       # the eight results fly out to their places
    q(37.90, 'index_riffle_3', -10)                          # hundreds of coloured cards pop in, staggered by depth
    q(37.90, 'tunnel_dive', -10, align='onset')              # the camera dives down the tunnel of cards, to 43
    q(43.40, 'swirl_in', -9)                                 # all the cards spiral into one point
    q(43.40, 'glass_touch_2', -10); q(43.45, 'dot_drop', -13)   # the pink bead pops


@scene('t3-check')
def scene_t3_check():                                       # ref/cues/t3-check.md (film 204-228)
    q(0.98, 'riser_color', -10)                              # the bead rushes into the lens and floods pink: airy rising whoosh
    q(1.00, 'window_place_3', -8)                             # ... ending in a soft round thump
    q(1.10, 'flip_cloth_1', -9)                              # the heavy draft sheet swings in
    q(1.95, 'breath_reverse', -11); q(1.98, 'bubble_pop_3', -10)    # the pink circle shrinks to a point: round suck, small pop
    q(2.85, 'scanner_sweep_l', -9, align='onset')            # the bar sweeps down slowly: a long glassy shimmer
    for k, t in enumerate((3.50, 4.60, 5.70, 6.60, 7.10)):   # five flags spring up; the counter ticks after each
        q(t, f'error_flag_raise_{k % 4 + 1}', -6, -0.3 + 0.15 * k); tiny(t + 0.14, -14)
    q(9.50, 'window_place_1', -12, -0.1); q(9.70, 'window_place_2', -13, 0.1)     # fix 1: capitals sink into small letters
    for k, t in enumerate((10.42, 12.42, 14.42, 16.42, 18.42)):    # flags lie down and turn into green ticks, the counter counts down
        q(t, pick_at('check_tick', t, 3.0), -6); tiny(t + 0.12, -15)
    q(11.75, 'paper_fold_2', -13)                            # fix 2: a gap opens
    q(12.00, 'rail_wood_2', -6); q(12.22, 'rail_wood_5', -14)    # the {count} tile drops in and bounces once
    q(13.60, 'flip_splitflap_1', -8); q(13.90, 'flip_splitflap_2', -8)           # fix 3: two split-flaps
    q(15.75, 'paper_fold_1', -8); q(16.10, 'paper_fold_2', -9); q(16.60, 'page_turn_3', -12)   # fix 4: the toast folds, then unfolds
    q(17.50, 'ui_ratchet', -10)                              # fix 5: the letter rolls like a reel
    g = group()
    for k, t in enumerate((17.85, 18.05, 18.25)): q(t, pick_at('counter_tick', t, 3.0), -13, 0.0, g)
    q(19.25, 'scanner_sweep_s', -8, align='onset'); q(19.85, 'chime_2', -7)  # the quick second bar passes: all clear
    q(22.90, 'air_soft_s', -10); q(23.15, 'window_place_2', -9)    # the green tick grows into a circle and floods the frame
    q(23.85, 'blob_merge_2', -12)                            # the green circle shrinks to the centre: a soft round suck


@scene('c3-agents')
def scene_c3_agents():                                      # ref/cues/c3-agents.md (film 228-234)
    q(0.20, 'tile_tumble_1', -6)                             # Claude's thick glass tile tumbles in through the lens, settles with a clack
    q(0.55, 'bead_bounce_3', -14)                            # the pink bead settles on it
    g = group()
    for k, t in enumerate((1.40, 1.49, 1.58)): q(t, f'tile_tumble_{(2, 3, 2)[k]}', -5 - 2 * k, -0.6 + 0.6 * k, g)   # the other three tiles tumble past and fan out
    q(2.00, 'rail_glass_1', -12, -0.4); q(2.20, 'rail_glass_2', -12, -0.1); q(2.45, 'rail_glass_3', -12, 0.3)    # and settle into their slots
    for k, (t, n) in enumerate(((2.50, 1), (3.00, 5), (3.50, 2), (4.00, 4))): q(t, f'bead_bounce_{n}', -9, -0.4 + 0.27 * k)   # a bead lands in each nest, rising pitch
    for t in (2.75, 2.95, 3.25, 3.55): tiny(t, -14)          # names fade in one by one
    q(5.90, 'breath_reverse', -8); q(5.95, 'glass_tile_6', -10)    # the ChatGPT tile flies into the lens; the logo melts to a white flash, then silence


@scene('c4-chatgpt')
def scene_c4_chatgpt():                                     # ref/cues/c4-chatgpt.md (film 234-258)
    q(1.00, 'whip_pass', -12, 0.2)                           # the ChatGPT name plate swings in from near the camera
    q(1.40, 'window_place_2', -18); tiny(1.40, -14)          # overview arrives; label chip
    typing(1.90, 4.30, 106, -6, cap=6, tail=0.5)             # the prompt is typed (thinned)
    q(2.40, 'sheet_slide_1', -10); tiny(2.85, -14)           # the composer lifts out of the window as a chunky piece
    q(6.75, 'window_place_3', -10)                           # the piece drops back into the window
    q(7.20, 'ui_press_1', -4); q(7.30, 'bubble_pop_2', -10)  # send; the text becomes a bubble
    q(7.90, 'index_riffle_2', -14); q(9.00, 'index_riffle_3', -12); q(10.10, 'index_riffle_1', -10)   # the answer pours, paper-ticking and rising
    q(8.90, 'page_turn_1', -9)                               # the white page grows out of the window
    tiny(10.80, -14)                                         # label chip returns
    words(11.00, 5, 0.07)                                    # caption, word by word
    g = group()
    for k in range(12): q(15.20 + k / 11, f'flip_card_{k % 3 + 1}', -11 + k * 0.3, 0.3, g)   # the page folds like an accordion
    q(16.10, 'flip_flick_3', -8); q(15.30, 'dropdown_select_3', -11)     # papery pat; the label pill slides
    q(15.55, 'bead_bounce_1', -8); q(15.85, 'bead_bounce_2', -11); q(16.00, 'bead_bounce_5', -14)   # the pink bead drops on "Có skill"
    for t in (16.00, 16.30, 16.60): tiny(t, -13)             # tool rows appear
    for t in (16.30, 16.60, 16.90): tiny(t, -9)              # and turn into checks
    q(16.95, 'menu_open', -14)                               # "Worked for 24s"
    words(17.00, 6, 0.17, -16)                               # the short answer streams, sparse
    words(17.20, 7, 0.12)                                    # caption, word by word
    q(18.20, 'flip_cloth_1', -10, -0.3); q(18.30, 'flip_cloth_2', -11, 0.3)    # the two sentences lift out as two big square cards
    q(19.60, 'pencil_5', -6); q(20.90, 'pencil_1', -6)       # pink marker underlines
    q(22.10, 'window_place_1', -10, -0.3); q(22.22, 'window_place_2', -11, 0.3)   # the two cards drop back into their lines
    q(24.00, 'spin_whirr', -8)                               # the window spins up; 300 deg/s at the cut


@scene('c5-grok')
def scene_c5_grok():                                        # ref/cues/c5-grok.md (film 258-280)
    q(0.60, 'scanner_sweep_s', -14, -0.3)                    # light sweeping across the glass face (the spin sound belongs to c4)
    q(0.50, 'air_soft_m', -13, 0.3)                          # colour bloom swells into the mist world
    g = group()
    for k in range(10): q(0.55 + 0.075 * k, f'lens_tick_{k % 4 + 1}', -12 + 0.4 * k, -0.6 + 0.133 * k, g)   # the cube and G-r-o-k B-u-i-l-d fly in, one thunk per piece
    q(1.40, 'glass_touch_3', -13, 0.1)                       # the slab settles frontal: barely a tap
    typing(2.80, 3.60, 18, -5, cap=30, tail=0.4)             # 76 characters in 0.8 s, a soft burst
    q(5.00, 'ui_press_2', -4)                                # send
    for t in (5.80, 6.40, 7.00): tiny(t, -13)                # tool rows appear
    for t in (6.20, 6.80, 7.40): tiny(t, -9)                 # and read "Ran"
    q(9.35, 'air_soft_s', -11, 0.3); q(9.95, 'glass_touch_4', -12, 0.3)   # the diff lifts out as one thick glass sheet, airy swell, settles square
    q(20.50, 'window_place_3', -11, 0.2)                     # the sheet drops back into the window, keys fade with it
    for k, t in enumerate((9.90, 11.50, 13.10, 14.70, 16.30)): q(t + 0.3, f'pencil_{[1, 4, 6, 2, 5][k]}', -3, (k - 2) * 0.05)   # red strike, green line writes itself
    q(16.90, 'toggle_on', -6)                                # file checkbox: Kept
    g = group()
    for k in range(4): q(17.00 + 0.16 * k, f'lens_tick_{k + 1}', -9, -0.3 + 0.2 * k, g)   # four cobalt keys copied off the lines, flying out toward the camera
    for k, (t, n) in enumerate(((18.45, 1), (18.60, 5), (18.75, 2), (18.90, 4))): q(t, f'bead_bounce_{n}', -8, -0.3 + 0.2 * k)   # they land over their words, rising pitch
    q(16.75, 'menu_open', -13)                               # caption blurs in
    q(22.00, 'breath_reverse', -7)                           # the whip up rushes into the cut, ends mid-motion


@scene('c6-antigravity')
def scene_c6_antigravity():                                 # ref/cues/c6-antigravity.md (film 280-302)
    q(0.85, 'lens_tick_3', -5)                               # the huge Antigravity type rushes through the lens
    q(1.90, 'window_place_1', -10); q(1.95, 'glass_touch_4', -12)   # and swings to rest: a soft landing
    q(3.30, 'air_soft_s', -14)                               # the camera pushes in close on the window
    typing(3.30, 4.40, 95, -5, cap=10, tail=0.4)             # ~95 characters in 1.1 s: a flurry
    q(4.55, 'ui_press_3', -5); q(4.90, 'sheet_slide_2', -13)   # send; composer glides down, bubble rises
    tiny(5.30, -14)                                          # chip "Không có skill"
    q(5.30, 'emoji_patter_1', -9)                            # the emoji-heavy post streams in: a flurry of sparkly ticks
    q(6.10, 'sheet_slide_1', -9); q(6.85, 'window_place_2', -11)   # the post lifts out as a thick white sheet and lands square
    rattle(10.20, 10.70, 12, -20)                            # every emoji starts to rattle, loose beads in a tin
    q(10.50, 'bubble_pop_6', -9)                             # chip flips to "Có skill" with its pink bead
    g = group()
    for t in (10.75, 11.00, 11.15, 11.30): q(t, pick('emoji_tap'), -9, rnd.uniform(-.7, .7), g)   # emoji come loose, a few at first
    q(11.35, 'emoji_patter_2', -7)                           # then a rush: they fall toward the camera
    ripple(11.40, 12.00, 10, -14, -0.7, 0.7)                 # a quarter bounce on the sheet's bottom rim
    q(12.25, 'emoji_patter_3', -12)                          # the last ones tumble out of frame
    q(11.90, 'cloth_move_s', -13)                            # the emoji-free text rewinds: a soft tape swish
    q(12.20, 'wave_ring_2', -13)                             # the sheet turns vivid pink: a warm, bright swell
    q(12.05, pick_at('check_tick', 12.05, 3.0), -10); q(12.33, pick_at('check_tick', 12.33, 3.0), -10)   # two small rows pop in: Ran vi_brief, vi_check
    q(12.55, 'bubble_pop_1', -11); q(12.85, 'bubble_pop_3', -12)   # palette and crayon pop onto the corners
    typing(12.60, 14.30, 60, -6, cap=5, tail=0.5)            # the poster text writes itself, calmer
    q(14.30, 'chime_1', -12, -0.2); q(14.48, 'chime_3', -12, 0.2)    # the caption: two very gentle chimes
    q(20.45, 'paper_crumple_1', -9); q(20.70, 'paper_fold_2', -12)   # the poster spins, shrinks and folds into the centre
    q(21.00, 'sub_swell', -13)                               # the world turns to cobalt: a warm, low swell
    q(21.25, 'glass_touch_1', -14)                           # the pink bead grows, pearl pop, hands off to d2


@scene('d2-proof')
def scene_d2_proof():                                       # ref/cues/d2-proof.md (film 302-316)
    q(0.05, 'color_burst', -9)                               # the bead bursts into 108 beads (music hit under it)
    rattle(0.05, 0.90, 22, -9, 3)                            # beads fly out in arcs and land in a grid
    q(0.55, 'air_soft_m', -12, 0.2)                          # background washes cobalt to mist
    tiny(0.90, -13)                                          # beat 1: caption
    q(1.30, 'ui_press_2', -11); q(1.42, 'check_tick_1', -12)  # chip "Không có skill" + number 79
    q(2.20, 'toggle_on', -8); q(2.38, 'check_tick_2', -12)    # chip "Có skill" + arrow + number
    ripple(2.30, 2.80, 12, -13)                              # beads flip slate to pink, left to right
    counter(2.40, 3.05, 16, -15)                             # 79 -> 106
    tiny(4.90, -13)                                          # beat 2: caption
    counter(4.90, 5.30, 28, -17, settle=False)               # all 106 beads turn slate: fast soft tick wave
    q(4.90, 'emoji_tap_2', -6, -0.5); q(4.94, 'emoji_tap_5', -7, 0.5)   # 2 pale beads pop away
    q(5.30, 'ui_press_1', -12)                               # chip Không có skill + 106
    pops(6.30, 6.75, 14, -9)                                 # 66 beads pop and vanish one by one
    q(6.20, 'dropdown_select_2', -8); tiny(6.36, -12)        # chip Có skill + arrow
    ripple(6.85, 7.50, 6, -11, 0.5, -0.1, rising=False)      # the 40 pink beads hop into a tidy block
    counter(6.40, 7.05, 12, -15, settle=False, descend=True) # 106 -> 40
    q(7.50, 'rail_glass_2', -11)                             # the block lands
    q(8.70, 'air_soft_s', -14)                               # text leaves
    tiny(8.90, -13)                                          # beat 3: caption
    ripple(8.90, 9.60, 10, -12)                              # 100 beads bounce into a bar, left to right
    q(9.30, 'ui_press_3', -12)                               # chip Không có skill + 80,4 %
    ripple(10.30, 11.20, 14, -12)                            # beads flip pink, left to right
    counter(10.40, 11.05, 15, -15)                           # 80,4 -> 94,6
    q(12.70, 'air_soft_s', -28)                              # text leaves
    q(13.75, 'riser_color', -14)                             # all beads gather in arcs, a rising glass rush (ends on the merge)
    q(13.75, 'glass_touch_2', -13); q(13.75, 'window_place_2', -18)   # merge into one bead: small soft glass click and thump


@scene('e1-end')
def scene_e1_end():                                         # ref/cues/e1-end.md (film 316-326)
    q(0.50, 'color_burst', -14); q(0.52, 'glass_tile_6', -13)    # the bead swells, ring bursts out
    q(0.88, 'scanner_sweep_s', -10)                          # the ê closes around the bead, clockwise
    q(1.00, 'window_place_1', -10); q(1.00, 'block_done', -8)   # the hat lands with a squashy bounce; warm chord
    q(1.55, 'cloth_move_s', -14, -0.2)                       # the mark slides to the left lock-up
    q(1.38, 'dropdown_select_1', -10); q(1.50, 'dropdown_select_2', -12)    # word and tagline pop out
    q(2.00, 'menu_open', -10)                                # field, label and button rise in
    q(2.70, 'glass_tile_5', -16)                             # light sweep over the hat
    tiny(2.70, -14); tiny(2.85, -14)
    typing(2.80, 4.30, 23, -7, cap=10, tail=0.6)             # zt-hky/vietnamese-drill typed
    q(4.30, 'ui_scroll', -15)                                # the pointer arrives on Add
    click(4.95, -7); q(5.05, 'ui_press_2', -11)               # Add


@scene('e2-loop')
def scene_e2_loop():                                        # ref/cues/e2-loop.md (film 326-332)
    pops(0.95, 1.60, 4, -16)                                 # mark, word, text lines dissolve
    q(2.00, 'air_soft_l', -11)                               # the camera dives into the field; the cobalt draws back like an exhale


# ------------------------------------------------------------------ checks
def check(cues):
    warn = []
    ev = sorted(cues, key=lambda c: c['t'])
    # 1. same file twice within 3 s (bulk groups are exempt from each other, not from single cues)
    last = {}
    for c in ev:
        p = last.get(c['sfx'])
        if p and c['t'] - p['t'] < 3.0 and not (c.get('_grp') and p.get('_grp')):
            warn.append(f'{c["sfx"]} twice within 3 s: {p["t"]:.2f} and {c["t"]:.2f}')
        last[c['sfx']] = c
    # 2. family share of the non-key events (a bulk group counts once)
    seen, fam = set(), Counter()
    for c in ev:
        f = family(c['sfx'])
        if f == 'kb': continue
        key = c.get('_grp') or id(c)
        if key in seen: continue
        seen.add(key); fam[f] += 1
    tot = sum(fam.values())
    for f, n in fam.most_common():
        if n / tot > 0.12: warn.append(f'family "{f}" is {100 * n / tot:.0f} % of {tot} non-key events ({n})')
    # 3. camera air / whooshes: more than 2 within any 6 s
    mv = [c['t'] for c in ev if family(c['sfx']) in MOVE_FAMILIES | {'oldwhoosh'}]
    for i in range(len(mv) - 2):
        if mv[i + 2] - mv[i] < 6.0: warn.append(f'3 air/whoosh sounds within 6 s: {mv[i]:.2f}, {mv[i + 1]:.2f}, {mv[i + 2]:.2f}')
    # 3b. the same family three times in a row within 4 s (single, non-bulk events of different pictures)
    same_kind = {'kb', 'rail', 'amb', 'mouse', 'block', 'write', 'check', 'bead', 'glass'}      # rows of one kind of event (assembling, writing, ticking)
    run = [c for c in ev if not c.get('_grp') and family(c['sfx']) not in same_kind]
    for i in range(len(run) - 2):
        f = family(run[i]['sfx'])
        if family(run[i + 1]['sfx']) == f == family(run[i + 2]['sfx']) and run[i + 2]['t'] - run[i]['t'] < 4.0 and run[i + 1]['t'] - run[i]['t'] > 1.0 and run[i + 2]['t'] - run[i + 1]['t'] > 1.0:
            warn.append(f'family "{f}" three times in a row: {run[i]["t"]:.2f}, {run[i + 1]["t"]:.2f}, {run[i + 2]["t"]:.2f}')
    # 4. key budget
    keys = sum(1 for c in ev if family(c['sfx']) == 'kb')
    if keys >= 140: warn.append(f'{keys} key sounds in the film (limit 139)')
    for c in ev:
        if not (0 <= c['t'] < TOTAL): warn.append(f'cue outside the film: {c["sfx"]} at {c["t"]}')
    return warn, keys, tot


def main():
    for sid, a, b in SCENES:
        cuef = os.path.join(V2, 'ref', 'cues', sid + '.md')
        fn = BUILDERS.get(sid); n0 = len(CUES); T0[0] = a; SCENE_ID[0] = sid
        if fn: fn()
        elif os.path.exists(cuef): print(f'NOTE  {sid}: cue file exists, mapping not written yet')
        else: print(f'NOTE  {sid}: no cue file yet')
        for c in CUES[n0:]:
            if not (a - 0.5 <= c['t'] <= b + 0.5): print(f'WARN  {sid}: cue {c["sfx"]} at scene second {c["t"] - a:.2f} is outside the scene (0-{b - a:g} s)')
    unknown = set(BUILDERS) - {s[0] for s in SCENES}
    if unknown: print('WARN  scenes not in index.html:', ', '.join(sorted(unknown)))
    warn, keys, tot = check(CUES)
    for w in warn: print('WARN ', w)
    out = [{k: v for k, v in c.items() if not k.startswith('_')} for c in sorted(CUES, key=lambda c: c['t'])]
    json.dump(out, open(OUT, 'w'), indent=0)
    print(f'{len(out)} cues ({keys} keys, {tot} non-key events) in {TOTAL:g} s -> {os.path.normpath(OUT)}')


if __name__ == '__main__':
    main()
