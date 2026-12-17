import os, glob, math
import numpy as np

# Simple fast BVH parser for biomechanical gait screening
def parse_bvh(path):
    with open(path, 'r', encoding='utf-8', errors='ignore') as f:
        lines = [l.strip() for l in f if l.strip()]
    joints = []
    stack = []
    idx = 0
    while idx < len(lines):
        toks = lines[idx].split()
        if toks[0] in ('ROOT', 'JOINT'):
            name = toks[1]
            parent = stack[-1] if stack else -1
            j_idx = len(joints)
            joints.append({'name': name, 'parent': parent, 'offset': np.zeros(3), 'channels': []})
            stack.append(j_idx)
        elif toks[0] == 'End':
            parent = stack[-1]
            j_idx = len(joints)
            joints.append({'name': joints[parent]['name'] + '_End', 'parent': parent, 'offset': np.zeros(3), 'channels': []})
            stack.append(j_idx)
        elif toks[0] == 'OFFSET':
            joints[stack[-1]]['offset'] = np.array([float(toks[1]), float(toks[2]), float(toks[3])])
        elif toks[0] == 'CHANNELS':
            joints[stack[-1]]['channels'] = toks[2:]
        elif toks[0] == '}':
            stack.pop()
        elif toks[0] == 'MOTION':
            idx += 1
            break
        idx += 1
    n_frames = int(lines[idx].split()[1]); idx += 1
    frame_time = float(lines[idx].split()[2]); idx += 1
    data = []
    for k in range(idx, min(len(lines), idx + n_frames)):
        vals = [float(x) for x in lines[k].split()]
        if vals:
            data.append(vals)
    return joints, frame_time, np.array(data, dtype=np.float64)

def rot_mat(axis, deg):
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    if axis == 'X': return np.array([[1,0,0],[0,c,-s],[0,s,c]])
    if axis == 'Y': return np.array([[c,0,s],[0,1,0],[-s,0,c]])
    return np.array([[c,-s,0],[s,c,0],[0,0,1]])

def fk_frames(joints, data, step=1):
    # Compute world positions for sampled frames
    n = data.shape[0]
    idxs = list(range(0, n, step))
    nj = len(joints)
    pos = np.zeros((len(idxs), nj, 3))
    ch_starts = []
    c = 0
    for j in joints:
        ch_starts.append(c)
        c += len(j['channels'])
    for fi, frame_i in enumerate(idxs):
        row = data[frame_i]
        rots = [np.eye(3) for _ in range(nj)]
        for ji, j in enumerate(joints):
            s = ch_starts[ji]
            off = j['offset'].copy()
            R = np.eye(3)
            t_off = np.zeros(3)
            for ci, ch in enumerate(j['channels']):
                v = row[s + ci]
                if ch == 'Xposition': t_off[0] = v
                elif ch == 'Yposition': t_off[1] = v
                elif ch == 'Zposition': t_off[2] = v
                elif ch == 'Xrotation': R = R @ rot_mat('X', v)
                elif ch == 'Yrotation': R = R @ rot_mat('Y', v)
                elif ch == 'Zrotation': R = R @ rot_mat('Z', v)
            p = j['parent']
            if p < 0:
                pos[fi, ji] = off + t_off
                rots[ji] = R
            else:
                pos[fi, ji] = pos[fi, p] + rots[p] @ (off + t_off)
                rots[ji] = rots[p] @ R
    return pos

def find_joint(joints, candidates):
    names = [j['name'].lower() for j in joints]
    for cand in candidates:
        for i, n in enumerate(names):
            if n == cand.lower(): return i
    for cand in candidates:
        for i, n in enumerate(names):
            if cand.lower() in n and '_end' not in n: return i
    return None

base = r'C:\Users\palac\.gemini\antigravity\brain\7a80fa79-bb7c-435e-8ef9-1344a02a6a26\scratch\assets_eval'
files = sorted(glob.glob(os.path.join(base, 'cmu_*.bvh'))) + [
    os.path.join(base, r'accad\Male1\Male1_C03_Run.bvh'),
    os.path.join(base, r'accad\Male2\Male2_C3_Run.bvh'),
]

