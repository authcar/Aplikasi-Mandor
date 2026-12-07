"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pratinjau } from "../../../FotoItem";
import { kompresBanyakGambar } from "@/lib/gambar";
import { tahapItem, tahapTerakhir } from "@/lib/portal/progresBoq";
import * as A from "../../aksi";

const MAKS_PER_UNGGAH = 30; // foto yang boleh dipilih sekali unggah; dikirim bertahap (PER_KIRIM per permintaan)
const PER_KIRIM = 4; // harus <= batas per permintaan di app/api/portal/progres-foto (batas body serverless ~4,5 MB)
export const MAKS_FOTO = 50; // sama dengan MAKS_FOTO_PROGRES di lib/portal/progresFoto.js
const tglJkt = (ts) => new Date(ts).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
const berhenti = (e) => e.stopPropagation();

// Unggah foto progres satu item (opsional per tahap) lewat route; dipakai form galeri dan FotoWajib.
// Dikirim bertahap (PER_KIRIM foto per permintaan) supaya tiap permintaan tetap kecil.
// onKirim(terkirim, total) dipanggil tiap bagian berhasil; kalau gagal, error memuat
// jumlah yang sudah masuk (terkirim) dan bagian sebelumnya tidak dibatalkan.
export async function kirimFoto(itemId, tahap, files, caption = "", onKirim) {
  let terkirim = 0;
  onKirim?.(0, files.length);
  for (let n = 0; n < files.length; n += PER_KIRIM) {
    const fd = new FormData();
    fd.set("item_id", itemId);
    if (tahap) fd.set("tahap", tahap);
    if (caption.trim()) fd.set("caption", caption.trim());
    for (const f of await kompresBanyakGambar(files.slice(n, n + PER_KIRIM))) fd.append("foto", f);
    const r = await fetch("/api/portal/progres-foto", { method: "POST", body: fd });
    if (!r.ok) {
      const msg = (await r.json().catch(() => ({}))).error || "foto gagal diunggah.";
      return { error: terkirim ? `${msg} (${terkirim} dari ${files.length} foto sudah terunggah)` : msg, terkirim };
    }
    terkirim += Math.min(PER_KIRIM, files.length - n);
    onKirim?.(terkirim, files.length);
  }
  return {};
}

// Pop up foto WAJIB: satu kotak per fase yang belum punya foto (minimal 1 foto
// masing-masing, boleh banyak), satu caption untuk semuanya. Foto diunggah dulu,
// lalu tahapnya dicatat dalam satu aksi.
export function FotoWajib({ item, s, persen, lewat = [], fase, sisa, aksi, tutup }) {
  const [pilih, setPilih] = useState({}); // { [fase]: File[] }
  const [caption, setCaption] = useState("");
  const [maju, setMaju] = useState(null); // "terkirim/total" selagi mengunggah
  const total = Object.values(pilih).reduce((a, x) => a + x.length, 0);
  const maks = Math.min(MAKS_PER_UNGGAH, sisa);
  const kurang = fase.filter((f) => !pilih[f.k]?.length);
  async function simpan() {
    const ok = await aksi.jalankan(async () => {
      let terkirim = 0;
      for (const f of fase) {
        const files = pilih[f.k] || [];
        if (!files.length) continue; // sudah terunggah pada percobaan sebelumnya
        const r = await kirimFoto(item.id, f.tahap, files, caption, (a) => setMaju(`${terkirim + a}/${total}`));
        // Yang sudah masuk jangan terkirim dua kali.
        setPilih((p) => ({ ...p, [f.k]: r.error ? files.slice(r.terkirim) : [] }));
        if (r.error) return r;
        terkirim += files.length;
      }
      return A.setProgres(item.id, s.k, persen);
    }, `${s.label} ${persen >= 100 ? "✓" : `${persen}%`} · ${item.nama} · ${total} foto`);
    setMaju(null);
    if (ok) tutup();
  }
  return createPortal(
    <div className="fmodal" role="dialog" aria-modal="true" aria-label={`Foto wajib ${s.label}`} onClick={tutup}>
      <div className="fbox" onClick={berhenti}>
        <div className="fhead">
          <b>Foto {s.label} · {item.nama}</b>
          <button type="button" aria-label="Tutup" onClick={tutup}>×</button>
        </div>
        <div className="fprog-body">
          <div className="fprog-form">
            <p className="small" style={{ margin: 0 }}>
              Unggah minimal <b>1 foto</b> untuk {fase.length > 1 ? "tiap bagian di bawah" : <>bagian <b>{fase[0].label}</b></>} (maks. {maks} foto).
            </p>
            {lewat.length > 0 && (
              <p className="small" style={{ margin: 0 }}>
                Tahap sebelumnya ikut selesai 100%: <b>{lewat.map((x) => x.label).join(", ")}</b>.
              </p>
            )}
            {fase.map((f) => (
              <PilihFoto key={f.k} label={f.label} files={pilih[f.k] || []} penuh={total >= maks} sibuk={aksi.sibuk}
                ubah={(files) => setPilih((p) => ({ ...p, [f.k]: files.slice(0, maks - total + (p[f.k]?.length || 0)) }))} />
            ))}
            <input className="inp" type="text" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)}
              placeholder="Caption foto (wajib)" aria-label="Caption foto" required />
            <button type="button" className="btn" disabled={aksi.sibuk || kurang.length > 0 || !caption.trim()} onClick={simpan}>
              {maju ? `Mengunggah ${maju}…` : kurang.length ? `Pilih foto ${kurang[0].label} dulu` : !caption.trim() ? "Isi caption dulu" : `Unggah ${total} foto & catat ${s.label}`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// Tombol pilih foto + pratinjau untuk satu fase di pop up FotoWajib.
function PilihFoto({ label, files, ubah, penuh, sibuk }) {
  const input = useRef(null);
  const pratinjau = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => pratinjau.forEach((u) => URL.revokeObjectURL(u)), [pratinjau]);
  const pilihFile = (e) => {
    const baru = Array.from(e.target.files || []);
    e.target.value = "";
    ubah([...files, ...baru]);
  };
  return (
    <>
      <button type="button" className="act" disabled={sibuk || penuh} onClick={() => input.current?.click()}>
        📷 {files.length ? `Tambah foto ${label} (${files.length})` : `Foto ${label}`}
      </button>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={pilihFile} />
      {files.length > 0 && (
        <div className="fprog-pv">
          {pratinjau.map((u, n) => (
            <span key={u}>
              <img src={u} alt="" />
              <button type="button" aria-label="Buang foto ini" onClick={() => ubah(files.filter((_, k) => k !== n))}>×</button>
            </span>
          ))}
        </div>
      )}
    </>
  );
}

