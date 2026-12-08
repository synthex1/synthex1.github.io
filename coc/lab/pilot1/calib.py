import numpy as np
# Pilot 1 scripts: rough, constants belong to the 8 Dec 2026 "Paper Map" recording. See ../README.md.
P=41.3
WP,WQ=8.2,16.59          # wall-top centre phases (measured from wall mask)
GOFF=18.0                # 0.8*h: ground is h px below wall tops (h~22.5 px), estimated from tower bases
GP,GQ=WP+GOFF,WQ+GOFF
OI,OJ=-22,17               # absolute index offsets (map top corner near (-2,0))
def pq(x,y): return -0.6*x+0.8*y, 0.6*x+0.8*y
def wall_tile(x,y):
    p,q=pq(x,y); return int(round((q-WQ)/P))+OI, int(round((p-WP)/P))+OJ
def wall_top_px(i,j):
    q=WQ+(i-OI)*P; p=WP+(j-OJ)*P
    return ((q-p)/1.2, (p+q)/1.6)
def ground(x,y):
    """continuous tile coords (i,j); tile (i,j) spans [i,i+1)x[j,j+1)"""
    p,q=pq(x,y); return (q-GQ)/P+0.5+OI, (p-GP)/P+0.5+OJ
def ground_px(i,j):
    q=GQ+(i-0.5-OI)*P; p=GP+(j-0.5-OJ)*P
    return ((q-p)/1.2, (p+q)/1.6)