print(f"{'FILE':<22} {'FPS':>5} {'N':>4} {'H_m':>5} {'SPD':>5} {'LEAN':>6} {'PEL_DY':>6} {'KN_L':>10} {'KN_R':>10} {'EL_L':>10} {'EL_R':>10} {'ASYM_Y':>6}")
for fp in files:
    if not os.path.exists(fp): continue
    joints, ft, data = parse_bvh(fp)
    fps = round(1.0 / ft)
    step = max(1, fps // 60)
    pos = fk_frames(joints, data, step=step)
    # Estimate scale to ~1.76m human height
    i_root = 0
    i_head = find_joint(joints, ['Head', 'head'])
    i_lfoot = find_joint(joints, ['LeftFoot', 'lFoot', 'LFoot', 'LeftAnkle'])
    i_rfoot = find_joint(joints, ['RightFoot', 'rFoot', 'RFoot', 'RightAnkle'])
    i_lhip = find_joint(joints, ['LeftUpLeg', 'LeftHip', 'lThigh', 'LHipJoint'])
    i_rhip = find_joint(joints, ['RightUpLeg', 'RightHip', 'rThigh', 'RHipJoint'])
    i_lknee = find_joint(joints, ['LeftLeg', 'lShin', 'LKnee'])
    i_rknee = find_joint(joints, ['RightLeg', 'rShin', 'RKnee'])
    i_lsh = find_joint(joints, ['LeftArm', 'lShldr', 'LShoulder'])
    i_rsh = find_joint(joints, ['RightArm', 'rShldr', 'RShoulder'])
    i_lelb = find_joint(joints, ['LeftForeArm', 'lForeArm', 'LElbow'])
    i_relb = find_joint(joints, ['RightForeArm', 'rForeArm', 'RElbow'])
    i_lhand = find_joint(joints, ['LeftHand', 'lHand', 'LWrist'])
    i_rhand = find_joint(joints, ['RightHand', 'rHand', 'RWrist'])
    i_chest = find_joint(joints, ['Spine2', 'Spine1', 'Chest', 'UpperBack', 'Spine'])

    if None in (i_head, i_lfoot, i_rfoot, i_lhip, i_lknee, i_lsh, i_lelb, i_lhand, i_chest):
        print(os.path.basename(fp), "missing joints", [j['name'] for j in joints[:15]])
        continue

    # Scale so head-to-min-foot = 1.65m
    raw_h = np.median(pos[:, i_head, 1] - np.minimum(pos[:, i_lfoot, 1], pos[:, i_rfoot, 1]))
    scale = 1.60 / max(raw_h, 1e-4)
    p = pos * scale
    # Trim first/last 10% for steady state
    n = len(p)
    s0, s1 = max(0, int(n*0.1)), min(n, int(n*0.9))
    ps = p[s0:s1]
    dt = ft * step
    dur = max((len(ps)-1)*dt, 1e-4)
    horiz_disp = np.linalg.norm(ps[-1, i_root, [0,2]] - ps[0, i_root, [0,2]])
    spd = horiz_disp / dur

    # Torso lean from vertical
    spine_v = ps[:, i_chest] - ps[:, i_root]
    spine_v = spine_v / np.linalg.norm(spine_v, axis=1, keepdims=True)
    lean = np.degrees(np.arccos(np.clip(spine_v[:, 1], -1, 1))).mean()
    pel_dy = (ps[:, i_root, 1].max() - ps[:, i_root, 1].min()) * 100

    def bend(a, b, c):
        v1 = ps[:, a] - ps[:, b]; v1 /= np.linalg.norm(v1, axis=1, keepdims=True) + 1e-8
        v2 = ps[:, c] - ps[:, b]; v2 /= np.linalg.norm(v2, axis=1, keepdims=True) + 1e-8
        return 180.0 - np.degrees(np.arccos(np.clip(np.sum(v1*v2, axis=1), -1, 1)))

    knL = bend(i_lhip, i_lknee, i_lfoot)
    knR = bend(i_rhip, i_rknee, i_rfoot)
    elL = bend(i_lsh, i_lelb, i_lhand)
    elR = bend(i_rsh, i_relb, i_rhand)
    asym_y = abs(ps[:, i_lfoot, 1].min() - ps[:, i_rfoot, 1].min()) * 100

    print(f"{os.path.basename(fp):<22} {fps:>5} {n:>4} {raw_h*scale:>5.2f} {spd:>5.2f} {lean:>5.1f}d {pel_dy:>5.1f}cm {knL.min():>4.0f}-{knL.max():<4.0f} {knR.min():>4.0f}-{knR.max():<4.0f} {elL.min():>4.0f}-{elL.max():<4.0f} {elR.min():>4.0f}-{elR.max():<4.0f} {asym_y:>5.1f}cm")
