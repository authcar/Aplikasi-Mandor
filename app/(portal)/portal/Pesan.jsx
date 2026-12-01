"use client";
import { useEffect, useState } from "react";
import LayarMuat from "@/components/LayarMuat";

// Pop up loading selama aksi berjalan dan data baru dimuat, lalu pesan hasil
// aksi yang melayang di atas navigasi bawah supaya tetap terlihat walau sedang
// menggulir jauh. Ketuk pesan untuk menutup.
// Loading: logo Ø Taraco dengan keterangan yang berganti. Ketuk layarnya untuk menyembunyikan (proses tetap jalan).
const KETERANGAN = ["Menyimpan perubahan", "Merapikan data", "Hampir selesai"];

// `keterangan` (opsional) = teks tetap pengganti keterangan yang berganti-ganti, mis. untuk halaman klien.
export function Memuat({ aksi = {}, keterangan }) {
  const [n, setN] = useState(0);
  const [sembunyi, setSembunyi] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x + 1) % KETERANGAN.length), 1800);
    return () => clearInterval(t);
  }, []);
  if (sembunyi) return null;
  return (
    <LayarMuat
      className="ld-tembus ld-tunda"
      keterangan={keterangan || (aksi.memuat ? "Memuat data terbaru" : KETERANGAN[n])}
      kunci={keterangan || (aksi.memuat ? "m" : n)}
      petunjuk="Ketuk untuk menyembunyikan"
      onClick={() => setSembunyi(true)}
    />
  );
}

export default function Pesan({ aksi }) {
  const gagal = aksi.msg.startsWith("Gagal");
  return (
    <>
      {aksi.sibuk && <Memuat aksi={aksi} />}
      {aksi.msg && (
        <button type="button" className={`toast ${gagal ? "b-bad" : "b-ok"}`} role="status" onClick={() => aksi.setMsg("")}>
          {aksi.msg}
        </button>
      )}
    </>
  );
}
