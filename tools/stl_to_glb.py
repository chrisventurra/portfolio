"""
Convert the SolidWorks STL export (one STL per part) into one compact GLB
for the website's Torev scene.

  python3 tools/stl_to_glb.py <folder with STLs> public/models/torev-system.glb

What it does
  1. reads every binary STL (assembly coordinates, millimeters, Y up)
  2. sorts each part into a motion group  (fixed / arm / carriage / probe)
     and a material                       (metal, print, acrylic, coil, …)
  3. simplifies each part by vertex clustering (merges vertices closer than
     a grid cell) so 1.8 M triangles become ~150 k
  4. writes one mesh per (group, material) into a GLB; the site reads the
     mesh names, e.g. "arm|metal".

Needs only numpy. Edit GROUP_RULES / MATERIAL_RULES if you add parts.
"""
import glob, json, os, re, struct, sys
import numpy as np

# Parts left out of the web model entirely (exact file-name fragments).
SKIP = [
    "System - BlueProxSensor-1.",   # spare switch sitting in the support's holes, not mounted
]

# Which parts move. Checked in order; first match wins. Default: fixed.
GROUP_RULES = [
    ("probe",    ["Teslameter-", "IndependentTeslameterClamp"]),
    ("carriage", ["ZActuato", "Carriage-1", "Bearing Carriage"]),
    ("arm",      ["Rail-1", "RailLid", "RailSupport", "LeadScrewPlate", "6627T357", "MVG-", "filler",
                  "GreenProxSensor", "System - BlueProxSensor-3."]),   # exact: not "Base-1 BlueProxSensor-3"
]
MATERIAL_RULES = [   # colors are set in src/scenes/CadScanScene.tsx (MATERIALS)
    ("copper",  ["Rotor Core"]),                             # the coil under test
    ("acrylic", ["AcrylicPressFit"]),
    ("coil",    ["CoilInsert"]),                             # coil fixture
    ("pcb",     ["PerfBoard", "BuckConverter"]),
    ("sensor",  ["ProxSensor-", "BlueProxSensor", "GreenProxSensor"]),
    ("probe",   ["Teslameter-"]),
    ("metal",   ["Rail-1", "RailLid", "Carriage-1", "Bearing", "Shaft", "Nema23", "6627T357", "Planetary",
                 "FlangeCoupling", "MVG-", "Micrometer", "Outside", "LeadScrewPlate", "Coupling",
                 "Micro Metal Gear Motor", "pan cross head", "BasePlate"]),
]

def classify(name, rules, default):
    for label, keys in rules:
        if any(k in name for k in keys):
            return label
    return default

def read_stl(path):
    d = open(path, "rb").read()
    n = struct.unpack("<I", d[80:84])[0]
    if 84 + 50 * n != len(d):
        raise ValueError(f"{path}: not a binary STL (export as Binary)")
    dt = np.dtype([("n", "<3f4"), ("v", "<9f4"), ("a", "<u2")])
    return np.frombuffer(d[84:], dtype=dt)["v"].reshape(-1, 3).astype(np.float64)

def simplify(v, cell):
    """Vertex clustering: snap vertices to a grid of size `cell`, average
    each cell, drop collapsed and duplicate triangles."""
    q = np.floor((v - v.min(0)) / cell).astype(np.int64)
    key = (q[:, 0] * 73856093) ^ (q[:, 1] * 19349663) ^ (q[:, 2] * 83492791)
    _, first, inv = np.unique(key, return_index=True, return_inverse=True)
    cnt = np.bincount(inv)
    pos = np.stack([np.bincount(inv, v[:, k]) / cnt for k in range(3)], 1)
    f = inv.reshape(-1, 3)
    ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
    f = f[ok]
    f = f[np.unique(np.sort(f, 1), axis=0, return_index=True)[1]]
    used, f = np.unique(f, return_inverse=True)
    return pos[used], f.reshape(-1, 3)

def main(src, out, quality=1.0):
    parts = {}
    for p in sorted(glob.glob(os.path.join(src, "**", "*.STL"), recursive=True) +
                    glob.glob(os.path.join(src, "**", "*.stl"), recursive=True)):
        name = os.path.basename(p)
        if any(k in name for k in SKIP):
            print(f"skipped          {name}")
            continue
        v = read_stl(p)
        diag = np.linalg.norm(v.max(0) - v.min(0))
        # Grid cell: ~1/90 of the part, at least 0.6 mm (finer detail is
        # invisible at website size). Small busy parts (bearings, gears)
        # are coarsened further until they fit a triangle budget.
        cell = float(np.clip(diag / 90.0, 0.6, 2.5)) / quality
        pos, f = simplify(v, cell)
        while len(f) > 5000 * quality and cell < diag / 12:
            cell *= 1.35
            pos, f = simplify(v, cell)
        key = (classify(name, GROUP_RULES, "fixed"), classify(name, MATERIAL_RULES, "print"))
        parts.setdefault(key, []).append((pos, f))
        print(f"{len(v)//3:>7} → {len(f):>6}  {key[0]:8s} {key[1]:7s} {name}")

    bin_ = bytearray(); views = []; accessors = []; meshes = []; nodes = []
    def add(arr, target):
        nonlocal bin_
        while len(bin_) % 4: bin_ += b"\0"
        off = len(bin_); b = arr.tobytes(); bin_ += b
        views.append({"buffer": 0, "byteOffset": off, "byteLength": len(b), "target": target})
        return len(views) - 1
    total = 0
    for (group, mat), lst in sorted(parts.items()):
        P = []; F = []; base = 0
        for pos, f in lst:
            P.append(pos); F.append(f + base); base += len(pos)
        P = np.vstack(P).astype(np.float32); F = np.vstack(F).astype(np.uint32).ravel()
        total += len(F) // 3
        pv = add(P, 34962); iv = add(F, 34963)
        accessors.append({"bufferView": pv, "componentType": 5126, "count": len(P), "type": "VEC3",
                          "min": P.min(0).tolist(), "max": P.max(0).tolist()})
        accessors.append({"bufferView": iv, "componentType": 5125, "count": len(F), "type": "SCALAR"})
        meshes.append({"name": f"{group}|{mat}",
                       "primitives": [{"attributes": {"POSITION": len(accessors) - 2}, "indices": len(accessors) - 1}]})
        nodes.append({"name": f"{group}|{mat}", "mesh": len(meshes) - 1})
    gltf = {"asset": {"version": "2.0", "generator": "stl_to_glb.py"},
            "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes,
            "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    while len(bin_) % 4: bin_ += b"\0"
    with open(out, "wb") as fo:
        fo.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
        fo.write(struct.pack("<II", len(js), 0x4E4F534A)); fo.write(js)
        fo.write(struct.pack("<II", len(bin_), 0x004E4942)); fo.write(bin_)
    print(f"\n{total} triangles, {os.path.getsize(out)/1e6:.2f} MB → {out}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1.0)
