import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
REF_PATH = ROOT / "public" / "assets" / "reference" / "park.webp"
WORK = ROOT / ".park-v2-work"
WORK.mkdir(parents=True, exist_ok=True)

img = Image.open(REF_PATH).convert("RGB")
W, H = img.size  # 2048 x 1152

FOV_DEG = 30.0
ASPECT = W / H
half_fov = math.radians(FOV_DEG * 0.5)
tan_hf = math.tan(half_fov)
pitch_rad = math.radians(23.0)
CAM_DIST = 34.0
CAM_POS = np.array([0.0, round(CAM_DIST * math.sin(pitch_rad), 4), round(CAM_DIST * math.cos(pitch_rad), 4)], dtype=np.float64)
CAM_TARGET = np.array([0.0, 0.0, 0.0], dtype=np.float64)

fwd = CAM_TARGET - CAM_POS
fwd /= np.linalg.norm(fwd)
right = np.cross(fwd, np.array([0.0, 1.0, 0.0]))
right /= np.linalg.norm(right)
up = np.cross(right, fwd)

def project_world_to_px(x: np.ndarray, y: np.ndarray, z: np.ndarray):
    dx, dy, dz = x - CAM_POS[0], y - CAM_POS[1], z - CAM_POS[2]
    cx = dx * right[0] + dy * right[1] + dz * right[2]
    cy = dx * up[0] + dy * up[1] + dz * up[2]
    cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2]
    valid = cz > 0.5
    cz_safe = np.where(valid, cz, 1.0)
    px = ((cx / (cz_safe * tan_hf * ASPECT)) * 0.5 + 0.5) * W
    py = (0.5 - (cy / (cz_safe * tan_hf)) * 0.5) * H
    return px, py, valid

def ray_to_ground(px: float, py: float):
    ndc_x = (px / W) * 2.0 - 1.0
    ndc_y = 1.0 - (py / H) * 2.0
    d = fwd + right * (ndc_x * tan_hf * ASPECT) + up * (ndc_y * tan_hf)
    t = -CAM_POS[1] / d[1]
    p = CAM_POS + d * t
    return (round(float(p[0]), 3), round(float(p[2]), 3))

def catmull_rom(pts, samples_per_seg=64):
    arr = np.array([[u * W, v * H] for u, v in pts], dtype=np.float64)
    padded = np.vstack([arr[0:1], arr, arr[-1:]])
    out = []
    for i in range(len(arr) - 1):
        p0, p1, p2, p3 = padded[i], padded[i + 1], padded[i + 2], padded[i + 3]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            pt = 0.5 * (
                (2 * p1)
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
            )
            out.append((float(pt[0]), float(pt[1])))
    out.append((float(arr[-1][0]), float(arr[-1][1])))
    return out

def draw_variable_ribbon(draw: ImageDraw.ImageDraw, pts_px, width_fn, fill=255):
    for i in range(len(pts_px)):
        x, y = pts_px[i]
        r = width_fn(i / max(1, len(pts_px) - 1), x / W, y / H) * 0.5
        draw.ellipse((x - r, y - r, x + r, y + r), fill=fill)

# 1. Crisp, speckle-free FOOTPATH mask in exact Park_v2.webp pixel space
path_canvas = Image.new("L", (W, H), 0)
pdraw = ImageDraw.Draw(path_canvas)

def path_w(t, u, v):
    return (0.022 + 0.045 * max(0.0, (v - 0.25) / 0.55)) * H

# Central circular island loop (dense 280 samples for razor-smooth zero-scallop curve!)
loop_pts = []
for k in range(281):
    a = (k / 280.0) * math.tau
    u = 0.458 + 0.172 * math.cos(a)
    v = 0.422 + 0.122 * math.sin(a)
    loop_pts.append((u * W, v * H))
draw_variable_ribbon(pdraw, loop_pts, lambda t, u, v: path_w(t, u, v) * 1.04)

# Branch up-left to Grocer plaza + apron
grocer_branch = catmull_rom([
    (0.315, 0.505),
    (0.205, 0.465),
    (0.185, 0.395),
    (0.235, 0.335),
    (0.325, 0.312),
    (0.415, 0.305),
])
draw_variable_ribbon(pdraw, grocer_branch, lambda t, u, v: path_w(t, u, v) * 1.06)
pdraw.polygon([
    (0.12 * W, 0.315 * H),
    (0.35 * W, 0.285 * H),
    (0.38 * W, 0.345 * H),
    (0.16 * W, 0.375 * H),
], fill=255)

