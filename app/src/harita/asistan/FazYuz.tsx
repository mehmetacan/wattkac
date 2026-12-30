// Faz'ın yüzü krem dairede: yanıtın yanında göz kırpar, sorunun ve hatanın yanında gözleri açıktır.
import { FazSimge } from "@/components/FazSimge"

export const FazYuz = ({ hazir }: { hazir?: boolean }) => (
  <span className="faz-yuz">
    <FazSimge hal={hazir ? "hazir" : "bos"} />
  </span>
)
