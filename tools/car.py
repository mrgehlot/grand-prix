# Builds the car body in Blender and writes public/car.bin for the game.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/car.py -- [picture.png]
# Model axes: +z forward, +y up, +x left, origin on the road under the centre of mass. Blender: (x, -z, y).
import bpy, bmesh, math, json, struct, sys, os
import numpy as np
from mathutils import Vector, Matrix
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ZF, ZR, RF, RR, TF, TR = 1.846, -1.554, .353, .36, .80, .76
pi = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
MATS = {}
def mat(name, col=(.5, .5, .5)):
    if name not in MATS: m = bpy.data.materials.new(name); m.diffuse_color = (*col, 1); MATS[name] = m
    return MATS[name]
B = lambda p: (p[0], -p[2], p[1])
def obj(name, verts, faces, m='paint', smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    me.materials.append(mat(m)); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o['smooth'] = smooth; return o
def cr(p, t): return .5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3)
def rows(sec, per):
    s = [np.array(list(r) + [0] * (9 - len(r)) if len(r) > 6 else r, float) for r in sec]; out = []
    for k in range(len(s) - 1):
        q = [s[max(0, k - 1)], s[k], s[k + 1], s[min(len(s) - 1, k + 2)]]
        for j in range(per): out.append(cr(q, j / per))
    return out + [s[-1]]
def loft(name, sec, ring=64, per=8, m='paint', shape=None, smooth=40):
    """sections: z, cx, cy, half width, up, down, exponent, undercut, lean (upper edge further forward)"""
    R = rows([list(s) + [0] * (9 - len(s)) for s in sec], per); V, F = [], []
    for z, cx, cy, hw, up, dn, n, uc, lean in R:
        for i in range(ring):
            a = i / ring * 2 * pi - pi / 2; c, s = math.cos(a), math.sin(a); e = 2 / max(n, .5); x = math.copysign(abs(c) ** e, c) * hw; y = math.copysign(abs(s) ** e, s)
            if y < 0 and uc and (cx == 0 or x * cx > 0): x -= math.copysign(uc * min(1, -y * 1.15) ** 1.3, x)
            zz = z + lean * y; y *= up if y > 0 else dn; p = (cx + x, cy + y, zz); V.append(shape(*p) if shape else p)
    n = len(R)
    for r in range(n - 1):
        for i in range(ring): j = (i + 1) % ring; F.append((r * ring + i, r * ring + j, (r + 1) * ring + j, (r + 1) * ring + i))
    F.append(tuple(range(ring))); F.append(tuple((n - 1) * ring + i for i in reversed(range(ring)))); return obj(name, V, F, m, smooth)
def wing(name, st, m='carbon', per=8, cn=12, camber=.09, smooth=50):
    """stations along the span: x, y, z of the leading edge, chord, angle, thickness"""
    st = [np.array(s, float) for s in st]; R = []
    for k in range(len(st) - 1):
        q = [st[max(0, k - 1)], st[k], st[k + 1], st[min(len(st) - 1, k + 2)]]
        for j in range(per): R.append(cr(q, j / per))
    R.append(st[-1]); T = [(1 - math.cos(i / cn * pi)) / 2 for i in range(cn + 1)]; prof = [(t, 1) for t in T] + [(t, -1) for t in T[-2:0:-1]]
    th = lambda t: 5 * (.2969 * math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1015 * t ** 4) + .012 * t
    V, F, M = [], [], len(prof)
    for x, y, z, c, a, tk in R:
        for t, s in prof: yy = (-camber * 4 * t * (1 - t) + s * th(t) * tk) * c; zz = -t * c; V.append((x, y + yy * math.cos(a) - zz * math.sin(a), z + zz * math.cos(a) + yy * math.sin(a)))
    for r in range(len(R) - 1):
        for i in range(M): j = (i + 1) % M; F.append((r * M + i, r * M + j, (r + 1) * M + j, (r + 1) * M + i))
    F += [tuple(range(M)), tuple((len(R) - 1) * M + i for i in reversed(range(M)))]; return obj(name, V, F, m, smooth)
mir = lambda st: [(-s[0], *s[1:]) for s in st[::-1] if s[0] != 0] + list(st)
def spline(pts, per=6, closed=False):
    P = [np.array(p, float) for p in pts]; n = len(P); out = []
    for k in range(n if closed else n - 1):
        g = (lambda i: P[i % n]) if closed else (lambda i: P[max(0, min(n - 1, i))])
        for j in range(per): out.append(cr([g(k - 1), g(k), g(k + 1), g(k + 2)], j / per))
    return out if closed else out + [P[-1]]
