# ============================================================
# STARS/EMAS - tarik cadangan harian dari VPS ke Google Drive (PC Windows)
# Cadangan dibuat di VPS tiap 02:30 WIB oleh "pasang-vps.sh cadangan" (/root/cadangan-stars).
# Skrip ini menyalin berkas yang belum ada ke folder Google Drive, memeriksa ukurannya,
# dan menyimpan $Simpan berkas terbaru. Butuh kunci SSH PC yang sudah terdaftar di VPS.
# Didaftarkan sebagai tugas terjadwal "STARS - Tarik Cadangan VPS".
# ============================================================
param(
  [string]$Tujuan = "G:\My Drive\Cadangan Data VPS STARS-EMAS",
  [int]$Simpan = 30
)
$ErrorActionPreference = "Stop"
$vps = (Get-Content (Join-Path $PSScriptRoot "vps-alamat.txt") -TotalCount 1).Trim()
$sumber = "/root/cadangan-stars"
if (-not (Test-Path $Tujuan)) { New-Item -ItemType Directory -Path $Tujuan | Out-Null }
$log = Join-Path $Tujuan "log-tarik-cadangan.txt"
function Catat($s) { "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $s" | Out-File $log -Append -Encoding utf8; Write-Output $s }

try {
  $daftar = & ssh -o BatchMode=yes -o ConnectTimeout=30 $vps "cd $sumber && stat -c '%n %s' stars-*.tgz" 2>&1
  if ($LASTEXITCODE -ne 0) { throw "ssh gagal: $daftar" }
  $baru = 0
  foreach ($baris in $daftar) {
    $nama, $ukuran = $baris -split ' '
    $file = Join-Path $Tujuan $nama
    if ((Test-Path $file) -and ((Get-Item $file).Length -eq [long]$ukuran)) { continue }
    & scp -q -o BatchMode=yes "${vps}:$sumber/$nama" "$file.sebagian"
    if ($LASTEXITCODE -ne 0) { throw "scp gagal untuk $nama" }
    if ((Get-Item "$file.sebagian").Length -ne [long]$ukuran) { Remove-Item "$file.sebagian"; throw "ukuran $nama tidak cocok" }
    Move-Item -Force "$file.sebagian" $file
    Catat "disalin: $nama ($([math]::Round([long]$ukuran/1MB,1)) MB)"; $baru++
  }
  $lama = Get-ChildItem $Tujuan -Filter "stars-*.tgz" | Sort-Object Name -Descending | Select-Object -Skip $Simpan
  foreach ($f in $lama) { Remove-Item $f.FullName; Catat "dihapus (lebih dari $Simpan): $($f.Name)" }
  $jumlah = (Get-ChildItem $Tujuan -Filter "stars-*.tgz").Count
  Catat "selesai: $baru berkas baru, $jumlah cadangan tersimpan"
  exit 0
} catch {
  Catat "GAGAL: $($_.Exception.Message)"
  exit 1
}
