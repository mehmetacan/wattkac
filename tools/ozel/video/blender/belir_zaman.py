"""Belirme zamanlaması: görüntü, ışık ve ses aynı değerleri kullanır (saniye, süre, şiddet)."""
import math
VIZT=[(.46,.10,.7),(.64,.13,1.0),(.88,.17,1.0),(1.12,.07,.55),(2.92,.10,.8),(3.08,.14,1.0)]
SURE=3.42; ACIK=1.15; KAPAN=2.92
def guc(t):
    s=0
    for a,d,g in VIZT:
        if a<=t<a+d: s=max(s,g*(.55+.45*math.sin((t-a)*190)))
        elif t>=a+d: s=max(s,g*.8*math.exp(-(t-a-d)/.045))
    return s+(.12 if ACIK<t<KAPAN else 0)
def dolu(t):
    """Gövdenin ne kadarı belirmiş (0-1); her vızt'ta sıçrar."""
    if t<.46: return 0
    if t<.64: return .28
    if t<.88: return .62
    if t<2.92: return min(1,.85+(t-.88)/.27*.15)
    if t<3.08: return .7
    return max(0,.55-(t-3.08)/.14*.55)
