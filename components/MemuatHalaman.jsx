import LayarMuat from "@/components/LayarMuat";

// Isi semua loading.jsx: tampil seketika saat berpindah halaman, selagi data dimuat di server.
// Kelas ld-halaman dipakai MemuatGlobal (dan CSS) supaya pop up tidak menumpuk di atasnya.
export default function MemuatHalaman() {
  return <LayarMuat className="ld-halaman" />;
}
