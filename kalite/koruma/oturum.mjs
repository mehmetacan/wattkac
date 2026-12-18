// Claude Code SessionStart kancası: git kancalarını depodaki .githooks/ klasörüne bağlar ve kapı kuralını hatırlatır.
import { execFileSync } from "node:child_process"
import { KOK } from "../denetim/ortak.mjs"

execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: KOK })
console.log(
  "Kalite kapısı: app/, site/, worker/ değişince push öncesi `node kalite/kapi.mjs --derle` geçmeli (.githooks/pre-push bunu zorlar). " +
    "kalite/, .githooks/, .claude/settings*.json, tsconfig ve test ayarları ajan tarafından değiştirilemez; kural ihlali susturulmaz, kod düzeltilir.",
)