def sheet(name, pts, x, t, m='carbon', bend=None, cell=.05, bevel=.0025):
    """a flat plate cut to a side profile [z, y], divided into small cells so it can be bent and shaded"""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); vs = [bm.verts.new((0, p[1], p[0])) for p in pts]; f = bm.faces.new(vs)
    zs, ys = [p[0] for p in pts], [p[1] for p in pts]
    for ax, lo, hi in ((2, min(zs), max(zs)), (1, min(ys), max(ys))):
        k = lo + cell
        while k < hi - cell * .3: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, k, k), plane_no=(0, 1, 0) if ax == 1 else (0, 0, 1), dist=1e-5); k += cell
    bm.verts.index_update(); V = [tuple(v.co) for v in bm.verts]; F = [tuple(v.index for v in f.verts) for f in bm.faces]; E = [tuple(v.index for v in e.verts) for e in bm.edges if len(e.link_faces) == 1]; bm.free(); n = len(V); fn = bend or (lambda y, z: 0)
    W = [(x + fn(v[1], v[2]) + t / 2, v[1], v[2]) for v in V] + [(x + fn(v[1], v[2]) - t / 2, v[1], v[2]) for v in V]; o = obj(name, W, F + [tuple(i + n for i in reversed(f)) for f in F] + [(a, b, b + n, a + n) for a, b in E], m, 35); return o
def slab(name, pts, y, t, m='carbon', lift=None, cell=.06):
    """a flat panel cut to a plan shape [x, z]"""
    me = bmesh.new(); vs = [me.verts.new((p[0], 0, p[1])) for p in pts]; me.faces.new(vs); xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    for ax, lo, hi in ((0, min(xs), max(xs)), (2, min(zs), max(zs))):
        k = lo + cell
        while k < hi - cell * .3: bmesh.ops.bisect_plane(me, geom=me.verts[:] + me.edges[:] + me.faces[:], plane_co=(k, 0, k), plane_no=(1, 0, 0) if ax == 0 else (0, 0, 1), dist=1e-5); k += cell
    me.verts.index_update(); V = [tuple(v.co) for v in me.verts]; F = [tuple(v.index for v in f.verts) for f in me.faces]; E = [tuple(v.index for v in e.verts) for e in me.edges if len(e.link_faces) == 1]; me.free(); n = len(V); fn = lift or (lambda x, z: 0)
    return obj(name, [(v[0], y + fn(v[0], v[2]) + t / 2, v[2]) for v in V] + [(v[0], y + fn(v[0], v[2]) - t / 2, v[2]) for v in V], F + [tuple(i + n for i in reversed(f)) for f in F] + [(a, b, b + n, a + n) for a, b in E], m, 35)
def tube(name, pts, r, m='carbon', per=8, ring=14, sx=1., closed=False):
    P = spline(pts, per) if per > 1 else [np.array(p, float) for p in pts]; V, F = [], []; up = np.array([0, 1, 0.]); rad = r if callable(r) else (lambda t: r)
    for i, p in enumerate(P):
        d = P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]; d /= np.linalg.norm(d); a = np.cross(up, d); a = a / np.linalg.norm(a) if np.linalg.norm(a) > 1e-3 else np.array([1, 0, 0.]); b = np.cross(d, a); R = rad(i / (len(P) - 1))
        for k in range(ring): t = k / ring * 2 * pi; V.append(tuple(p + a * math.cos(t) * R * sx + b * math.sin(t) * R))
    for i in range(len(P) - 1):
        for k in range(ring): j = (k + 1) % ring; F.append((i * ring + k, i * ring + j, (i + 1) * ring + j, (i + 1) * ring + k))
    F += [tuple(range(ring)), tuple((len(P) - 1) * ring + k for k in reversed(range(ring)))]; return obj(name, V, F, m, 50)
def arm(name, a, b, w=.036, t=.010, m='arm'):
    """a streamlined rod: wide along the car, thin up and down, a little thicker where it joins"""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); f = np.array([0, 0, 1.]); f -= d * f.dot(d); f /= np.linalg.norm(f); u = np.cross(d, f); V, F, ring = [], [], 14; N = 6
    for i in range(N + 1):
        s = i / N; p = a + (b - a) * s; k = 1 + .35 * (abs(s - .5) * 2) ** 4
        for q in range(ring): c, e = math.cos(q / ring * 2 * pi), math.sin(q / ring * 2 * pi); V.append(tuple(p + f * (c * w if c > 0 else c * w * 1.5) * k + u * e * t * k * (1 if c > 0 else 1 + c * .55)))
    for i in range(N):
        for q in range(ring): j = (q + 1) % ring; F.append((i * ring + q, i * ring + j, (i + 1) * ring + j, (i + 1) * ring + q))
    F += [tuple(range(ring)), tuple(N * ring + q for q in reversed(range(ring)))]; return obj(name, V, F, m, 50)
