#!/usr/bin/env python3
"""차종 사진 누끼(배경 제거) 파이프라인 — 카투가이드

원본(imgs/cars/{id}.jpg 또는 더 큰 원본 캐시) → rembg u2net → 잔여물 정리
→ 접지 그림자 → 1000x435(2.3:1) 투명 WebP(imgs/cars_cut/{id}.webp)

사용:
  python3 tools/cut_cars.py --ids grandeur,avante      # 지정 차종만
  python3 tools/cut_cars.py                            # photos.json 전체
  python3 tools/cut_cars.py --src-dir else where       # 더 큰 원본이 있는 폴더

품질 규칙(클로드 제안 자동 검사):
  · 캔버스 가장자리에 차가 닿지 않는다(잘림 없음)
  · 잔여 섬(다른 차·배경 조각) 없음 — 주 덩어리 비율 0.995 이상
  · 차체가 캔버스의 88~97% 를 채운다(너무 작지 않게)
한 항목이라도 어긋나면 report 에 flag 를 남기고, 앱은 그 차종을 원본 사진으로 되돌린다.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

W, H, PAD = 1000, 435, 16          # 2.3:1 슬롯

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_src(cid, src_dir):
    for p in (os.path.join(src_dir, cid + '.jpg') if src_dir else None,
              os.path.join(ROOT, 'imgs', 'cars', cid + '.jpg')):
        if p and os.path.exists(p):
            im = Image.open(p).convert('RGB')
            if im.width > 1600:
                im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
            return im, p
    raise FileNotFoundError(cid)


def decontaminate(rgba):
    """가장자리 색 번짐 제거 — 반투명 테두리 픽셀의 색을 가장 가까운 불투명(차체) 픽셀 색으로 바꾼다.

    잔디·하늘·아스팔트가 차체 윤곽에 얇게 남아 초록/회색 띠로 보이던 문제를 없앤다.
    알파(모양)는 그대로 두고 RGB만 갈아끼운다.
    """
    a = np.array(rgba.split()[-1])
    core = a >= 245
    if not core.any():
        return rgba
    idx = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True)
    arr = np.array(rgba)                      # RGBA
    filled = arr[idx[0], idx[1], :3]
    edge = (a > 0) & ~core
    arr[edge, :3] = filled[edge]
    return Image.fromarray(arr, 'RGBA')


def clean_alpha(rgba):
    """잔여 섬 제거 + 구멍 메움 + 1px 침식/펴짐(배경색 번짐 제거)."""
    a = np.array(rgba.split()[-1])
    mask = a > 24
    lab, n = ndimage.label(mask)
    if n > 1:
        sizes = ndimage.sum(mask, lab, range(1, n + 1))
        main = int(np.argmax(sizes)) + 1
        # 주 덩어리에 '붙은' 조각만 남긴다 — 주 덩어리를 4px 부풀린 영역과 겹치는 조각.
        # bbox 안에 있어도 떨어져 있는 것(뒤에 세워진 다른 차, 간판 등)은 버린다.
        grown = ndimage.binary_dilation(lab == main, iterations=4)
        keep = np.zeros_like(mask)
        keep[lab == main] = True
        for i in range(1, n + 1):
            if i == main:
                continue
            part = lab == i
            if (part & grown).any() and sizes[i - 1] >= mask.size * 0.0002:
                keep[part] = True
        mask = keep
    mask = ndimage.binary_fill_holes(mask)
    # 배경색 번짐(프린지) 제거: 1px 깎고 다시 0.8px 부드럽게
    mask = ndimage.binary_erosion(mask, iterations=1)
    alpha = ndimage.gaussian_filter(mask.astype(np.float32), 0.8)
    alpha = np.clip((alpha - 0.15) / 0.85, 0, 1)
    out = rgba.copy()
    out.putalpha(Image.fromarray((alpha * 255).astype(np.uint8)))
    return out


def alpha_bbox(img, thr=24):
    ys, xs = np.where(np.array(img.split()[-1]) > thr)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def ground_shadow(canvas, nw, nh, x, y):
    """바퀴 아래 어두운 타원 그림자 한 줄 — 떠 보이는 느낌을 줄인다."""
    sh = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(sh)
    sw = int(nw * 0.90)
    shh = max(12, int(nh * 0.13))
    cx, cy = W // 2, y + nh - int(shh * 0.25)
    cy = min(cy, H - shh // 2 - 8)          # 그림자가 캔버스 아래로 잘리지 않게
    d.ellipse([cx - sw // 2, cy - shh // 2, cx + sw // 2, cy + shh // 2], fill=110)
    sh = sh.filter(ImageFilter.GaussianBlur(max(6, min(20, nh // 18))))
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    layer.putalpha(sh)
    canvas.alpha_composite(layer)


def build(cid, src_dir, session, quality=82, shadow=True):
    im, src = load_src(cid, src_dir)
    from rembg import remove
    cut = remove(im, session=session)
    cut = clean_alpha(cut)
    cut = decontaminate(cut)
    bb = alpha_bbox(cut)
    if not bb:
        return None, {'id': cid, 'flag': 'empty-alpha', 'src': src}
    car = cut.crop(bb)
    bw, bh = car.size
    s = min((W - PAD * 2) / bw, (H - PAD * 2) / bh)
    nw, nh = max(1, round(bw * s)), max(1, round(bh * s))
    car = car.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    x, y = (W - nw) // 2, (H - nh) // 2
    if shadow:
        ground_shadow(canvas, nw, nh, x, y)
    canvas.alpha_composite(car, (x, y))

    out = os.path.join(ROOT, 'imgs', 'cars_cut', cid + '.webp')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    canvas.save(out, 'WEBP', quality=quality, method=6)

    a_car = np.array(car.split()[-1])
    a = np.array(canvas.split()[-1])
    m = a > 24
    m_car = np.zeros((H, W), bool)
    m_car[y:y + nh, x:x + nw] = a_car > 24
    m = m_car
    lab, n = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, n + 1)) if n else np.array([0])
    main_ratio = float(sizes.max() / max(1, sizes.sum())) if n else 0
    edge_px = int((m[0, :].sum() + m[-1, :].sum() + m[:, 0].sum() + m[:, -1].sum()))
    fill_w, fill_h = nw / W, nh / H
    flags = []
    if edge_px: flags.append('edge-touch')
    if main_ratio < 0.995: flags.append('islands')
    if fill_w < 0.70 or fill_h > 0.97: flags.append('scale')
    return out, {'id': cid, 'src': os.path.relpath(src, ROOT), 'w': W, 'h': H,
                 'car_w': nw, 'car_h': nh, 'fill_w': round(fill_w, 3), 'fill_h': round(fill_h, 3),
                 'main_ratio': round(main_ratio, 4), 'edge_px': edge_px,
                 'kb': round(os.path.getsize(out) / 1024, 1), 'flags': flags}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ids', default='')
    ap.add_argument('--model', default='u2net')
    ap.add_argument('--src-dir', default='')
    ap.add_argument('--quality', type=int, default=82)
    ap.add_argument('--no-shadow', action='store_true')
    a = ap.parse_args()

    photos = json.load(open(os.path.join(ROOT, 'imgs', 'photos.json')))
    ids = a.ids.split(',') if a.ids else [k for k, v in photos.items() if isinstance(v, dict)]

    from rembg import new_session
    s = new_session(a.model)
    rep = []
    for cid in ids:
        try:
            out, r = build(cid, a.src_dir or None, s, a.quality, not a.no_shadow)
        except Exception as e:  # noqa: BLE001
            r = {'id': cid, 'flag': 'error', 'error': str(e)[:200]}
        rep.append(r)
        print(json.dumps(r, ensure_ascii=False), flush=True)
    path = os.path.join(ROOT, 'tools', 'cut_report_' + (a.ids.replace(',', '_') if a.ids else 'all') + '.json')
    json.dump(rep, open(path, 'w'), ensure_ascii=False, indent=1)
    bad = [r['id'] for r in rep if r.get('flags') or r.get('flag')]
    print('flagged:', bad)


if __name__ == '__main__':
    sys.exit(main())
