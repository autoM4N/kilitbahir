# Konsept sayfasını (docs/konsept-atlas.png) parçalara ayırıp src/client/assets/atlas.webp + atlas.json üretir.
# Kullanım: python3 tools/slice_atlas.py  (Pillow, numpy, scipy gerekir)
import numpy as np, json
from PIL import Image
from scipy import ndimage
src=Image.open('docs/konsept-atlas.png').convert('RGBA')
R={
 # binalar
 'konak':(1300,88,1438,215),'cadir_beyaz':(768,205,845,298),'cadir_yesil':(846,205,960,298),
 'ev_bayrak':(961,190,1055,306),'kulube':(1055,218,1120,304),'kule':(1118,186,1185,314),
 'tas_ev':(1188,205,1308,307),'tas_kulube':(1308,222,1390,305),'atolye':(1388,205,1470,307),'baraka':(1469,232,1525,304),
 # savunma
 'siper_uzun':(10,555,196,636),'siper_L':(193,552,456,636),'siginak':(453,555,592,625),'top_mevzi':(590,550,722,637),'duvar':(15,632,147,693),
 # deniz
'gemi2':(207,712,382,808),'gemi3':(378,722,533,815),'gemi4':(533,720,703,815),
 'sandal1':(150,810,252,845),'sandal2':(255,810,352,847),'sandal3':(375,813,465,851),'sandal4':(473,817,545,855),
 # ekipman ve diğer
 'top':(823,580,948,665),'sandik_yigin':(1253,624,1368,720),'askeri_sandik':(1418,580,1530,680),'mermi_sandik':(1183,586,1255,665),'kucuk_sandik':(1256,589,1302,630),
 'agac1':(808,710,888,810),'agac_sari':(886,710,965,815),'cam2':(966,710,1035,805),'cam1':(1033,714,1093,795),'cali':(1093,718,1173,793),
 'kaya':(1183,724,1265,795),'kaya2':(1263,749,1295,792),'cali2':(1281,739,1348,790),'cali3':(1161,771,1220,818),'kayacik':(1101,786,1150,820),'tas_yigin':(1111,815,1205,850),
 'kum_torba':(801,809,858,858),'araba':(858,804,913,860),'varil':(916,812,955,858),'kagni':(1036,794,1103,849),'sandik2':(1213,799,1280,858),'saman':(1398,788,1474,860),
 'patlama1':(1008,880,1075,960),'patlama2':(1076,880,1145,948),'duman1':(1146,868,1215,950),'duman2':(1213,865,1285,945),
 'krater1':(1013,966,1065,1015),'krater2':(1073,958,1130,1015),'toz':(1138,964,1192,1015),'bulut':(1193,939,1285,1015),
 'madalya':(1313,934,1355,1002),'defne':(1376,939,1450,1012),'portre':(528,874,614,984),
 # karolar (tam kare)
 'karo_bag':(14,123,88,212),'karo_iskele':(670,121,749,212),
}
TILES={'karo_bag','karo_iskele','portre'}
out={}
for k,(x0,y0,x1,y1) in R.items():
    im=src.crop((x0,y0,x1,y1)); a=np.array(im)
    if k in TILES:
        a[...,3]=255; out[k]=Image.fromarray(a); continue
    m=a[...,3]>90
    lab,n=ndimage.label(m)
    if n==0: print('BOŞ',k); continue
    sizes=ndimage.sum(m,lab,range(1,n+1)); big=sizes.max()
    keep=np.isin(lab,[i+1 for i,s in enumerate(sizes) if s>=big*.06 and s>=12])
    keep=ndimage.binary_fill_holes(keep)
    # beyaz kenar halesini temizle
    rgb=a[...,:3].astype(int); white=(rgb.min(axis=2)>222)&((rgb.max(axis=2)-rgb.min(axis=2))<18)
    edge=keep&~ndimage.binary_erosion(keep,iterations=2)
    keep&=~(edge&white)
    a[...,3]=np.where(keep,np.maximum(a[...,3],200),0)
    ys,xs=np.where(keep); a=a[ys.min():ys.max()+1, xs.min():xs.max()+1]
    out[k]=Image.fromarray(a)
# raf paketleme
items=sorted(out.items(),key=lambda kv:-kv[1].size[1]); W=1024; x=y=rowh=0; pos={}
for k,im in items:
    w,h=im.size
    if x+w>W: x=0; y+=rowh+2; rowh=0
    pos[k]=(x,y,w,h); x+=w+2; rowh=max(rowh,h)
H=y+rowh; atlas=Image.new('RGBA',(W,H))
for k,im in out.items(): atlas.paste(im,pos[k][:2])
atlas.save('src/client/assets/atlas.webp','WEBP',quality=88,method=6)
json.dump(pos,open('src/client/assets/atlas.json','w'),separators=(',',':'))
print(len(pos),'parça',W,'x',H)
bg=Image.new('RGBA',atlas.size,(60,90,60,255)); bg.alpha_composite(atlas); bg.save('docs/atlas-onizleme.png')
