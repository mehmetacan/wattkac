import type { Page } from "@playwright/test"

/** Android uygulamasının sayfaya eklediği bildirim arayüzünün (wattkac-android → res/raw/bildirim.js) sahtesi. */
export const uygulamaBildirimi = (page: Page, sonuc = "granted") =>
  page.addInitScript(yanit => {
    const depo = localStorage
    const kayitli = () => depo.getItem("deneme.abone") === "1"
    const unsubscribe = async () => {
      depo.setItem("deneme.abone", "0")
      return true
    }
    const abonelik = () => {
      const endpoint = "https://fcm.googleapis.com/wattkac-android/" + (depo.getItem("deneme.adres") ?? "bir")
      return { endpoint, unsubscribe, toJSON: () => ({ endpoint }) }
    }
    const pushManager = {
      getSubscription: async () => (kayitli() ? abonelik() : null),
      subscribe: async () => {
        depo.setItem("deneme.abone", "1")
        return abonelik()
      },
    }
    const izin = {
      permission: depo.getItem("deneme.izin") ?? "default",
      requestPermission: async () => {
        depo.setItem("deneme.sorulan", String(Number(depo.getItem("deneme.sorulan")) + 1))
        depo.setItem("deneme.izin", yanit)
        izin.permission = yanit
        return yanit
      },
    }
    const hizmet = Object.assign(new EventTarget(), {
      ready: Promise.resolve({ pushManager }),
      register: async () => new EventTarget(),
      controller: null,
    })
    Object.defineProperty(window, "Notification", { value: izin, configurable: true })
    Object.defineProperty(window, "PushManager", { value: pushManager, configurable: true })
    Object.defineProperty(navigator, "serviceWorker", { value: hizmet, configurable: true })
  }, sonuc)

/** Android uygulamasının tarayıcı kimliği. */
export const uygulamaKimligi = (page: Page) =>
  page.addInitScript(() => {
    const value = navigator.userAgent + " Android WattKacAndroid/1.0"
    Object.defineProperty(navigator, "userAgent", { value, configurable: true })
  })
