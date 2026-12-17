import os
from PIL import Image, ImageDraw

SCRATCH = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch"
BASE_DIR = os.path.join(SCRATCH, "baseline_renders")
V2_DIR = os.path.join(SCRATCH, "v2_renders")
GIF_DIR = os.path.join(SCRATCH, "v2_gif_frames")
REF_DIR = os.path.join(SCRATCH, "ref_videos")
OUT_DIR = os.path.join(SCRATCH, "v2_comparisons")
os.makedirs(OUT_DIR, exist_ok=True)

# 1. Build dual-angle animated GIFs (Side + 3/4 side-by-side!) for each of the 4 exercises
GIF_META = [
    ("cardio_run", 740),
    ("mountain_climber", 1150),
    ("burpee", 3600),
    ("worlds_greatest_stretch", 4400),
]
for ex_id, dur_ms in GIF_META:
    frames = []
    n_f = 24
    frame_ms = max(40, int(round(dur_ms / n_f)))
    for i in range(n_f):
        im_s = Image.open(os.path.join(GIF_DIR, f"{ex_id}_side", f"f_{i:02d}.png")).resize((320, 320), Image.LANCZOS)
        im_q = Image.open(os.path.join(GIF_DIR, f"{ex_id}_3q", f"f_{i:02d}.png")).resize((320, 320), Image.LANCZOS)
        combo = Image.new("RGB", (640, 344), (18, 22, 38))
        combo.paste(im_s, (0, 24))
        combo.paste(im_q, (320, 24))
        d = ImageDraw.Draw(combo)
        d.text((10, 6), f"{ex_id.upper()} — SKINNED v2 SIDE (t={i/n_f:.2f})", fill=(202, 246, 58))
        d.text((330, 6), f"SKINNED v2 3/4 VIEW", fill=(255, 255, 255))
        frames.append(combo.convert("P", palette=Image.ADAPTIVE, colors=192))
    out_gif = os.path.join(OUT_DIR, f"anim_{ex_id}_v2.gif")
    frames[0].save(out_gif, save_all=True, append_images=frames[1:], duration=frame_ms, loop=0, optimize=True)
    print(f"Saved animated GIF: {out_gif} ({os.path.getsize(out_gif)//1024} KB)")

# 2. Build Direct Tri-Panel Comparison Sheets:
#    Row 0: Real Human Reference strip (from sheet_ref_*.png)
#    Row 1: Baseline b5b6cabe (Side view, 8 frames)
#    Row 2: New Skinned v2 (Side view, 8 frames)
#    Row 3: New Skinned v2 (3/4 view, 8 frames)
#    Row 4: New Skinned v2 (Front view, 8 frames)
COMPARE_JOBS = [
    ("cardio_run", "ref_run_frames", "TREADMILL RUN (ACCAD Male2_C3_Run Optical MoCap)"),
    ("mountain_climber", "ref_mc_frames", "MOUNTAIN CLIMBER (Real Side-View Video Kinematics)"),
    ("burpee", "ref_burpee_frames", "BURPEE (CC0 Mesh2Motion Burpee + Pushup Spliced)"),
    ("worlds_greatest_stretch", "ref_wgs_frames", "WORLD'S GREATEST STRETCH (Real Side+Front Video Kinematics)"),
]

W, H = 280, 250
HDR = 28
for ex_id, ref_frames_dir, title in COMPARE_JOBS:
    canvas = Image.new("RGB", (8 * W, 5 * H + 5 * HDR + 36), (18, 22, 38))
    draw = ImageDraw.Draw(canvas)
    draw.text((14, 10), f"DIRECT COMPARISON: {title}", fill=(255, 255, 255))

    y_cur = 36
    # Row 0: Real Human Reference (8 full uncropped frames from ref_*_frames/, letterboxed cleanly)
    draw.rectangle([0, y_cur, 8 * W, y_cur + HDR], fill=(32, 42, 68))
    draw.text((12, y_cur + 7), "ROW 1 — REAL-WORLD HUMAN REFERENCE VIDEO (8 FULL UNCROPPED FRAMES)", fill=(147, 194, 255))
    y_cur += HDR
    fdir = os.path.join(REF_DIR, ref_frames_dir)
    if os.path.isdir(fdir):
        all_fs = sorted(f for f in os.listdir(fdir) if f.endswith(".png") or f.endswith(".jpg"))
        pick = [0, 1, 3, 4, 6, 7, 9, 11]
        for ci, idx in enumerate(pick):
            if idx < len(all_fs):
                tile_raw = Image.open(os.path.join(fdir, all_fs[idx])).convert("RGB")
                scale = min(W / tile_raw.width, H / tile_raw.height)
                nw, nh = int(round(tile_raw.width * scale)), int(round(tile_raw.height * scale))
                resized = tile_raw.resize((nw, nh), Image.LANCZOS)
                cell = Image.new("RGB", (W, H), (14, 18, 30))
                cell.paste(resized, ((W - nw) // 2, (H - nh) // 2))
                canvas.paste(cell, (ci * W, y_cur))
    y_cur += H

    # Row 1: Baseline b5b6cabe (Row 0 of baseline_renders/sheet_<ex_id>.png is SIDE view, 8 cols x 3 rows)
    draw.rectangle([0, y_cur, 8 * W, y_cur + HDR], fill=(72, 28, 32))
    draw.text((12, y_cur + 7), "ROW 2 — PREVIOUS BASELINE (b5b6cabe — FormaRig 2-Bone IK Capsules)", fill=(255, 168, 154))
    y_cur += HDR
    base_sheet_path = os.path.join(BASE_DIR, f"sheet_{ex_id}.png")
    if os.path.exists(base_sheet_path):
        bim = Image.open(base_sheet_path)
        bw, bh = bim.size
        # Top row (0..bh/3) is SIDE view of baseline!
        side_strip = bim.crop((0, 0, bw, bh // 3)).resize((8 * W, H), Image.LANCZOS)
        canvas.paste(side_strip, (0, y_cur))
    y_cur += H

    # Rows 2, 3, 4: New Skinned v2 (Side, 3/4, Front)
    for ang, lbl in [
        ("side", "ROW 3 — NEW SKINNED v2 (53-Bone UE5 Skinned Athlete — SIDE VIEW)"),
        ("3q", "ROW 4 — NEW SKINNED v2 (53-Bone UE5 Skinned Athlete — 3/4 VIEW)"),
        ("front", "ROW 5 — NEW SKINNED v2 (53-Bone UE5 Skinned Athlete — FRONT VIEW)"),
    ]:
        draw.rectangle([0, y_cur, 8 * W, y_cur + HDR], fill=(24, 58, 44))
        draw.text((12, y_cur + 7), lbl, fill=(202, 246, 58))
        y_cur += HDR
        for ci in range(8):
            fp = os.path.join(V2_DIR, f"{ex_id}_v2_{ang}", f"f_{ci:02d}.png")
            if os.path.exists(fp):
                tile = Image.open(fp).resize((W, H), Image.LANCZOS)
                canvas.paste(tile, (ci * W, y_cur))
        y_cur += H

    out_png = os.path.join(OUT_DIR, f"compare_{ex_id}.png")
    canvas.save(out_png)
    print(f"Saved Tri-Panel Comparison: {out_png}")
