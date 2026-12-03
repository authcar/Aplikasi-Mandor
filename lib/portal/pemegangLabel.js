// Satu proyek tracker bisa tertaut ke beberapa kartu Taraco. Label pembayaran hanya
// ditulis ke SATU kartu, supaya satu tagihan tidak terhitung dua kali di Awaiting Payment:
// kartu utama; kalau kartu utama sudah dihapus / Cancelled, kartu tambahan tertua yang
// masih ada. Kartu yang tercatat sebagai tambahan tidak dihitung sebagai kartu utama
// proyek lain (proyek itu duplikat, lihat proyekKartu).
//
// proyek: [{ id, taraco_id }]; tambahan: [{ proyek_id, taraco_id }] urut tertua dulu;
// aktif: Set id kartu yang masih ada dan tidak Cancelled.
// -> Map(taraco_id -> id proyek yang labelnya dipasang di kartu itu, atau null = kosongkan)
export function pemegangLabel(proyek, tambahan, aktif) {
  const sebagaiTambahan = new Map(tambahan.map((r) => [r.taraco_id, r.proyek_id]));
  const hasil = new Map();
  for (const p of proyek) {
    const kartu = [
      ...(p.taraco_id && !sebagaiTambahan.has(p.taraco_id) ? [p.taraco_id] : []),
      ...tambahan.filter((r) => r.proyek_id === p.id).map((r) => r.taraco_id),
    ];
    for (const id of kartu) if (!hasil.has(id)) hasil.set(id, null);
    const pemegang = kartu.find((id) => aktif.has(id));
    if (pemegang) hasil.set(pemegang, p.id);
  }
  return hasil;
}
