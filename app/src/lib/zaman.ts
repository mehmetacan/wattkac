// Uzun işleri bölmek için ana iş parçacığını kısa süre bırakma.

/** Sıradaki görev olarak devam eder: arada bekleyen dokunuş, tuş ve çizim işlenir. */
export const aradaBirak = () => new Promise<void>(devam => setTimeout(devam, 0))
