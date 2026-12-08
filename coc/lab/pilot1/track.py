import subprocess, numpy as np, cv2, sys
def decode(fn, t0, t1, crop):
    W,H,X0,Y0=crop
    ts=[float(l.split(',')[0]) for l in open(fn[0]+'_ts.txt') if l.strip()]
    cmd=['ffmpeg','-v','error','-i',fn+'.mov','-fps_mode','passthrough','-vf',f'crop={W}:{H}:{X0}:{Y0}','-f','rawvideo','-pix_fmt','rgb24','-']
    raw=subprocess.run(cmd,capture_output=True).stdout
    n=len(raw)//(W*H*3)
    fr=np.frombuffer(raw,np.uint8)[:n*W*H*3].reshape(n,H,W,3)
    assert n==len(ts),(n,len(ts))
    ts=np.array(ts); sel=(ts>=t0)&(ts<t1)
    return ts[sel], fr[sel]
