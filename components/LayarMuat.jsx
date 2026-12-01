import { useId } from "react";
import "./LayarMuat.css";

// Layar loading logo "Ø" Taraco, sama dengan LoadingScreen di website Taraco
// Project Management: cincin tersapu masuk, garis miring memotongnya, keduanya
// tersapu keluar lalu berulang, di dalam lingkaran tipis yang berputar.
// Dipakai semua tampilan loading di aplikasi lapangan dan Portal Klien.

/* geometri dijiplak dari logo, berpusat di 0,0 */
const O =
  "M-157 0a157 169 0 1 0 314 0a157 169 0 1 0 -314 0Z" +
  "M-89 1a87 110 0 1 0 174 0a87 110 0 1 0 -174 0Z";
const GARIS = "M-147 160L144 -158";
/* garis tengah cincin, mulai dari jam 12: topeng yang menyapunya masuk */
const SAPU = "M0 -140a122 140 0 1 1 0 280a122 140 0 1 1 0 -280";

export function LogoMuat() {
  // Dua layar bisa tampil bersamaan, jadi id topeng harus unik.
  const id = `ld-mask-${useId().replace(/:/g, "")}`;
  return (
    <svg className="ld-art" viewBox="-250 -250 500 500" aria-hidden="true" focusable="false">
      <circle className="ld-track" r="236" />
      <g className="ld-orbit">
        <circle className="ld-tail" r="236" pathLength="1" strokeDasharray="0.3 0.7" />
        <circle r="236" pathLength="1" strokeDasharray="0.09 0.91" strokeDashoffset="-0.21" />
      </g>
      <g className="ld-mark">
        <mask id={id} maskUnits="userSpaceOnUse" x="-250" y="-250" width="500" height="500">
          <path className="ld-sweep" d={SAPU} pathLength="1" />
        </mask>
        <g className="ld-ghost">
          <path className="ld-isi" d={O} fillRule="evenodd" />
          <path className="ld-miring" d={GARIS} />
        </g>
        <path className="ld-isi" d={O} fillRule="evenodd" mask={`url(#${id})`} />
        <path className="ld-cut" d={GARIS} pathLength="1" />
      </g>
    </svg>
  );
}

// keterangan: teks di bawah logo; ganti `kunci` supaya teks barunya beranimasi.
// onClick (opsional): dipakai pop up yang bisa diketuk untuk disembunyikan.
export default function LayarMuat({ keterangan = "Memuat halaman", kunci, petunjuk, onClick, className = "" }) {
  return (
    <div className={`ld ${className}`} role="status" aria-live="polite" aria-busy="true" onClick={onClick}>
      <div className="ld-wrap">
        <LogoMuat />
        <div key={kunci} className="ld-cap">{keterangan}</div>
        {petunjuk && <div className="ld-tip">{petunjuk}</div>}
      </div>
    </div>
  );
}
