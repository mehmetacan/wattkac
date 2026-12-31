"""Belirme zamanlaması: görüntü, ışık ve ses aynı değerleri kullanır (saniye, süre, şiddet)."""
import math,os
VIZT=[(.55,.26,1.0)]  # tek vızt (kullanıcı kararı); çıkışta vızıltı yok
SURE=3.42; ACIK=.86; KAPAN=float(os.environ.get('KAPAN','2.95'))
def guc(t):
    s=0
    for a,d,g in VIZT:
        if a<=t<a+d: s=max(s,g*(.55+.45*math.sin((t-a)*190)))
        elif t>=a+d: s=max(s,g*.8*math.exp(-(t-a-d)/.045))
    return s+(.12 if ACIK<t<KAPAN else 0)
def dolu(t):
    """Gövdenin ne kadarı belirmiş (0-1): tek vızt içinde dolar, sonda sessizce söner."""
    yum=lambda x:(lambda k:k*k*(3-2*k))(max(0,min(1,x)))
    return yum((t-.55)/.28)*(1-yum((t-KAPAN)/.28))
