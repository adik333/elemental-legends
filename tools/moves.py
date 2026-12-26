"""Builds assets/moves.js: short pieces of real recorded movement for the heroes.
Source: CMU Graphics Lab motion capture database (free for any use), BVH copies by B. Hahne.
  python3 -I tools/moves.py <folder with NN_MM.bvh>      missing files are fetched
Mixamo works too: put "Sprint.fbx" (FBX Binary, Without Skin, 30 fps) into the same folder and name it in the table, 'sprint': ('Sprint.fbx', 0, .7, 1, dict(face=.1, loop=1)).
Bones are stored as world turns away from the T-pose; the game skeleton rests with every bone unrotated, so they fit it directly."""
import base64, gzip, json, os, struct, sys, urllib.request, zlib
import numpy as np
SRC = 'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/%03d/%s.bvh'
FPS = 30
BONES = [('Hips', 'Hips'), ('Spine', 'LowerBack'), ('Spine1', 'Spine'), ('Spine2', 'Spine1'), ('Neck', 'Neck'), ('Head', 'Head')] + [(s + a, s + a) for s in ('Left', 'Right') for a in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
LEG, ANKLE, REST = 88.98, 8.44, 103.99  # the game skeleton, cm
RH, LH, RF, LF = 'RightHand', 'LeftHand', 'RightFoot', 'LeftFoot'
# name: file, from, to, speed, then: to before from plays it backwards; hit = (about when, which limb) also sets the direction; face = when the body looks forward; still = drop travel; air = height comes from the game; loop
C = {
  # fire: karate drives and kicks
  'punchR': ('135_09', 2.05, 3.15, 1.15, dict(hit=(2.65, RH))), 'punchL': ('135_09', 4.1, 5.1, 1.15, dict(hit=(4.65, LH))),
  'kickF': ('135_04', 2.65, 3.75, 1.2, dict(hit=(3.1, RF))), 'kickR': ('135_07', .55, 1.75, 1.2, dict(hit=(1.0, RF))), 'kickS': ('135_11', 2.35, 3.45, 1.2, dict(hit=(2.8, RF))), 'kickJ': ('90_05', 1.95, 3.0, 1, dict(hit=(2.57, LF), air=1)),
  # earth: rooted stances
  'low': ('135_05', 2.45, 3.5, 1.15, dict(hit=(3.0, LH))), 'lunge': ('135_02', 8.05, 9.35, 1.2, dict(hit=(8.7, RH))), 'stomp': ('135_02', 14.75, 16.7, 1.35, dict(hit=(15.6, LH))), 'drive': ('135_06', 2.3, 3.7, 1.2, dict(hit=(3.0, RH))),
  # water: tai chi, played faster
  'flowL': ('12_04', 27.9, 33.0, 4.2, dict(hit=(31.0, LH))), 'flowR': ('12_04', 35.6, 40.2, 4.2, dict(hit=(38.7, RH))), 'flowW': ('12_04', 65.6, 73.0, 4.8, dict(hit=(70.0, RH))), 'flowS': ('12_04', 91.6, 98.2, 4.4, dict(hit=(96.6, RH))), 'flowC': ('12_04', 44.4, 52.6, 4.6, dict(hit=(50.9, LH))),
  # air: dance and leaps
  'open': ('05_02', 3.6, 5.0, 1.3, dict(hit=(4.4, LH))), 'turn': ('05_02', 5.0, 6.35, 1.25, dict(face=5.55)), 'jete': ('05_06', 3.25, 4.45, 1.1, dict(face=3.8, air=1)), 'sweep': ('05_06', 4.95, 6.45, 1.35, dict(hit=(5.7, LH))), 'spinJ': ('75_16', 1.55, 2.55, 1.05, dict(face=2.4, air=1)), 'whirl': ('87_01', 1.4, 3.05, 1.2, dict(face=1.5, air=1)),
  # storm: open-hand cuts and quick jabs
  'cutR': ('135_10', 1.65, 2.75, 1.15, dict(hit=(2.3, RH))), 'cutL': ('135_10', 3.25, 4.3, 1.15, dict(hit=(3.8, LH))), 'jabL': ('143_23', .3, 1.0, 1, dict(hit=(.62, LH))), 'jabR': ('143_23', 1.0, 1.75, 1, dict(hit=(1.25, RH))), 'point': ('144_28', .45, 2.0, 1.2, dict(hit=(1.05, RH))),
  # acrobatics
  'flip': ('88_01', .2, 1.2, 1, dict(face=.2, air=1)), 'back': ('87_03', .9, 1.8, 1, dict(face=.95, air=1)), 'back2': ('90_08', 1.4, 2.3, 1, dict(face=1.45, air=1)), 'front': ('87_03', 1.62, .93, 1, dict(face=.95, air=1)), 'layout': ('88_06', .15, 1.1, 1, dict(face=.2, air=1)), 'twist': ('85_01', 4.1, 5.7, 1.2, dict(face=4.1, air=1)), 'cart': ('88_04', 5.05, 6.05, 1, dict(face=5.1, still=1)), 'cart2': ('49_06', 1.4, 3.3, 1.5, dict(face=1.5, still=1)), 'roll': ('127_23', .3, 1.95, 1.75, dict(face=.3, still=1)), 'roll2': ('128_10', .4, 2.3, 1.9, dict(face=.4, still=1)),
  # falling and getting up
  'fallB': ('90_18', .55, 1.75, 1.1, dict(face=.55)), 'fallF': ('128_09', .3, 1.4, 1.1, dict(face=.3, still=1)), 'upB': ('140_08', 1.3, 5.3, 2.6, dict(face=5.2)), 'upB2': ('139_18', 1.0, 4.6, 2.5, dict(face=4.5)), 'upF': ('140_01', 1.0, 4.4, 2.3, dict(face=4.3)), 'upF2': ('139_16', 1.2, 3.7, 1.7, dict(face=3.6)),
  # jumping, starting, stopping
  'jump': ('118_10', 1.25, 1.95, 1.2, dict(face=1.3, air=1)), 'land': ('16_03', 1.98, 2.95, 1.1, dict(face=2.0, still=1)), 'stop': ('143_02', .35, 1.3, 1.1, dict(face=1.2, still=1)), 'start': ('143_03', 1.05, 1.6, 1, dict(face=1.05, still=1)),
  # how each art stands ready
  'sFire': ('135_04', .8, 2.4, 1, dict(face=1.5, loop=1)), 'sEarth': ('135_02', 13.3, 14.3, .7, dict(face=13.8, loop=1)), 'sWater': ('12_04', 84.0, 87.6, 1.6, dict(face=85.5, loop=1)), 'sAir': ('05_02', .2, 2.6, 1, dict(face=1.5, loop=1)), 'sStorm': ('135_10', 2.35, 3.2, .8, dict(face=2.8, loop=1)),
}
def rot(a):
    z, y, x = [np.radians(a[..., i]) for i in range(3)]; cz, sz, cy, sy, cx, sx = np.cos(z), np.sin(z), np.cos(y), np.sin(y), np.cos(x), np.sin(x)
    M = np.empty(a.shape[:-1] + (3, 3)); M[..., 0, 0] = cz * cy; M[..., 0, 1] = cz * sy * sx - sz * cx; M[..., 0, 2] = cz * sy * cx + sz * sx; M[..., 1, 0] = sz * cy; M[..., 1, 1] = sz * sy * sx + cz * cx; M[..., 1, 2] = sz * sy * cx - cz * sx; M[..., 2, 0] = -sy; M[..., 2, 1] = cy * sx; M[..., 2, 2] = cy * cx; return M
def quat(M):
    t = np.trace(M, axis1=-2, axis2=-1); q = np.empty(M.shape[:-2] + (4,)); q[..., 3] = 1 + t
    c = [q[..., 3], 1 + M[..., 0, 0] - M[..., 1, 1] - M[..., 2, 2], 1 - M[..., 0, 0] + M[..., 1, 1] - M[..., 2, 2], 1 - M[..., 0, 0] - M[..., 1, 1] + M[..., 2, 2]]; k = np.argmax(np.stack(c, -1), -1)
    a, b, d = M[..., 2, 1] - M[..., 1, 2], M[..., 0, 2] - M[..., 2, 0], M[..., 1, 0] - M[..., 0, 1]; e, f, g = M[..., 0, 1] + M[..., 1, 0], M[..., 0, 2] + M[..., 2, 0], M[..., 1, 2] + M[..., 2, 1]
    o = np.stack([np.stack([a, b, d, c[0]], -1), np.stack([c[1], e, f, a], -1), np.stack([e, c[2], g, b], -1), np.stack([f, g, c[3], d], -1)], -2); q = np.take_along_axis(o, k[..., None, None].repeat(4, -1), -2)[..., 0, :]; return q / np.linalg.norm(q, axis=-1, keepdims=True)
mem = {}
def fbx(path):
    """Bones of a binary FBX: name, parent, PreRotation, rest, curves of rotation and travel."""
    b = open(path, 'rb').read(); assert b[:18] == b'Kaydara FBX Binary', 'FBX Binary is needed'; big = struct.unpack_from('<I', b, 23)[0] >= 7500; hf, hs = ('<QQQB', 25) if big else ('<IIIB', 13)
    def prop(i):
        t = chr(b[i]); i += 1
        if t in 'YCIFDL': f = '<' + dict(Y='h', C='?', I='i', F='f', D='d', L='q')[t]; return struct.unpack_from(f, b, i)[0], i + struct.calcsize(f)
        if t in 'SR': n = struct.unpack_from('<I', b, i)[0]; return b[i + 4:i + 4 + n], i + 4 + n
        n, enc, size = struct.unpack_from('<III', b, i); raw = b[i + 12:i + 12 + (size if enc else n * dict(f=4, d=8, l=8, i=4, b=1)[t])]; return np.frombuffer(zlib.decompress(raw) if enc else raw, dict(f='<f4', d='<f8', l='<i8', i='<i4', b='u1')[t]), i + 12 + len(raw)
    def nodes(i, end):
        out = []
        while i < end:
            e, n, _, k = struct.unpack_from(hf, b, i)
            if not e: break
            i += hs; name = b[i:i + k].decode(); i += k; P = []
            for _ in range(n): v, i = prop(i); P.append(v)
            out.append((name, P, nodes(i, e) if i < e else [])); i = e
        return out
    T = {n: (p, c) for n, p, c in nodes(27, len(b) - 160)}; sub = lambda c, n: next((q for q in c if q[0] == n), (n, [], [])); J, AN, AC = {}, {}, {}
    for n, p, c in T['Objects'][1]:
        if n == 'Model': J[p[0]] = dict(name=p[1].split(b'\0')[0].decode().split(':')[-1], par=None, cur={}, **{q[1][0].decode(): np.array(q[1][4:7], float) for q in sub(c, 'Properties70')[2] if q[1][0] in (b'PreRotation', b'Lcl Rotation', b'Lcl Translation')})
        elif n == 'AnimationCurveNode': AN[p[0]] = {}
        elif n == 'AnimationCurve': AC[p[0]] = (sub(c, 'KeyTime')[1][0] / 46186158000., sub(c, 'KeyValueFloat')[1][0].astype(float))
    for _, p, _ in T['Connections'][1]:
        if p[1] in AC and p[2] in AN: AN[p[2]]['XYZ'.index(p[3].decode()[-1])] = AC[p[1]]
    for _, p, _ in T['Connections'][1]:
        if p[1] in J and p[2] in J: J[p[1]]['par'] = p[2]
        elif p[1] in AN and p[2] in J and len(p) > 3: J[p[2]]['cur'].setdefault(p[3].decode(), AN[p[1]])
    return J
def load_fbx(path):
    J = fbx(path); J = {k: j for k, j in J.items() if 'Hips' in j['name'] or j['par'] in J}; t1 = max((c[0][-1] for j in J.values() for q in j['cur'].values() for c in q.values()), default=0); dt = 1 / 60; ts = np.arange(int(t1 / dt) + 1) * dt; n = len(ts); W, R, X, ix = [], [], [], {}
    E = lambda v: rot(np.stack([v[..., 2], v[..., 1], v[..., 0]], -1))
    def key(j, what): d = j.get(what, np.zeros(3)); return np.stack([np.interp(ts, *j['cur'][what][i]) if i in j['cur'].get(what, {}) else np.full(n, d[i]) for i in range(3)], -1)
    def go(k):
        j = J[k]
        if j['name'] in ix: return ix[j['name']]
        q = go(j['par']) if j['par'] in J and 'Hips' not in j['name'] else None; pre = E(j.get('PreRotation', np.zeros(3))); L = pre @ E(key(j, 'Lcl Rotation')); T = key(j, 'Lcl Translation')
        if q is None: W.append(L); R.append(pre); X.append(T)
        else: W.append(W[q] @ L); R.append(R[q] @ pre); X.append(X[q] + np.einsum('nij,nj->ni', W[q], T))
        ix[j['name']] = len(W) - 1; return ix[j['name']]
    for k in list(J):
        if any(J[k]['name'] == a for a, _ in BONES): go(k)
    P = [np.zeros(3)] * len(W)  # where the bones rest; arms and legs that do not rest straight are straightened, as ours do
    for j in J.values():
        i = ix.get(j['name']); q = ix.get(J[j['par']]['name']) if j['par'] in J else None
        if i is not None and q is not None: P[i] = P[q] + R[q] @ j.get('Lcl Translation', np.zeros(3))
    for s, sx in (('Left', 1), ('Right', -1)):
        for a, c, d in (('Arm', 'ForeArm', (sx, 0, 0)), ('ForeArm', 'Hand', (sx, 0, 0)), ('UpLeg', 'Leg', (0, -1, 0)), ('Leg', 'Foot', (0, -1, 0))):
            u = P[ix[s + c]] - P[ix[s + a]]; u /= np.linalg.norm(u); d = np.array(d, float); v = np.cross(d, u); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R[ix[s + a]] = (np.eye(3) + K + K @ K / (1 + d @ u)).T @ R[ix[s + a]]
    W = np.stack([w @ r.T for w, r in zip(W, R)], 1); X = np.stack(X, 1); leg = sum(np.linalg.norm(X[0, ix['Left' + b]] - X[0, ix['Left' + a]]) for a, b in (('UpLeg', 'Leg'), ('Leg', 'Foot'))); an = np.minimum(X[:, ix['LeftFoot'], 1], X[:, ix['RightFoot'], 1]); return ({c: ix[g] for g, c in BONES}, W, X, dt, LEG / leg, np.percentile(an, 12))
def load(D, n):
    if n in mem: return mem[n]
    if n.lower().endswith('.fbx'): mem[n] = load_fbx(os.path.join(D, n)); return mem[n]
    p = os.path.join(D, n + '.bvh')
    if not os.path.exists(p): urllib.request.urlretrieve(SRC % (int(n.split('_')[0]), n), p)
    head, body = open(p).read().split('MOTION'); names, par, off, st, cur = [], [], [], [], -1
    for l in head.splitlines():
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): par.append(st[-1] if st else -1); names.append(w[1]); cur = len(names) - 1
        elif w[0] == 'End': cur = -9
        elif w[0] == '{': st.append(cur)
        elif w[0] == '}': st.pop()
        elif w[0] == 'OFFSET' and st[-1] >= 0 and len(off) < len(names): off.append([float(x) for x in w[1:4]])
    R = body.split('\n'); dt = float([r for r in R if 'Frame Time' in r][0].split()[-1]); A = np.array([[float(v) for v in r.split()] for r in R if r.strip() and r[0] not in 'F'])
    P = A[:, :3]; L = rot(A[:, 3:].reshape(len(A), len(names), 3)); W = np.empty_like(L); X = np.empty((len(A), len(names), 3)); off = np.array(off)
    for j, q in enumerate(par):
        if q < 0: W[:, j] = L[:, j]; X[:, j] = P
        else: W[:, j] = W[:, q] @ L[:, j]; X[:, j] = X[:, q] + np.einsum('nij,j->ni', W[:, q], off[j])
    ix = {n: i for i, n in enumerate(names)}; leg = np.linalg.norm(off[ix['LeftLeg']]) + np.linalg.norm(off[ix['LeftFoot']]); T = W[0].copy(); W, X = W[1:], X[1:]
    an = np.minimum(X[:, ix['LeftFoot'], 1], X[:, ix['RightFoot'], 1]); mem[n] = (ix, W @ np.swapaxes(T, -1, -2), X, dt, LEG / leg, np.percentile(an, 12)); return mem[n]