// Foto progres di baris item. Belum ada foto: tombol "+" bulat. Sudah ada: foto
// terbaru sebagai gambar mini (dengan lambang "+" kalau lebih dari satu). Keduanya
// membuka pop up: galeri foto item (berlabel tahap) dan, untuk staf, form unggah
// banyak foto sekaligus dengan pilihan tahap. `lihat` = hanya melihat (tukang).
// Ketukan di sini tidak diteruskan ke baris item (akordeon).
export default function FotoProgres({ item, foto, aksi, lihat }) {
  const [buka, setBuka] = useState(false);
  const tutup = useCallback(() => setBuka(false), []);
  if (lihat && !foto.length) return null;
  const terbaru = foto[foto.length - 1];

  return (
    <span onClick={berhenti} onKeyDown={berhenti} style={{ display: "contents" }}>
      <button type="button" className={`fprog-pic${terbaru ? " ada" : ""}`}
        aria-label={terbaru ? `${foto.length} foto progres ${item.nama}` : `Tambah foto progres ${item.nama}`}
        title={terbaru ? `${foto.length} foto progres` : "Tambah foto progres"} onClick={() => setBuka(true)}>
        {terbaru ? (
          <>
            <img src={terbaru.url} alt="" loading="lazy" />
            {foto.length > 1 && <span className="fprog-lagi" aria-hidden="true">+</span>}
          </>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        )}
      </button>
      {buka && <PopupFoto item={item} foto={foto} aksi={aksi} lihat={lihat} tutup={tutup} />}
    </span>
  );
}

// Caption satu foto: tampil di bawah gambar; staf bisa menambah/mengubahnya (simpan
// saat Enter atau pindah dari kolom).
function CaptionFoto({ foto, aksi, lihat }) {
  const [edit, setEdit] = useState(false);
  const [teks, setTeks] = useState(foto.caption || "");
  useEffect(() => setTeks(foto.caption || ""), [foto.caption]);
  if (lihat) return foto.caption ? <div className="fprog-cap">{foto.caption}</div> : null;
  async function simpan() {
    setEdit(false);
    if (teks.trim() === (foto.caption || "")) return;
    await aksi.jalankan(() => A.ubahCaptionFoto(foto.id, teks), "Caption disimpan.");
  }
  if (edit)
    return (
      <input className="inp fprog-cap-in" autoFocus type="text" maxLength={200} value={teks} placeholder="Caption foto"
        onChange={(e) => setTeks(e.target.value)} onBlur={simpan}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") { setTeks(foto.caption || ""); setEdit(false); } }} />
    );
  return (
    <button type="button" className={`fprog-cap${foto.caption ? "" : " kosong"}`} disabled={aksi.sibuk} onClick={() => setEdit(true)}>
      {foto.caption || "+ Caption"}
    </button>
  );
}

