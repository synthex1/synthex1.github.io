import numpy as np, subprocess, calib
from PIL import Image
def frame(fn,t):
    out=f'fr_{fn}_{t:.2f}.png'
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',fn+'.mov','-frames:v','1','-vf','eq=brightness=0.06:contrast=1.3:gamma=1.4',out])
    return out
def wallset(png, region=(-3,25,-3,25), thr=0.5):
    im=np.asarray(Image.open(png).convert('RGB')).astype(float)
    mx=im.max(2); mn=im.min(2)
    mask=(mn>150)&((mx-mn)<18)
    S={}
    for i in range(region[0],region[1]):
        for j in range(region[2],region[3]):
            x,y=calib.wall_top_px(i,j); x,y=int(round(x)),int(round(y))
            if not (20<x<mask.shape[1]-20 and 20<y<1280): continue
            S[(i,j)]=mask[y-6:y+7,x-9:x+10].mean()
    return S