def yaw(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def build(D):
    H, B = {}, bytearray()
    for name, (f, t0, t1, sp, o) in C.items():
        ix, W, X, dt, sc, fl = load(D, f); at = lambda t: int(np.clip(round(t / dt), 0, len(W) - 1)); hip = X[:, ix['Hips']]; hit = None
        if 'hit' in o:
            t, limb = o['hit']; a, b = at(t - .28 * max(1, sp * .6)), at(t + .28 * max(1, sp * .6)); d = X[a:b, ix[limb]] - hip[a:b]; r = np.hypot(d[:, 0], d[:, 2]); k = int(np.argmax(r > r.max() * .97)); hit = (a + k) * dt; h = np.arctan2(d[k, 0], d[k, 2])
        else:
            a, b = at(o['face'] - .04), at(o['face'] + .04); z = W[a:b + 1, ix['Hips']][:, :, 2].mean(0) + W[a:b + 1, ix['Spine1']][:, :, 2].mean(0); h = np.arctan2(z[0], z[2])
        N = int(round(abs(t1 - t0) / sp * FPS)) + 1; ts = np.clip((t0 + np.arange(N) * sp / FPS * np.sign(t1 - t0)) / dt, 0, len(W) - 1.001); i0 = ts.astype(int); u = ts - i0; Y = yaw(-h)
        q0, q1 = [np.stack([quat(Y @ W[i, ix[c]]) for _, c in BONES], 1) for i in (i0, i0 + 1)]; q1 *= np.where((q0 * q1).sum(-1, keepdims=True) < 0, -1, 1); q = q0 * (1 - u[:, None, None]) + q1 * u[:, None, None]; q /= np.linalg.norm(q, axis=-1, keepdims=True)
        p = hip[i0] * (1 - u[:, None]) + hip[i0 + 1] * u[:, None]; y = (p[:, 1] - fl) * sc + ANKLE - REST; m = (p - p[0]) @ Y.T * sc; m[:, 1] = np.minimum(y, 0) if 'air' in o else y
        if 'still' in o or 'air' in o or 'loop' in o: m[:, [0, 2]] = 0
        H[name] = dict(n=N, o=len(B), **({'hit': round((hit - t0) / sp, 3)} if hit else {}), **{k: 1 for k in ('air', 'loop') if k in o})
        k = np.argmax(np.abs(q), -1); sg = np.sign(np.take_along_axis(q, k[..., None], -1)); q = q * sg; rest = np.stack([np.delete(q[i, j], k[i, j]) for i in range(N) for j in range(len(BONES))]).reshape(N, len(BONES), 3)
        v = np.clip(np.round((rest / np.sqrt(.5) * .5 + .5) * 1023), 0, 1023).astype(np.uint32); w = (k.astype(np.uint32) << 30) | (v[..., 0] << 20) | (v[..., 1] << 10) | v[..., 2]; mm = np.clip(np.round(m * 50), -32767, 32767).astype('<i2')
        B += w.astype('<u4').tobytes() + mm.tobytes() + b'\0' * (-(N * 6) % 4); print(f'{name:8s} {N/FPS:.2f}s hit {H[name].get("hit")} y {m[:,1].min():.0f}..{m[:,1].max():.0f} go {np.hypot(m[:,0],m[:,2]).max():.0f}cm')
    h = json.dumps(dict(fps=FPS, bones=[b for b, _ in BONES], clips=H), separators=(',', ':')).encode(); h += b' ' * (-(len(h)) % 4); raw = struct.pack('<I', len(h)) + h + bytes(B); z = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'moves.js')
    open(out, 'w').write('// Recorded human movement (CMU Graphics Lab motion capture database, mocap.cs.cmu.edu), gzip + base64. Built by tools/moves.py.\nexport default "' + z + '";\n'); print(len(C), 'moves', len(raw), 'bytes raw', len(z), 'packed')
if __name__ == '__main__': build(sys.argv[1])
