import React, { useEffect } from 'react';

interface SchemaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SchemaModal: React.FC<SchemaModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id="schema-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/50 dark:bg-dark-surface-container-lowest/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schema-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-lg overflow-hidden">
        <header className="px-5 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              schema
            </span>
            <h2
              id="schema-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Skema Graf &amp; Properti Neo4j
            </h2>
          </div>
          <button
            id="btn-close-schema"
            type="button"
            onClick={onClose}
            aria-label="Tutup modal skema"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface mb-2">
              Tipe Node &amp; Properti Utama
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-node-komponen" aria-hidden="true" />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    :Komponen
                  </span>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  id, kode_part, nama, harga, pagerank, komunitas
                </p>
              </div>

              <div className="p-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-node-varian" aria-hidden="true" />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    :Varian &amp; :Model
                  </span>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  id, nama, tahun_produksi, kode_mesin
                </p>
              </div>

              <div className="p-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-node-pemasok" aria-hidden="true" />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    :Pemasok &amp; :Bengkel
                  </span>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  id, nama, kota, tier, rating_sla
                </p>
              </div>

              <div className="p-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-node-merek" aria-hidden="true" />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    :Perusahaan, :Merek, :Kategori
                  </span>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  id, nama, grup_astra, deskripsi
                </p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface mb-2">
              Relasi Graf Pengetahuan
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {[
                'MEMILIKI_MEREK',
                'MEMPRODUKSI',
                'MEMILIKI_VARIAN',
                'MEMAKAI_KOMPONEN',
                'KOMPATIBEL_DENGAN',
                'DIPASOK_OLEH',
                'TERMASUK_DALAM',
                'DISTRIBUSI_KE',
              ].map((rel) => (
                <span
                  key={rel}
                  className={`font-mono text-mono-sm px-2 py-1 rounded-sm ${
                    rel === 'KOMPATIBEL_DENGAN'
                      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  {rel}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
