# remotion-voxcpm

**Narasi text-to-speech lokal untuk [Remotion](https://www.remotion.dev), ditenagai [VoxCPM2](https://github.com/openbmb/voxcpm) yang jalan di komputer kamu sendiri.**

Tulis baris narasi per adegan, generate suara secara lokal — gratis, tanpa API key, tanpa biaya per karakter — lalu dapat manifest yang akurat per frame, jadi narasi, subtitle, dan timing adegan di komposisi Remotion kamu selalu sinkron.

Dibuat untuk kreator video Indonesia/SEA: pelafalan bahasa Indonesia VoxCPM2 terdengar natural, dan preset suaranya mencakup narator dewasa, remaja, dan anak.

> Full documentation in English: [README.md](README.md)

## Demo — dengarkan

Narasi asli hasil generate lokal dengan tool ini (bahasa Indonesia, preset
`dewasa`): **[▶ narration.mp3](examples/storybook/demo/narration.mp3)**
(18,24 detik, tiga baris cerita anak dengan jeda 400 ms). File MP3/WAV per
baris, [manifest](examples/storybook/demo/manifest.json) akurat per frame,
dan perintah persisnya ada di
[`examples/storybook/demo`](examples/storybook/demo). Generate-nya jalan di
VM CPU-only dan memakan 6 menit 15 detik untuk tiga baris — setelah itu
hasilnya ter-cache.

## Coba cepat (mode mock, tanpa download model)

Mode mock membuat audio hening dengan estimasi durasi, supaya kamu bisa membangun dan menguji seluruh komposisi sebelum download model ~3,4 GB.

```bash
npm install remotion-voxcpm
npx remotion-voxcpm generate narration.json --out public/narration --mock
```

Contoh `narration.json`:

```json
{
  "fps": 30,
  "voice": "dewasa",
  "lines": [
    { "id": "intro", "text": "Halo, selamat datang di cerita kami." },
    { "id": "isi", "text": "Di sebuah desa kecil, hiduplah seekor kelinci pemberani.", "voice": "anak" }
  ]
}
```

Hasilnya: `manifest.json` + satu file WAV per baris. Di Remotion:

```tsx
import { Narration, Subtitles, narrationMetadata } from "remotion-voxcpm/remotion";
```

## Narasi asli

Generate asli memakai `voxcpm2-cli` dari [llama.cpp-omni](https://github.com/tc-mb/llama.cpp-omni) dan bobot GGUF dari [DennisHuang648/VoxCPM2-GGUF](https://huggingface.co/DennisHuang648/VoxCPM2-GGUF) (~3,4 GB, tidak dibundel di paket ini). Atur `VOXCPM_BIN`, `VOXCPM_BASE_MODEL`, dan `VOXCPM_ACOUSTIC_MODEL`, cek dengan `npx remotion-voxcpm doctor`, lalu jalankan generate tanpa `--mock`.

Catatan jujur soal kecepatan: di CPU, satu kalimat bisa memakan waktu beberapa menit. Karena itu hasil generate di-cache berdasarkan hash konten — ubah satu baris, hanya baris itu yang di-generate ulang.

## Preset suara

| Preset   | Suara |
|----------|-------|
| `dewasa` | Perempuan dewasa, hangat dan natural |
| `remaja` | Remaja perempuan, cerah dan ceria |
| `anak`   | Anak perempuan kecil, imut, nada tinggi |

Suara lain bisa dideskripsikan bebas lewat field `prompt` per baris, atau cloning lewat `cloneRef` (hanya kloning suara yang kamu punya haknya).

## Contoh

[`examples/storybook`](examples/storybook) — narasi cerita anak tiga baris lengkap dengan config, manifest hasil mock, dan komposisi Remotion minimal.

## Kredit & lisensi

Model: [VoxCPM2](https://github.com/openbmb/voxcpm) (OpenBMB). Runtime GGUF: [llama.cpp-omni](https://github.com/tc-mb/llama.cpp-omni). Bobot: [DennisHuang648/VoxCPM2-GGUF](https://huggingface.co/DennisHuang648/VoxCPM2-GGUF). Proyek ini adalah lapisan pipeline/integrasinya.

Lisensi MIT © Bintang Fajar.