# Branch down-left past garden plot to left edge
left_branch = catmull_rom([
    (0.385, 0.525),
    (0.325, 0.615),
    (0.245, 0.685),
    (0.125, 0.722),
    (-0.02, 0.742),
])
draw_variable_ribbon(pdraw, left_branch, lambda t, u, v: path_w(t, u, v) * 1.10)

# Branch right to Matcha Tea Kiosk
kiosk_branch = catmull_rom([
    (0.615, 0.385),
    (0.715, 0.392),
    (0.815, 0.382),
    (0.885, 0.368),
])
draw_variable_ribbon(pdraw, kiosk_branch, lambda t, u, v: path_w(t, u, v) * 0.98)

# Bridge crossing & lower-right riverside loop
river_loop = catmull_rom([
    (0.545, 0.542),
    (0.635, 0.565),
    (0.735, 0.625),
    (0.795, 0.715),
    (0.885, 0.755),
    (1.02, 0.750),
])
draw_variable_ribbon(pdraw, river_loop, lambda t, u, v: path_w(t, u, v) * 1.02)

path_mask_px = np.asarray(path_canvas.filter(ImageFilter.GaussianBlur(3)), dtype=np.float32) / 255.0

# 2. Continuous smooth RIVER S-CURVE mask in exact Park_v2.webp pixel space
water_canvas = Image.new("L", (W, H), 0)
wdraw = ImageDraw.Draw(water_canvas)

river_main = catmull_rom([
    (1.04, 0.455),
    (0.88, 0.468),
    (0.73, 0.505),
    (0.62, 0.585),
    (0.555, 0.705),
    (0.455, 0.758),
])
draw_variable_ribbon(wdraw, river_main, lambda t, u, v: (0.044 + 0.032 * math.sin(t * math.pi * 0.85)) * H)

river_outflow = catmull_rom([
    (0.405, 0.768),
    (0.545, 0.755),
    (0.685, 0.768),
    (0.845, 0.835),
    (1.03, 0.905),
])
draw_variable_ribbon(wdraw, river_outflow, lambda t, u, v: (0.048 + 0.030 * (1.0 - abs(t - 0.35))) * H)

water_mask_px = np.asarray(water_canvas.filter(ImageFilter.GaussianBlur(5)), dtype=np.float32) / 255.0
path_mask_px *= np.clip(1.0 - water_mask_px * 1.5, 0.0, 1.0)

# 3. Unproject onto World Ground UV Grid (X: [-32, 32], Z: [-24, 18])
# Stopping ground at Z=-24 places its far edge cleanly at ~18% from top so 3-tier hills & pastel sky shine above!
BOUNDS = {"minX": -32.0, "maxX": 32.0, "minZ": -24.0, "maxZ": 18.0}
TEX_W, TEX_H = 2048, 1536
uu, vv = np.meshgrid(np.linspace(0.0, 1.0, TEX_W), np.linspace(0.0, 1.0, TEX_H))
wx = BOUNDS["minX"] + uu * (BOUNDS["maxX"] - BOUNDS["minX"])
wz = BOUNDS["minZ"] + vv * (BOUNDS["maxZ"] - BOUNDS["minZ"])
wy = np.zeros_like(wx)

px, py, valid = project_world_to_px(wx, wy, wz)
in_frame = valid & (px >= 0) & (px < W - 1) & (py >= 0) & (py < H - 1)
px_i = np.clip(px.astype(np.int32), 0, W - 1)
py_i = np.clip(py.astype(np.int32), 0, H - 1)

gw = np.where(in_frame, water_mask_px[py_i, px_i], 0.0)
gp = np.where(in_frame, path_mask_px[py_i, px_i], 0.0)