def box(name, c, s, m='carbon', rx=0, ry=0, rz=0, bevel=0.):
    o = obj(name, [(x * s[0] / 2, y * s[1] / 2, z * s[2] / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, 30)
    o.data.transform(Matrix.Translation(B(c)) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(-rz, 4, 'Y') @ Matrix.Rotation(ry, 4, 'Z')); 
    if bevel: mod(o, 'BEVEL', width=bevel, segments=2, limit_method='NONE')
    return o
def mod(o, kind, **k):
    bpy.context.view_layer.objects.active = o; o.select_set(True); md = o.modifiers.new('m', kind)
    for a, v in k.items(): setattr(md, a, v)
    bpy.ops.object.modifier_apply(modifier=md.name); o.select_set(False); return o
def cut(o, cutter, lip=.0):
    for m in cutter.data.materials:
        if m.name not in [x.name for x in o.data.materials]: o.data.materials.append(m)
    n0 = len(o.data.polygons); mod(o, 'BOOLEAN', object=cutter, operation='DIFFERENCE', solver='EXACT', material_mode='TRANSFER'); bpy.data.objects.remove(cutter); 
    if len(o.data.polygons) < 50: raise Exception('cut removed everything: ' + o.name + ' ' + str(n0))
    return o
both = (1, -1)
PARTS = {k: [] for k in ('body', 'carbon', 'flapsF', 'flapR', 'halo', 'glass', 'light')}
add = lambda k, *o: PARTS[k].extend(o)
COL = {'paint': (1, 1, 1), 'carbon': (.0052, .0056, .0065), 'arm': (.008, .0085, .0095), 'dark': (.0012, .0012, .0014), 'wood': (.030, .016, .009), 'metal': (.19, .17, .15), 'heat': (.085, .05, .032), 'rubber': (.006, .006, .007), 'grey': (.06, .065, .07), 'yellow': (.55, .33, .01), 'red': (.45, .01, .012), 'white': (1, 1, 1), 'foam': (.011, .012, .014)}
for k, v in COL.items(): mat(k, v)
# ------------------------------------------------------------------ painted body
tub = loft('tub', [[2.79, 0, .205, .045, .018, .018, 2.2], [2.76, 0, .212, .084, .034, .032, 2.4], [2.62, 0, .228, .112, .05, .046, 2.7], [2.4, 0, .262, .128, .066, .064, 3.1], [2.12, 0, .318, .142, .088, .088, 3.5], [1.85, 0, .378, .160, .118, .120, 3.9], [1.5, 0, .425, .194, .155, .185, 4.1], [1.15, 0, .44, .246, .188, .25, 4.2], [.85, 0, .442, .302, .205, .298, 4.2], [.45, 0, .44, .330, .216, .33, 4.0], [.05, 0, .44, .338, .228, .33, 3.7], [-.15, 0, .44, .335, .242, .33, 3.3], [-.5, 0, .405, .32, .228, .31, 2.8], [-1.0, 0, .36, .235, .2, .27, 2.5], [-1.5, 0, .33, .142, .165, .2, 2.4], [-2.0, 0, .325, .085, .1, .1, 2.4], [-2.10, 0, .33, .06, .06, .06, 2.4]], ring=88, per=9)
# the seat opening: narrow at the front, shoulders wide, rounded everywhere
cp = loft('cp', [[.80, 0, .60, .10, .3, .2, 2.6], [.74, 0, .60, .162, .3, .262, 2.8], [.5, 0, .60, .212, .3, .285, 3.2], [.2, 0, .60, .236, .3, .285, 3.4], [-.02, 0, .60, .226, .3, .285, 3.2], [-.10, 0, .60, .17, .3, .24, 2.8]], ring=48, per=5, m='foam'); cut(tub, cp)
add('body', tub)
for s in both: # padded headrest and the raised cockpit sides
    add('carbon', loft('pad', [[.16, s * .262, .655, .012, .012, .02, 2.4], [.08, s * .262, .668, .026, .03, .04, 2.6], [-.08, s * .25, .682, .036, .045, .05, 2.8], [-.2, s * .17, .70, .05, .06, .06, 2.8], [-.24, s * .08, .705, .06, .05, .06, 2.6]], ring=20, per=4, m='foam'))
cover = loft('cover', [[-.115, 0, .808, .116, .112, .125, 2.7], [-.2, 0, .802, .132, .128, .2, 2.6], [-.4, 0, .762, .146, .172, .28, 2.5], [-.75, 0, .692, .140, .202, .28, 2.3], [-1.15, 0, .606, .112, .200, .24, 2.2], [-1.55, 0, .522, .078, .176, .19, 2.1], [-1.88, 0, .465, .062, .118, .12, 2.1], [-1.96, 0, .458, .060, .10, .10, 2.1]], ring=72, per=9)
cut(cover, loft('air', [[.0, 0, .806, .104, .101, .104, 2.9], [-.14, 0, .804, .098, .095, .10, 2.9], [-.34, 0, .775, .07, .07, .075, 2.4]], ring=40, per=4, m='dark')); cut(cover, loft('tail', [[-2.1, 0, .458, .050, .088, .088, 2.1], [-1.76, 0, .47, .042, .075, .075, 2.1]], ring=28, per=2, m='dark'))
for s in both: # cooling slots along the spine
    for i in range(8): z = -.56 - i * .07; w, c, u = (np.interp(-z, [.4, .75, 1.15], v) for v in ((.146, .140, .112), (.762, .692, .606), (.172, .202, .200))); cut(cover, box('sl', (s * w * .86, c + u * .47, z), (.05, .05, .022), 'dark', bevel=.005))
add('body', cover); add('body', sheet('fin', [(-.66, .865), (-1.0, .905), (-1.93, .885), (-2.0, .86), (-2.0, .6), (-1.9, .52), (-1.2, .66), (-.66, .8)], 0, .009, 'paint'))
add('carbon', sheet('split', [(-.11, .705), (-.11, .912), (-.19, .912), (-.19, .705)], 0, .007, 'carbon'))
for s in both: # sidepods: a wide mouth under a long upper lip, deep undercut, top running down to the floor at the back
    p = loft('pod', [[.50, s * .545, .498, .186, .088, .070, 3.8, 0, .060], [.44, s * .548, .496, .205, .104, .098, 3.7, .015, .052], [.30, s * .552, .488, .220, .120, .150, 3.5, .05, .03], [.05, s * .548, .468, .230, .132, .238, 3.2, .115, .01], [-.3, s * .528, .432, .228, .136, .290, 3.0, .150, 0], [-.7, s * .468, .382, .206, .126, .278, 2.8, .125, 0], [-1.05, s * .372, .325, .172, .108, .232, 2.6, .07, 0], [-1.4, s * .262, .270, .128, .084, .176, 2.4, .02, 0], [-1.70, s * .175, .245, .085, .055, .11, 2.2, 0, 0]], ring=72, per=9)
    cut(p, loft('mouth', [[.66, s * .548, .500, .172, .074, .060, 4.2, 0, .060], [.45, s * .550, .499, .172, .074, .060, 4.2, 0, .055], [.16, s * .545, .470, .120, .050, .050, 3.4]], ring=48, per=4, m='dark'))
    for i in range(9): z = -.10 - i * .082; cut(p, box('lv', (s * (.470 - i * .0185), .590 - i * .0195, z), (.155 - i * .006, .05, .020), 'dark', rx=.0, bevel=.004)) if i < 8 else None
    add('body', p); add('carbon', sheet('rad', [(.33, .44), (.33, .55), (.325, .55), (.325, .44)], s * .548, .30, 'grey', cell=.2))
    for i in range(5): add('carbon', box('vane', (s * .548, .455 + i * .022, .37), (.315, .003, .03), 'carbon'))
    # mirrors on two stalks
    add('body', loft('mirror', [[.795, s * .6, .705, .05, .018, .018, 3], [.775, s * .6, .705, .088, .034, .034, 3.2], [.73, s * .6, .705, .104, .041, .041, 3.8], [.692, s * .6, .705, .105, .042, .042, 4]], ring=36, per=4)); add('carbon', arm('ms', (s * .3, .618, .74), (s * .515, .700, .745), .020, .005), arm('ms', (s * .50, .590, .46), (s * .655, .668, .72), .018, .005)); add('body', sheet('mv', [(.80, .64), (.78, .775), (.70, .775), (.69, .64)], s * .722, .005, 'paint'))
    g = obj('glass', [(s * .6 - .09, .674, .6905), (s * .6 + .09, .674, .6905), (s * .6 + .09, .736, .6905), (s * .6 - .09, .736, .6905)], [(0, 1, 2, 3)], 'white'); add('glass', g)
# ------------------------------------------------------------------ front wing
main = [(0, .098, 2.80, .22, -.03, .11), (.13, .098, 2.80, .22, -.03, .11), (.30, .080, 2.795, .25, .02, .11), (.55, .068, 2.77, .265, .05, .10), (.76, .074, 2.72, .255, .06, .10), (.87, .092, 2.67, .235, .05, .10)]; add('carbon', wing('fw', mir(main), 'carbon', 7, 12, .08))
for s in both:
    o = lambda st: st if s > 0 else st[::-1]
    add('flapsF', wing('f1', o([(s * .118, .150, 2.655, .10, .22, .1), (s * .25, .140, 2.648, .125, .34, .1), (s * .5, .118, 2.615, .145, .42, .1), (s * .72, .118, 2.56, .145, .40, .1), (s * .862, .135, 2.505, .13, .34, .1)]), 'paint', 7, 10, .11), wing('f2', o([(s * .122, .196, 2.560, .075, .36, .1), (s * .25, .196, 2.540, .11, .52, .1), (s * .5, .182, 2.498, .135, .62, .1), (s * .72, .180, 2.440, .135, .58, .1), (s * .858, .188, 2.392, .12, .50, .1)]), 'paint', 7, 10, .12))
    bend = lambda y, z: s * (.018 * max(0, (2.62 - z) / .35) ** 2 + .055 * max(0, (y - .16) / .14) ** 2 * (1 if z < 2.6 else .5))
    add('body', sheet('epf', [(2.70, .045), (2.685, .11), (2.60, .215), (2.47, .282), (2.33, .300), (2.235, .296), (2.225, .18), (2.24, .045)], s * .875, .008, 'paint', bend, .035)); add('carbon', slab('foot', [(s * .868, 2.70), (s * .90, 2.66), (s * .945, 2.5), (s * .948, 2.28), (s * .868, 2.24)], .046, .007), sheet('pyl', [(2.72, .105), (2.70, .205), (2.545, .215), (2.545, .105)], s * .078, .011, 'carbon'), sheet('fen', [(2.60, .03), (2.60, .085), (2.45, .10), (2.40, .03)], s * .52, .005), sheet('fen', [(2.60, .03), (2.60, .085), (2.45, .10), (2.40, .03)], s * .68, .005))
    add('carbon', wing('dive', o([(s * .875, .155, 2.52, .15, .30, .08), (s * .905, .170, 2.50, .12, .34, .08), (s * .935, .182, 2.46, .07, .36, .08)]), 'carbon', 3, 8, .1)); add('carbon', box('adj', (s * .30, .176, 2.60), (.012, .05, .09), 'metal', bevel=.003), loft('ncam', [[2.36, s * .168, .325, .014, .01, .01, 2.2], [2.33, s * .168, .325, .028, .016, .016, 2.6], [2.24, s * .165, .325, .026, .015, .015, 2.6]], 16, 3, 'foam'), arm('nst', (s * .12, .322, 2.29), (s * .15, .325, 2.29), .02, .004))
# ------------------------------------------------------------------ rear wing
rw = lambda n, y, z, c, a, m, d=.0: wing(n, mir([(0, y - d, z, c, a, .11), (.22, y - d, z, c, a, .11), (.40, y - d * .35, z, c * .97, a * .95, .11), (.498, y + .004, z, c * .9, a * .85, .11)]), m, 6, 12, .11)
add('body', rw('rm', .772, -1.895, .245, .12, 'paint', .022)); add('flapR', rw('r1', .838, -2.095, .20, .42, 'paint', .010), rw('r2', .908, -2.24, .125, .62, 'paint', .004)); add('carbon', rw('rl', .60, -1.965, .10, .05, 'carbon'))
for s in both:
    bend = lambda y, z: s * (-.030 * max(0, (.62 - y) / .28) ** 2 - .012 * max(0, (y - .88) / .09) ** 2); add('body', sheet('epr', [(-1.865, .90), (-1.895, .945), (-1.96, .962), (-2.33, .962), (-2.375, .93), (-2.385, .66), (-2.335, .50), (-2.25, .41), (-2.10, .345), (-1.97, .40), (-1.90, .54), (-1.865, .68)], s * .510, .010, 'paint', bend, .045))
    for i in range(4): add('carbon', box('gill', (s * .517, .70 + i * .045, -1.93), (.004, .008, .07), 'dark', rx=.0))
    add('carbon', tube('neck', [(s * .052, .40, -1.93), (s * .052, .56, -1.90), (s * .052, .74, -1.855), (s * .052, .835, -1.90), (s * .052, .822, -1.985)], .013, 'carbon', 8, 12, .55), box('lit', (s * .512, .80, -2.385), (.012, .20, .010), 'red', bevel=.003))
add('carbon', loft('act', [[-2.02, 0, .865, .012, .012, .012, 2.2], [-2.06, 0, .868, .02, .02, .02, 2.6], [-2.18, 0, .895, .016, .016, .016, 2.4]], 16, 3, 'metal'))
# ------------------------------------------------------------------ floor, diffuser, turning vanes
edge = [(.0, 1.02), (.26, 1.02), (.40, .95), (.58, .80), (.69, .58), (.742, .25), (.752, -.25), (.746, -.55), (.700, -.60), (.700, -.70), (.744, -.74), (.735, -.95), (.62, -1.08), (.53, -1.20), (.505, -1.62), (0, -1.62)]
lift = lambda x, z: .050 * max(0, (z - .55) / .47) ** 2 + .016 * max(0, (abs(x) - .68) / .07) ** 2
add('carbon', slab('floor', edge + [(-x, z) for x, z in edge[-2:0:-1]], .052, .012, 'carbon', lift), slab('plank', [(-.15, 1.2), (.15, 1.2), (.15, -1.3), (-.15, -1.3)], .034, .012, 'wood'))
add('carbon', wing('diff', mir([(0, .318, -2.14, -.62, -.44, .03), (.3, .318, -2.14, -.62, -.44, .03), (.47, .305, -2.13, -.60, -.42, .03), (.525, .25, -2.10, -.54, -.34, .03)]), 'carbon', 6, 8, .06))
for x in (-.42, -.28, -.14, .14, .28, .42): add('carbon', sheet('stk', [(-1.5, .05), (-2.16, .05), (-2.155, .295), (-1.95, .235), (-1.7, .13)], x, .006, 'carbon', lambda y, z, x=x: x * .12 * max(0, (-1.6 - z) / .5)))
for s in both:
    add('carbon', sheet('dws', [(-1.66, .05), (-2.17, .05), (-2.16, .27), (-2.0, .29), (-1.8, .17)], s * .530, .007))
    for i, (x, h) in enumerate(((.22, .075), (.33, .085), (.44, .10), (.55, .12))): add('carbon', sheet('fence', [(1.03 - i * .075, .05), (1.02 - i * .075, .05 + h), (.80 - i * .06, .05 + h * .9), (.55, .05)], s * x, .005, 'carbon', lambda y, z, x=x: s * .10 * max(0, (.95 - z) / .5) ** 1.5))
    add('carbon', sheet('bb1', [(1.02, .06), (1.00, .30), (.92, .375), (.78, .40), (.62, .35), (.60, .06)], s * .600, .006, 'carbon', lambda y, z: s * (.10 * (1.0 - z) + .03 * math.sin(y * 9))), sheet('bb2', [(.86, .06), (.84, .26), (.74, .30), (.62, .06)], s * .69, .005, 'carbon', lambda y, z: s * .12 * (.86 - z)))
    for i in range(3): add('carbon', slab('slat', [(s * .47, .96 - i * .03), (s * .655, .90 - i * .05), (s * .66, .86 - i * .05), (s * .47, .92 - i * .03)], .17 + i * .07, .005, 'carbon'))
    add('carbon', wing('edge', ([(s * .738, .098, .10, .30, .03, .05), (s * .772, .110, .06, .26, .03, .05), (s * .792, .088, .0, .20, .03, .05)])[::s], 'carbon', 4, 8, .05), wing('edge2', ([(s * .735, .095, -.30, .22, .05, .05), (s * .775, .106, -.32, .19, .05, .05)])[::s], 'carbon', 3, 8, .05))
    for z in (.02, -.15, -.36, -.47): add('carbon', box('stay', (s * .745, .078, z), (.006, .05, .018), 'metal'))
    # ------------------------------------------------------------------ suspension, brake ducts, wheel vanes
    hx, rx = s * (TF - .175), s * (TR - .215)
    add('carbon', arm('a', (s * .150, .470, 2.02), (hx, .490, ZF + .02)), arm('a', (s * .185, .455, 1.46), (hx, .490, ZF - .02)), arm('a', (s * .135, .255, 2.04), (hx, .190, ZF + .03)), arm('a', (s * .185, .245, 1.44), (hx, .190, ZF - .03)), arm('a', (s * .165, .505, 1.77), (hx, .225, ZF), .026, .012), arm('a', (s * .150, .345, 2.10), (hx, .330, ZF + .13), .024, .009))
    add('carbon', arm('a', (s * .130, .440, -1.16), (rx, .495, ZR + .03)), arm('a', (s * .085, .430, -1.86), (rx, .495, ZR - .04)), arm('a', (s * .150, .225, -1.06), (rx, .195, ZR + .05)), arm('a', (s * .085, .215, -1.92), (rx, .195, ZR - .06)), arm('a', (s * .085, .335, ZR), (rx, RR, ZR), .030, .026, 'metal'), arm('a', (s * .120, .520, -1.28), (rx, .245, ZR + .02), .026, .012), arm('a', (s * .09, .30, -1.90), (rx, .30, ZR - .13), .022, .009))
    for cx, r, z, y, w, n in ((s * (TF - .165), .222, ZF, RF, .055, 'f'), (s * (TR - .205), .226, ZR, RR, .06, 'r')): # the drum inside each wheel
        q = tube('drum', [(cx - s * w, y, z), (cx, y, z), (cx + s * w, y, z)], lambda t, r=r: r, 'carbon', 2, 36); add('carbon', q)
    add('carbon', loft('duct', [[2.13, s * .585, .36, .024, .085, .085, 3.4], [2.05, s * .588, .36, .030, .10, .10, 3.2], [1.92, s * .60, .355, .028, .09, .09, 2.8]], 24, 3, 'carbon'), obj('dm', [(s * .585 + a * .017, .36 + b * .07, 2.133) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], 'dark'), loft('ductr', [[-1.24, s * .515, .37, .026, .10, .10, 3.2], [-1.32, s * .52, .37, .030, .11, .11, 3.0], [-1.45, s * .53, .365, .026, .1, .1, 2.8]], 24, 3, 'carbon'), obj('dm', [(s * .515 + a * .018, .37 + b * .083, -1.237) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], 'dark'))
    add('carbon', sheet('wv', [(1.60, .10), (1.56, .36), (1.50, .47), (1.40, .47), (1.36, .12)], s * .605, .005, 'carbon', lambda y, z: s * .25 * (1.6 - z)), sheet('wv', [(-1.80, .07), (-1.83, .30), (-1.93, .32), (-1.96, .07)], s * .545, .005))
    for i in range(3): add('carbon', wing('bw', ([(s * .505, .30 + i * .085, -1.80, .09, .25, .06), (s * .585, .30 + i * .085, -1.80, .075, .25, .06)])[::s], 'carbon', 2, 6, .08))
# ------------------------------------------------------------------ halo and small parts
add('halo', tube('hoop', [(.322, .625, -.25), (.326, .74, -.12), (.320, .825, .08), (.296, .860, .34), (.222, .868, .60), (.115, .868, .735), (0, .868, .775), (-.115, .868, .735), (-.222, .868, .60), (-.296, .860, .34), (-.320, .825, .08), (-.326, .74, -.12), (-.322, .625, -.25)], lambda t: .0215 + .006 * abs(t * 2 - 1) ** 3, 'white', 10, 18, 1.25), loft('post', [[1.02, 0, .60, .012, .04, .04, 2.2], [.97, 0, .665, .0135, .05, .05, 2.2], [.90, 0, .745, .0145, .06, .06, 2.2], [.82, 0, .825, .016, .05, .06, 2.2], [.775, 0, .862, .02, .025, .03, 2.2]], 20, 5, 'white'))
add('carbon', sheet('hw', [(.765, .893), (.60, .897), (.60, .889), (.765, .886)], 0, .30, 'foam', cell=.3) if False else loft('hw', [[.70, 0, .888, .10, .006, .006, 3], [.60, 0, .888, .15, .007, .006, 3], [.52, 0, .887, .15, .004, .004, 3]], 20, 3, 'foam'))
add('carbon', loft('tcam', [[-.09, 0, .945, .018, .010, .018, 2.4], [-.13, 0, .952, .052, .019, .024, 3], [-.20, 0, .952, .062, .022, .026, 3.2], [-.31, 0, .944, .05, .016, .03, 3]], 24, 4, 'yellow' if False else 'foam'), sheet('ant', [(1.42, .60), (1.40, .70), (1.375, .70), (1.35, .60)], 0, .004, 'carbon', cell=.2), tube('pitot', [(0, .56, 1.60), (0, .685, 1.62), (0, .695, 1.66), (0, .695, 1.74)], .0045, 'metal', 4, 8), tube('ant2', [(.06, .62, 1.12), (.06, .70, 1.10)], .003, 'carbon', 1, 6), loft('gps', [[1.22, 0, .632, .02, .008, .01, 2.6], [1.17, 0, .638, .028, .010, .012, 2.8], [1.11, 0, .64, .02, .007, .012, 2.6]], 16, 2, 'foam'))
add('carbon', tube('exh', [(0, .50, -1.80), (0, .505, -1.95), (0, .515, -2.07)], lambda t: .056, 'heat', 3, 28)); d = loft('exd', [[-2.074, 0, .515, .049, .049, .049, 2], [-2.072, 0, .515, .049, .049, .049, 2]], 24, 1, 'dark'); add('carbon', d)
add('carbon', loft('crash', [[-2.02, 0, .33, .07, .075, .075, 3], [-2.10, 0, .335, .062, .068, .068, 3.4], [-2.16, 0, .335, .058, .064, .064, 4]], 24, 2, 'carbon'), loft('jack', [[-2.15, 0, .262, .012, .012, .012, 2], [-2.19, 0, .262, .012, .012, .012, 2]], 12, 1, 'metal'), loft('tow', [[1.56, .0, .588, .010, .016, .02, 2], [1.53, 0, .588, .010, .016, .02, 2]], 12, 1, 'red')); add('light', box('lamp', (0, .345, -2.166), (.085, .10, .010), 'white', bevel=.004))
# ------------------------------------------------------------------ finish: soft edges, join, shade in the corners
for k, L in PARTS.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in L:
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(o.get('smooth', 40))) if False else None; o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(o.get('smooth', 40))); o.select_set(False)
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; j.name = k; PARTS[k] = j; bm = bmesh.new(); bm.from_mesh(j.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=2e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(j.data); bm.free(); print(k, len(j.data.polygons), 'triangles')
occ = []
for s in both:
    for x, r, z, w in ((TF, RF, ZF, .14), (TR, RR, ZR, .18)): occ.append(tube('wheel', [(s * x - w, r, z), (s * x, r, z), (s * x + w, r, z)], r, 'rubber', 1, 32))
bpy.ops.mesh.primitive_plane_add(size=14); occ.append(bpy.context.object)
SC.render.engine = 'CYCLES'; SC.cycles.samples = 96; SC.cycles.device = 'CPU'; w = bpy.data.worlds.new('w'); SC.world = w; w.light_settings.distance = .55
def bake(o):
    me = o.data; a = me.color_attributes.new('ao', 'BYTE_COLOR' if False else 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); b = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', b); lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', lv); nr = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nr); q = np.round(nr.reshape(-1, 3) * 20).astype(np.int64) + 32; key = ((lv * 64 + q[:, 0]) * 64 + q[:, 1]) * 64 + q[:, 2]; _, ix = np.unique(key, return_inverse=True); ix = ix.reshape(-1); b = b.reshape(-1, 4)[:, 0]
    return (np.bincount(ix, b) / np.bincount(ix))[ix] # one shade per corner of the surface, not one per triangle