function PopupFoto({ item, foto, aksi, lihat, tutup }) {
  const tahap = tahapItem(item);
  const urut = (f) => (f.tahap ? tahap.findIndex((s) => s.k === f.tahap) : 99);
  const daftar = useMemo(
    () => [...foto].sort((a, b) => urut(a) - urut(b) || a.created_at.localeCompare(b.created_at)),
    [foto] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const namaTahap = (f) => tahap.find((s) => s.k === f.tahap)?.label;
  const [besar, setBesar] = useState(null); // indeks foto yang dibesarkan
  const tutupBesar = useCallback(() => setBesar(null), []);
  const pilih = tahapTerakhir(item)?.k || ""; // tahap foto = tahap terakhir item; "" = umum (tanpa tahap)
  const input = useRef(null);
  const [caption, setCaption] = useState(""); // caption untuk foto yang akan diunggah
  const [maju, setMaju] = useState(null); // "terkirim/total" selagi mengunggah
  const sisa = MAKS_FOTO - foto.length;

  useEffect(() => {
    const tombol = (e) => e.key === "Escape" && besar == null && tutup();
    const tahan = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", tombol);
    return () => {
      document.body.style.overflow = tahan;
      window.removeEventListener("keydown", tombol);
    };
  }, [besar, tutup]);

  // Foto langsung diunggah begitu dipilih, tanpa tombol unggah.
  async function pilihFile(e) {
    const files = Array.from(e.target.files || []).slice(0, Math.min(MAKS_PER_UNGGAH, sisa));
    e.target.value = "";
    if (!files.length) return;
    const ok = await aksi.jalankan(
      () => kirimFoto(item.id, pilih, files, caption, (a, b) => setMaju(`${a}/${b}`)),
      `${files.length} foto ${pilih ? tahap.find((s) => s.k === pilih).label.toLowerCase() : "progres"} diunggah · ${item.nama}`
    );
    setMaju(null);
    if (ok) setCaption("");
  }

  return createPortal(
    <div className="fmodal" role="dialog" aria-modal="true" aria-label={`Foto progres ${item.nama}`} onClick={tutup}>
      <div className="fbox" onClick={berhenti}>
        <div className="fhead">
          <b>Foto progres · {item.nama}</b>
          <button type="button" aria-label="Tutup" onClick={tutup}>×</button>
        </div>
        <div className="fprog-body">
          {daftar.length > 0 && (
            <div className="fprog-grid">
              {daftar.map((f, n) => (
                <div key={f.id} className="fprog-item">
                  <div className="fprog-sel">
                    <button type="button" className="fprog-img" title={`${namaTahap(f) || "Umum"} · ${tglJkt(f.created_at)}`}
                      aria-label={`Perbesar foto ${n + 1} dari ${daftar.length}, ${namaTahap(f) || "umum"}`} onClick={() => setBesar(n)}>
                      <img src={f.url} alt="" loading="lazy" />
                      <span>{namaTahap(f) || "Umum"}</span>
                    </button>
                    {!lihat && (
                      <button type="button" className="fprog-hapus" aria-label="Hapus foto" disabled={aksi.sibuk}
                        onClick={() => confirm("Hapus foto progres ini?") && aksi.jalankan(() => A.hapusFotoProgresItem(f.id), "Foto progres dihapus.")}>
                        ×
                      </button>
                    )}
                  </div>
                  <CaptionFoto foto={f} aksi={aksi} lihat={lihat} />
                </div>
              ))}
            </div>
          )}
          {!lihat && (
            <div className="fprog-form">
              <div className="fl" style={{ margin: 0 }}>Tambah foto</div>
              <input className="inp" type="text" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption untuk foto yang diunggah (wajib)" aria-label="Caption foto" required />
              <button type="button" className="btn" disabled={aksi.sibuk || sisa <= 0 || !caption.trim()} onClick={() => input.current?.click()}>
                {aksi.sibuk ? `Mengunggah${maju ? ` ${maju}` : ""}…` : !caption.trim() ? "Isi caption dulu" : "+ Pilih foto"}
              </button>
              <input ref={input} type="file" accept="image/*" multiple hidden onChange={pilihFile} />
              <p className="small" style={{ margin: 0 }}>Maks. {MAKS_PER_UNGGAH} foto sekali unggah, {MAKS_FOTO} per item (sudah {foto.length}).</p>
            </div>
          )}
        </div>
      </div>
      {besar != null && (
        <Pratinjau nama={item.nama} foto={daftar.map((f) => f.url)} cap={daftar.map((f) => `${f.caption ? `${f.caption} — ` : ""}${namaTahap(f) || "Umum"} · ${tglJkt(f.created_at)}`)}
          mulai={besar} tutup={tutupBesar} />
      )}
    </div>,
    document.body
  );
}
