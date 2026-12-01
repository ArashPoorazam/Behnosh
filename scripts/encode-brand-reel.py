"""Encode the 12-second website reel after rendering with --step 3.

blender -b -t 12 --python scripts/render-brand-reel.py -- --step 3
python scripts/encode-brand-reel.py
Requires FFmpeg with libx264 and libwebp. No external footage or audio is used.
"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent.parent
FRAMES = ROOT / ".local/brand-reel/frames"
OUT = ROOT / "apps/web/public/assets/reel"
OUT.mkdir(parents=True, exist_ok=True)

for frame in range(96):
    if not (FRAMES / f"frame-{frame:04d}.png").is_file():
        raise SystemExit(f"Missing frame {frame}; finish the render before encoding.")

subprocess.run([
    "ffmpeg", "-hide_banner", "-loglevel", "warning", "-y",
    "-framerate", "8", "-i", str(FRAMES / "frame-%04d.png"),
    "-vf", "tpad=stop_mode=clone:stop_duration=0.5,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd_threshold=10",
    "-t", "12", "-an", "-c:v", "libx264", "-preset", "slow",
    "-crf", "21", "-pix_fmt", "yuv420p", "-threads", "4",
    "-movflags", "+faststart", "-metadata", "title=Behnoush — A World of Taste",
    str(OUT / "behnoush-reel-v1.mp4"),
], check=True)
subprocess.run([
    "ffmpeg", "-hide_banner", "-loglevel", "warning", "-y",
    "-i", str(FRAMES / "frame-0000.png"), "-frames:v", "1",
    "-c:v", "libwebp", "-quality", "85",
    str(OUT / "behnoush-reel-poster-v1.webp"),
], check=True)
print(f"Encoded {OUT / 'behnoush-reel-v1.mp4'}")