AZ0, ALEN, AH = -2.75, 5.8, 1.45
def dump(o, name, ao, meta, blob, quant=True):
    me = o.data; n = len(me.polygons); lv = np.empty(n * 3, np.int32); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[lv]; nr = np.empty(n * 9, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); fn = np.empty(n * 3, np.float32); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3); mi = np.empty(n, np.int32); me.polygons.foreach_get('material_index', mi)
    P = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1); N = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1); G = np.stack([fn[:, 0], fn[:, 2], -fn[:, 1]], 1); cols = np.array([COL[m.name] for m in me.materials], np.float32)[mi]; painted = np.array([m.name in ('paint', 'white') for m in me.materials])[mi]
    C = np.repeat(cols, 3, 0) * ao[:, None]; C = np.clip(C, 0, 1) ** (1 / 2.2); z = (P[:, 2] - AZ0) / ALEN; top = np.repeat((np.abs(G[:, 1]) > .8) | (np.abs(G[:, 1]) > np.abs(G[:, 0]) * 1.9), 3); lx = np.repeat(G[:, 0], 3) > 0
    u = np.where(top, z, np.where(lx, 1 - z, z)); v = np.where(top, (P[:, 0] / AH + .5) / 3, np.where(lx, 2 / 3, 1 / 3) + np.minimum(.999, P[:, 1] / AH) / 3); pm = np.repeat(painted, 3)
    rec = np.zeros(n * 3, dtype=[('p', '<i2', 4), ('n', '<i2', 4), ('c', 'u1', 4), ('t', '<u2', 2)]); rec['p'][:, :3] = np.round(P / 3 * 32767); rec['n'][:, :3] = np.round(np.round(N, 3) * 32767); rec['c'][:, :3] = np.round(C * 255); rec['c'][:, 3] = np.where(pm, 255, 0); rec['t'][:, 0] = np.round(np.clip(u, 0, 1) * 65535); rec['t'][:, 1] = np.round(np.clip(v, 0, 1) * 65535)
    uq, ix = np.unique(rec.view('V24'), return_inverse=True); ix = ix.reshape(-1); order = np.full(len(uq), -1); k = 0; out = np.empty(len(ix), np.uint32)
    for i, q in enumerate(ix):
        if order[q] < 0: order[q] = k; k += 1
        out[i] = order[q]
    vb = uq[np.argsort(order)]; big = len(uq) > 65535; ib = out.astype('<u4' if big else '<u2'); off = sum(len(b) for b in blob); a = vb.tobytes(); b = ib.tobytes(); b += b'\0' * (-len(b) % 4); blob += [a, b]; meta.append({'name': name, 'v': [off, len(uq)], 'i': [off + len(a), len(ib), 4 if big else 2]}); print(name, len(uq), 'points', n, 'triangles')
