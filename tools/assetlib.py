"""Shared helpers for the asset sources in art/. Run them with python3 (Blender comes from `pip install bpy`).
Forward is -z, up is +y, right is +x, metres, ground at y = 0. In Blender: forward +Y, up +Z, right +X (converted here)."""
import json, struct, numpy as np
S = dict(PLAIN=0, PLASTER=1, CONCRETE=2, METAL=3, CHROME=4, PAINT=5, RUBBER=6, GLASS=7, FABRIC=8, BARK=9, ASPHALT=10, SOIL=11, PAVER=12, ROCK=13, GRASS=14, SKIN=15)
def write_pack(path, meshes):
    """meshes: {name: dict(position Nx3, normal Nx3, index Mx3, uv Nx2?, color Nx3 sRGB 0..1, aS N ints, info={}?, extra={attr:(array uint8/float32)})}"""
    head, blob = {}, bytearray()
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    def quant(a):
        a = np.asarray(a, np.float64); lo = a.min(0); sc = np.maximum((a.max(0) - lo) / 65535, 1e-9); return np.round((a - lo) / sc).astype(np.uint16), lo.tolist(), sc.tolist()
    for k, m in meshes.items():
        n = len(m['position']); A = {}
        q, lo, sc = quant(m['position']); A['position'] = [put(q), 'u16', 3, lo, sc]
        A['normal'] = [put(np.clip(np.round(np.asarray(m['normal']) * 127), -127, 127).astype(np.int8)), 'i8', 3]
        uv = m.get('uv'); q, lo, sc = quant(uv if uv is not None else np.zeros((n, 2))); A['uv'] = [put(q), 'u16', 2, lo, sc]
        A['color'] = [put(np.clip(np.round(np.asarray(m['color']) * 255), 0, 255).astype(np.uint8)), 'u8', 3]
        A['aS'] = [put(np.asarray(m['aS']).astype(np.uint8)), 'u8', 1]
        for e, v in m.get('extra', {}).items():
            v = np.asarray(v); v = v.reshape(n, -1); t = {'uint8': 'u8', 'uint16': 'u16', 'float32': 'f32'}[v.dtype.name]; A[e] = [put(v), t, v.shape[1]]
        ix = np.asarray(m['index']).reshape(-1); t = np.uint16 if n < 65536 else np.uint32
        head[k] = dict(v=n, n=len(ix), a=A, i=[put(ix.astype(t)), 'u16' if t is np.uint16 else 'u32'], info=m.get('info', {}))
    h = json.dumps(head, separators=(',', ':')).encode(); pad = b'\0' * ((4 - len(h) % 4) % 4)
    open(path, 'wb').write(b'RRPK' + struct.pack('<I', len(h)) + h + pad + bytes(blob)); print(path, len(blob) // 1024, 'KB', {k: v['n'] // 3 for k, v in head.items()})
def from_blender(obj, smooth_angle=35, ao=0, ao_dist=.5, ground=True):
    """Evaluated mesh of a Blender object. Material names pick the surface: 'PAINT', 'PAINT.body', 'CHROME.001' ... ; the material's
    diffuse_color (linear rgba) is the colour, multiplied by a colour attribute 'Col' (linear) if there is one. ao = number of rays per vertex."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); ev = obj.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); W = np.array(obj.matrix_world); N = W[:3, :3]
    L = len(me.loops); lv = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', lv); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ N.T + W[:3, 3]
    no = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3) @ np.linalg.inv(N); no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9)
    T = len(me.loop_triangles); tl = np.empty(T * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tm = np.empty(T, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    uv = np.zeros((L, 2), np.float32)
    if me.uv_layers.active: me.uv_layers.active.data.foreach_get('uv', uv.ravel()) if False else uv.__setitem__(slice(None), np.array([d.uv for d in me.uv_layers.active.data], np.float32))
    mats = [s.material for s in obj.material_slots] or [None]; sid = np.array([S.get((m.name if m else 'PLAIN').split('.')[0].upper(), 0) for m in mats]); mc = np.array([list(m.diffuse_color)[:3] if m else [.8, .8, .8] for m in mats])
    lm = np.zeros(L, np.int32); lm[tl] = np.repeat(tm, 3); col = mc[lm].astype(np.float64); ca = me.color_attributes.get('Col')
    if ca: v = np.array([d.color[:3] for d in ca.data]); col = col * (v if ca.domain == 'CORNER' else v[lv])
    if ao:
        bvh = BVHTree.FromPolygons([Vector(c) for c in co], [tuple(p.vertices) for p in me.polygons]); rng = np.random.default_rng(1); g = rng.normal(size=(ao, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); vn = np.zeros_like(co); np.add.at(vn, lv, no); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9); A = np.ones(len(co))
        for i, (c, n) in enumerate(zip(co, vn)):
            h = 0; w = 0
            for d in g:
                k = d @ n; d = d if k > 0 else -d; k = abs(k); w += k; o = Vector(c + n * .004); r = bvh.ray_cast(o, Vector(d), ao_dist); h += k * ((1 - r[3] / ao_dist) if r[0] else (.6 if ground and d[2] < -.05 and c[2] / -d[2] < ao_dist else 0))
            A[i] = 1 - .85 * h / max(w, 1e-6)
        col *= A[lv][:, None]
    col = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055)
    pos = co[lv][:, [0, 2, 1]] * [1, 1, -1]; nor = no[:, [0, 2, 1]] * [1, 1, -1]
    key = np.round(np.concatenate([pos * 5e3, nor * 60, uv * 4e3, col * 200, sid[lm][:, None]], 1)).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); ev.to_mesh_clear()
    return dict(position=pos[first], normal=nor[first], uv=uv[first], color=np.clip(col[first], 0, 1), aS=sid[lm][first], index=inv[tl].reshape(-1, 3))
