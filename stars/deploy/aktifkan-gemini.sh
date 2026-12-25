#!/usr/bin/env bash
# Mengisi kunci Gemini untuk MODE UJI ALLIES (data contoh saja). Kunci diketik di sini, tidak tampil di layar dan tidak masuk riwayat perintah.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ -f .env ] || { echo "[GAGAL] deploy/.env belum ada."; exit 1; }
read -rsp "Tempel kunci Gemini lalu Enter: " KUNCI; echo
[[ "$KUNCI" =~ ^[A-Za-z0-9_.-]{20,200}$ ]] || { echo "[GAGAL] Bentuk kunci tidak dikenal. Tidak ada yang diubah."; exit 2; }
CADANGAN=".env.sebelum-gemini.$(date +%Y%m%d%H%M%S)"
( umask 077; cp .env "$CADANGAN" ); chmod 600 .env "$CADANGAN"
atur() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi; }
atur GEMINI_API_KEY "$KUNCI"; atur GEMINI_TINGKAT gratis; atur ALLIES_PENYEDIA gemini; atur ALLIES_DATA_ASLI tidak
unset KUNCI
docker compose --env-file .env up -d --no-deps app
echo "[OK] Mode uji aktif. Masuk sebagai Super Admin, buka ALLIES, tekan ikon tabung uji."
echo "[OK] Data asli tidak dikirim ke layanan gratis."