AO = {}
meta, blob = [], []
for k, o in PARTS.items(): AO[k] = np.ones(len(o.data.loops)) if k in ('glass', 'light') else np.clip(bake(o) * 1.04, 0, 1)
for k, o in PARTS.items(): dump(o, k, AO[k], meta, blob)
# lighter versions: 1 for phones and the cars behind the nearest, 0 for cars further away
for lv, k, ratio in [(1, 'body', .30), (1, 'carbon', .42), (1, 'flapsF', .4), (1, 'flapR', .4), (1, 'halo', .4), (0, 'body', .085), (0, 'carbon', .085), (0, 'flapsF', .14), (0, 'flapR', .14), (0, 'halo', .12)]:
    o = PARTS[k]; c = o.copy(); c.data = o.data.copy(); SC.collection.objects.link(c); a = c.data.color_attributes['ao']; buf = np.ones((len(a.data), 4), np.float32); buf[:, :3] = AO[k][:, None]; a.data.foreach_set('color', buf.ravel()); bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(c.data); bm.free(); mod(c, 'DECIMATE', ratio=ratio); bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(c.data); bm.free(); c.data.set_sharp_from_angle(angle=math.radians(45)); a = c.data.color_attributes['ao']; b = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', b); dump(c, k + str(lv), np.clip(b.reshape(-1, 4)[:, 0], 0, 1), meta, blob); bpy.data.objects.remove(c)
