param([string]$FFmpeg='ffmpeg')
. "$PSScriptRoot/environment.ps1"
New-Item -ItemType Directory -Force -Path media-storage | Out-Null
Invoke-Native $FFmpeg @('-hide_banner','-loglevel','error','-y','-i','frontend/public/art/rift.jpg',
    '-f','lavfi','-i','sine=frequency=110:sample_rate=48000',
    '-vf',"scale=1920:-1,zoompan=z='min(1.12,1+on*0.00045)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=288:s=960x540:fps=24,fade=t=in:d=1,fade=t=out:st=11:d=1",
    '-af','volume=0.06,afade=t=in:d=1,afade=t=out:st=11:d=1',
    '-t','12','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','media-storage/demo.mp4')
