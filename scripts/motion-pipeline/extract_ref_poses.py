import os, json, math
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

MODEL = r"C:\Users\palac\.gemini\antigravity\brain\71df86f9-f35f-471a-ac2c-a2bc777e2af4\scratch\pose_landmarker_heavy.task"
RV = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\ref_videos"
OUT = r"C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\extracted_refs"
os.makedirs(OUT, exist_ok=True)

def extract_video(mp4_path, out_json, t_start=0.0, t_end=999.0):
    base_opts = mp_python.BaseOptions(model_asset_path=MODEL)
    opts = mp_vision.PoseLandmarkerOptions(
        base_options=base_opts,
        running_mode=mp_vision.RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.4,
        min_tracking_confidence=0.4,
    )
    landmarker = mp_vision.PoseLandmarker.create_from_options(opts)
    cap = cv2.VideoCapture(mp4_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames_out = []
    idx = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = idx / fps
        idx += 1
        if t < t_start or t > t_end:
            continue
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        ts_ms = int(round(t * 1000.0))
        res = landmarker.detect_for_video(mp_img, ts_ms)
        if res.pose_landmarks and res.pose_world_landmarks:
            lm2 = [[round(l.x, 5), round(l.y, 5), round(l.z, 5), round(l.visibility, 3)] for l in res.pose_landmarks[0]]
            lm3 = [[round(l.x, 5), round(l.y, 5), round(l.z, 5), round(l.visibility, 3)] for l in res.pose_world_landmarks[0]]
            frames_out.append({"t": round(t, 4), "lm2": lm2, "lm3": lm3})
    cap.release()
    landmarker.close()
    with open(out_json, "w") as f:
        json.dump({"fps": fps, "n": len(frames_out), "frames": frames_out}, f)
    print(f"Extracted {len(frames_out)} frames (fps={fps:.2f}) from {os.path.basename(mp4_path)} -> {out_json}")

# Extract pure side view of Mountain Climber (1.2s..8.2s) and World's Greatest Stretch (0.5s..11.5s) and side-view Burpee (2.5s..31s)
extract_video(os.path.join(RV, "ref_mc.mp4"), os.path.join(OUT, "mc_side_poses.json"), 1.2, 8.2)
extract_video(os.path.join(RV, "ref_wgs.mp4"), os.path.join(OUT, "wgs_side_poses.json"), 0.5, 11.5)
extract_video(os.path.join(RV, "ref_wgs2.mp4"), os.path.join(OUT, "wgs_front_poses.json"), 1.5, 19.0)
