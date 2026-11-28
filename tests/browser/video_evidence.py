"""File: tests/browser/video_evidence.py — bounded review index for recorded smoke.
Engineering layer; reads WebM and report.json; outputs contact JPEG and metadata.
Depends on Python stdlib and runner ffprobe/ffmpeg. Consumer browser-smoke.yml.
Units seconds, pixels; never changes original video. No semantic visual acceptance.
Missing/failed recordings are explicit in video-index.json. Knowledge docs/browser-smoke.md.
Status: validation pending.
"""
import json
import subprocess
import sys
from pathlib import Path

def main(root):
    """Create twelve evenly spaced review frames per actual recording."""
    entries=[]
    for i,video in enumerate(sorted((root/"video").glob("*.webm"))):
        entry={"file":str(video.relative_to(root))}
        try:
            duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(video)],text=True,timeout=45).strip())
            if duration<=0:
                raise ValueError("No positive video duration")
            sheet=root/f"video-contact-{i}.jpg"
            interval=max(duration/12,.01)
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(video),"-vf",f"fps=1/{interval},scale=480:-1,tile=3x4","-frames:v","1",str(sheet)],check=True,timeout=180)
            if not sheet.is_file():
                raise ValueError("No contact sheet produced")
            entry.update({"duration_seconds":duration,"sampling_interval_seconds":interval,"contact_sheet":sheet.name,"status":"PASS"})
        except (OSError,ValueError,subprocess.SubprocessError) as exc:
            entry.update({"status":"BLOCKED","detail":str(exc)[:500]})
        entries.append(entry)
    (root/"video-index.json").write_text(json.dumps({"recordings":entries,"status":"PASS" if entries and all(e["status"]=="PASS" for e in entries) else "NOT VERIFIED","visual_acceptance":"NOT VERIFIED"},indent=2),encoding="utf-8")

if __name__=="__main__":
    root=Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True);main(root)