gw_img = Image.fromarray((np.clip(gw, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
gp_img = Image.fromarray((np.clip(gp, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))
gw = np.asarray(gw_img, dtype=np.float32) / 255.0
gp = np.asarray(gp_img, dtype=np.float32) / 255.0

# 4. Lush painterly olive-sage grass + crisp feathered warm peach footpaths + velvety micro-grain
grass_rgb = np.array([0.66, 0.72, 0.55], dtype=np.float32)
path_rgb = np.array([0.94, 0.83, 0.78], dtype=np.float32)

mottle = (
    0.48 * np.sin(wx * 0.20 + wz * 0.16) * np.cos(wx * 0.13 - wz * 0.22)
    + 0.30 * np.sin(wx * 0.48 - wz * 0.38)
    + 0.22 * np.cos(wx * 1.15 + wz * 0.95)
)
mottle = np.clip(mottle * 0.042, -0.048, 0.048)

rng = np.random.default_rng(7)
grass_grain = (rng.random((TEX_H, TEX_W)).astype(np.float32) - 0.5) * 0.028

albedo = np.zeros((TEX_H, TEX_W, 3), dtype=np.float32)
for ch in range(3):
    albedo[:, :, ch] = grass_rgb[ch] + mottle * (1.15 if ch == 1 else 0.85) + grass_grain * (0.9 if ch == 1 else 0.6)

# Subtle darker ambient edge hugging footpaths & river banks
path_halo = np.asarray(gp_img.filter(ImageFilter.GaussianBlur(8)), dtype=np.float32) / 255.0
path_edge = np.clip(path_halo - gp, 0.0, 1.0)
water_halo = np.asarray(gw_img.filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255.0
bank_edge = np.clip(water_halo - gw, 0.0, 1.0)
for ch in range(3):
    albedo[:, :, ch] *= (1.0 - path_edge * 0.22 - bank_edge * 0.25)

grain = (rng.random((TEX_H, TEX_W)).astype(np.float32) - 0.5) * 0.024
path_alpha = np.clip((gp - 0.28) / 0.38, 0.0, 1.0)
for ch in range(3):
    albedo[:, :, ch] = albedo[:, :, ch] * (1.0 - path_alpha) + (path_rgb[ch] + grain) * path_alpha

bed_rgb = np.array([0.36, 0.44, 0.39], dtype=np.float32)
water_alpha = np.clip((gw - 0.14) / 0.55, 0.0, 1.0)
for ch in range(3):
    albedo[:, :, ch] = albedo[:, :, ch] * (1.0 - water_alpha) + bed_rgb[ch] * water_alpha

Image.fromarray((np.clip(albedo, 0.0, 1.0) * 255).astype(np.uint8)).save(WORK / "park-ground-albedo.png")

# 5. Heightmap
HM_W, HM_H = 512, 384
gw_hm = np.asarray(gw_img.resize((HM_W, HM_H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255.0
u_hm, v_hm = np.meshgrid(np.linspace(0, 1, HM_W), np.linspace(0, 1, HM_H))
wx_hm = BOUNDS["minX"] + u_hm * (BOUNDS["maxX"] - BOUNDS["minX"])
wz_hm = BOUNDS["minZ"] + v_hm * (BOUNDS["maxZ"] - BOUNDS["minZ"])

back_rise = np.clip((-17.0 - wz_hm) / 7.0, 0.0, 1.0) ** 1.3
hill_wave = (0.35 + 0.35 * np.sin(wx_hm * 0.15 + 0.5) + 0.20 * np.cos(wx_hm * 0.25 - 0.7)) * back_rise * 0.75
river_dip = -1.15 * np.clip((gw_hm - 0.08) / 0.68, 0.0, 1.0)
height_m = hill_wave + river_dip

H_MIN, H_MAX = -1.5, 3.5
hm_norm = np.clip((height_m - H_MIN) / (H_MAX - H_MIN), 0.0, 1.0)
Image.fromarray((hm_norm * 255).astype(np.uint8)).save(WORK / "park-heightmap.png")
gw_img.resize((1024, 768), Image.BILINEAR).save(WORK / "park-water-mask.png")

# 6. Calibrated 3-tier rolling horizon hills sitting in the exact 11%..19% horizon band of Park_v2.webp!
horizon_data = {
    "layers": [
        {"name": "near_hill", "z": -32.0, "baseY": -1.4, "amp": 1.35, "phase": 0.4, "freq": 0.12, "color": [0.54, 0.62, 0.34]},
        {"name": "mid_hill",  "z": -42.0, "baseY": -2.4, "amp": 1.85, "phase": 2.2, "freq": 0.085, "color": [0.55, 0.63, 0.58]},
        {"name": "far_hill",  "z": -54.0, "baseY": -3.1, "amp": 2.35, "phase": 4.1, "freq": 0.065, "color": [0.64, 0.71, 0.78]},
    ],
}

meta = {
    "refSize": [W, H],
    "camera": {
        "fov": FOV_DEG,
        "position": [round(float(v), 4) for v in CAM_POS],
        "target": [round(float(v), 4) for v in CAM_TARGET],
    },
    "bounds": BOUNDS,
    "heightRange": [H_MIN, H_MAX],
    "waterLevel": -0.22,
    "horizon": horizon_data,
    "landmarks": {
        "grocer": ray_to_ground(W * 0.19, H * 0.27),
        "kiosk": ray_to_ground(W * 0.86, H * 0.32),
        "garden": ray_to_ground(W * 0.135, H * 0.56),
        "bridgeCenter": ray_to_ground(W * 0.64, H * 0.57),
        "centerIsland": ray_to_ground(W * 0.458, H * 0.422),
    },
}
(WORK / "park-v2-meta.json").write_text(json.dumps(meta, indent=2))
print("Generated crisp spline-calibrated Layer 1 & Layer 2 data!")