h = json.dumps(meta).encode(); h += b' ' * (-(len(h) + 4) % 4); os.makedirs(ROOT + '/public', exist_ok=True); open(ROOT + '/public/car.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blob)); print('wrote car.bin', os.path.getsize(ROOT + '/public/car.bin'))
if ARG: # a studio picture to check the shape
    for m, c, r, me_ in (('paint', (.02, .05, .22), .25, .2), ('carbon', (.02, .02, .022), .35, 0), ('arm', (.02, .02, .022), .35, 0), ('dark', (.002, .002, .002), .9, 0), ('white', (.05, .08, .25), .25, 0), ('foam', (.02, .02, .025), .8, 0), ('metal', (.5, .48, .45), .3, 1), ('rubber', (.015, .015, .015), .8, 0)):
        x = MATS[m]; x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me_
        if m == 'paint': b.inputs['Coat Weight'].default_value = 1
    w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .82, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9; sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3; so = bpy.data.objects.new('s', sun); so.rotation_euler = (.7, .5, .4); SC.collection.objects.link(so); SC.cycles.samples = 40; SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = 1500, 800; cam = bpy.data.cameras.new('c'); cam.lens = 50; co = bpy.data.objects.new('c', cam); SC.collection.objects.link(co); SC.camera = co; SC.view_settings.view_transform = 'AgX'
    for i, (e, t) in enumerate((((3.6, 1.35, 4.6), (0, .38, .35)), ((3.2, 1.7, -4.6), (0, .42, -.5)))): p, q = Vector(B(e)), Vector(B(t)); co.location = p; co.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler(); SC.render.filepath = ARG[0] + f'{i}.png'; bpy.ops.render.render(write_still=True)
