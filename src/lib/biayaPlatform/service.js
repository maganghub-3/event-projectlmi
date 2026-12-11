// Menonaktifkan seluruh biaya platform lain yang masih aktif.
export function deactivateOtherBiaya(tx, activeId) {
  return tx.biayaPlatform.updateMany({
    where: { id: { not: activeId }, aktif: true },
    data: { aktif: false },
  });
}
