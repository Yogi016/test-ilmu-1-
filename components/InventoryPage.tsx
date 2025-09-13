import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { BiodiversityType, ConservationStatus } from '../types';
import { addPhotoToRecord, createBiodiversityRecord } from '../db';

const Recenter: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (!isNaN(lat) && !isNaN(lng)) {
      map.setView([lat, lng], 17);
    }
  }, [lat, lng, map]);
  return null;
};

const markerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const statusOptions: ConservationStatus[] = ['Common', 'Endangered', 'Endemic', 'Protected'];

type PendingItem = {
  type: BiodiversityType;
  speciesName: string;
  plotName: string;
  status: ConservationStatus;
  year: number;
  lat: number | null;
  lng: number | null;
  treeHeight: number | null;
  photoFile: File | null;
};

const InventoryPage: React.FC<{ setLoading: (loading: boolean) => void }> = ({ setLoading }) => {
  const [type, setType] = useState<BiodiversityType>(BiodiversityType.Flora);
  const [speciesName, setSpeciesName] = useState('');
  const [plotName, setPlotName] = useState('Inventarisasi');
  const [status, setStatus] = useState<ConservationStatus>('Common');
  const [year, setYear] = useState<number>(new Date().getFullYear());

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [isWatching, setIsWatching] = useState(false);
  const watchId = useRef<number | null>(null);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [treeHeight, setTreeHeight] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (watchId.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId.current);
      }
    };
  }, []);

  const startWatch = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Perangkat tidak mendukung Geolocation.');
      return;
    }
    setErrorMsg(null);
    try {
      watchId.current = navigator.geolocation.watchPosition(
        (pos) => {
          setLat(pos.coords.latitude);
          setLng(pos.coords.longitude);
          setAccuracy(pos.coords.accuracy ?? null);
        },
        (err) => {
          setErrorMsg(err.message || 'Gagal mendapatkan lokasi.');
          setIsWatching(false);
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
      );
      setIsWatching(true);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Gagal mulai GPS.');
    }
  };

  const stopWatch = () => {
    if (watchId.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
    }
    watchId.current = null;
    setIsWatching(false);
  };

  const handleAddToList = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (!speciesName.trim()) {
      setErrorMsg('Nama spesies wajib diisi.');
      return;
    }

    const item: PendingItem = {
      type,
      speciesName: speciesName.trim(),
      plotName: plotName.trim() || 'Inventarisasi',
      status,
      year,
      lat,
      lng,
      treeHeight: type === BiodiversityType.Flora ? (treeHeight ?? null) : null,
      photoFile,
    };
    setPendingItems(prev => [...prev, item]);

    setSuccessMsg('Ditambahkan ke daftar. Belum disimpan.');
    setSpeciesName('');
    setPhotoFile(null);
    setTreeHeight(null);
  };

  const removePendingItem = (index: number) => {
    setPendingItems(prev => prev.filter((_, i) => i !== index));
  };

  const clearPending = () => setPendingItems([]);

  const handleConfirmSaveAll = async () => {
    setIsConfirmOpen(false);
    if (pendingItems.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      for (const item of pendingItems) {
        const recordId = await createBiodiversityRecord({
          plot_name: item.plotName,
          year: item.year,
          type: item.type,
          species_name: item.speciesName,
          status: item.status,
          latitude: item.lat ?? null,
          longitude: item.lng ?? null,
          tinggi_pohon: item.type === BiodiversityType.Flora ? (item.treeHeight ?? null) : null,
          condition: null,
        });
        if (item.photoFile) {
          const captureDate = new Date().toISOString().slice(0, 10);
          await addPhotoToRecord(recordId, item.photoFile, captureDate);
        }
      }
      clearPending();
      setSuccessMsg('Semua data berhasil disimpan.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Sebagian atau seluruh data gagal disimpan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Inventarisasi</h2>
        <p className="text-gray-600 dark:text-gray-300 mt-1">Tambah data Flora/Fauna dengan lokasi GPS dan foto opsional.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAddToList} className="bg-white dark:bg-gray-800 rounded-lg shadow p-5 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Kategori</label>
            <div className="mt-2 inline-flex rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-700">
              <button type="button" onClick={() => setType(BiodiversityType.Flora)} className={`px-4 py-2 text-sm font-semibold ${type === BiodiversityType.Flora ? 'bg-emerald-500 text-white' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'}`}>Flora</button>
              <button type="button" onClick={() => setType(BiodiversityType.Fauna)} className={`px-4 py-2 text-sm font-semibold ${type === BiodiversityType.Fauna ? 'bg-emerald-500 text-white' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'}`}>Fauna</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nama Spesies</label>
              <input value={speciesName} onChange={(e) => setSpeciesName(e.target.value)} required placeholder="cth: Shorea leprosula" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Plot/Lokasi</label>
              <input value={plotName} onChange={(e) => setPlotName(e.target.value)} placeholder="cth: Plot A-01" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
          </div>

          {type === BiodiversityType.Flora && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tinggi Pohon (m)</label>
              <input
                type="number"
                step="0.1"
                value={treeHeight ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setTreeHeight(v === '' ? null : parseFloat(v));
                }}
                placeholder="cth: 12.5"
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ConservationStatus)} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm">
                {statusOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Tahun</label>
              <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value || String(new Date().getFullYear()), 10))} className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Foto (opsional)</label>
            <input type="file" accept="image/*" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm text-gray-700 dark:text-gray-300" />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-sm">
              {errorMsg && <span className="text-red-600 dark:text-red-400 mr-3">{errorMsg}</span>}
              {successMsg && <span className="text-emerald-600 dark:text-emerald-400 mr-3">{successMsg}</span>}
            </div>
            <button type="submit" className="px-6 py-2 text-sm font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 shadow">
              Tambah ke Daftar
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Lokasi (GPS Langsung)</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">Aktifkan GPS untuk menangkap koordinat secara real-time.</p>
            </div>
            <div className="space-x-2">
              {!isWatching ? (
                <button onClick={startWatch} className="px-4 py-2 text-sm font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700">Mulai GPS</button>
              ) : (
                <button onClick={stopWatch} className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-600 text-white hover:bg-gray-700">Hentikan</button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400">Latitude</label>
              <input value={lat ?? ''} readOnly className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm sm:text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400">Longitude</label>
              <input value={lng ?? ''} readOnly className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 shadow-sm sm:text-sm" />
            </div>
          </div>

          {accuracy != null && (
            <p className="text-xs text-gray-500 dark:text-gray-400">Akurasi: ±{Math.round(accuracy)} m</p>
          )}

          <div className="h-64 overflow-hidden rounded-md border border-gray-200 dark:border-gray-700">
            <MapContainer center={[lat || -6.2, lng || 106.8]} zoom={lat && lng ? 17 : 5} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution="Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community"
              />
              {lat != null && lng != null && (
                <>
                  <Recenter lat={lat} lng={lng} />
                  <Marker position={[lat, lng]} icon={markerIcon} />
                </>
              )}
            </MapContainer>
          </div>
        </div>
      </div>

      {/* Pending List Section */}
      <div className="mt-6 lg:mt-8 lg:col-span-2">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Daftar Pending</h3>
            <div className="space-x-2">
              <button
                onClick={() => setIsConfirmOpen(true)}
                disabled={pendingItems.length === 0}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Konfirmasi & Simpan ({pendingItems.length})
              </button>
              <button
                onClick={clearPending}
                disabled={pendingItems.length === 0}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-600 text-white hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Bersihkan
              </button>
            </div>
          </div>
          {pendingItems.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">Belum ada data di daftar. Tambahkan lewat form di atas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Jenis</th>
                    <th className="px-3 py-2 text-left font-semibold">Spesies</th>
                    <th className="px-3 py-2 text-left font-semibold">Plot</th>
                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                    <th className="px-3 py-2 text-left font-semibold">Tahun</th>
                    <th className="px-3 py-2 text-left font-semibold">Lat</th>
                    <th className="px-3 py-2 text-left font-semibold">Lng</th>
                    <th className="px-3 py-2 text-left font-semibold">Tinggi (m)</th>
                    <th className="px-3 py-2 text-left font-semibold">Foto</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {pendingItems.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">{it.type}</td>
                      <td className="px-3 py-2">{it.speciesName}</td>
                      <td className="px-3 py-2">{it.plotName}</td>
                      <td className="px-3 py-2">{it.status}</td>
                      <td className="px-3 py-2">{it.year}</td>
                      <td className="px-3 py-2">{it.lat ?? '-'}</td>
                      <td className="px-3 py-2">{it.lng ?? '-'}</td>
                      <td className="px-3 py-2">{it.treeHeight ?? '-'}</td>
                      <td className="px-3 py-2">{it.photoFile ? it.photoFile.name : '-'}</td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => removePendingItem(idx)} className="px-3 py-1 text-xs font-semibold rounded-md bg-red-600 text-white hover:bg-red-700">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal (simple) */}
      {isConfirmOpen && (
        <div className="fixed inset-0 z-[6000] bg-black/60 flex items-center justify-center" onClick={() => setIsConfirmOpen(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl m-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h4 className="text-lg font-bold text-gray-900 dark:text-white">Konfirmasi Penyimpanan</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300">Periksa kembali data berikut sebelum disimpan ke database.</p>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              <ul className="space-y-3">
                {pendingItems.map((it, i) => (
                  <li key={i} className="p-3 rounded-md border border-gray-200 dark:border-gray-700">
                    <div className="font-semibold text-gray-900 dark:text-white">{i+1}. {it.speciesName} <span className="text-xs font-normal text-gray-500 dark:text-gray-400">({it.type})</span></div>
                    <div className="text-sm text-gray-700 dark:text-gray-300">Plot: {it.plotName} • Status: {it.status} • Tahun: {it.year}</div>
                    <div className="text-sm text-gray-700 dark:text-gray-300">Koordinat: {it.lat ?? '-'}, {it.lng ?? '-'}</div>
                    {it.type === BiodiversityType.Flora && (
                      <div className="text-sm text-gray-700 dark:text-gray-300">Tinggi Pohon: {it.treeHeight ?? '-'}</div>
                    )}
                    {it.photoFile && (
                      <div className="text-sm text-gray-700 dark:text-gray-300">Foto: {it.photoFile.name}</div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex justify-end space-x-2">
              <button onClick={() => setIsConfirmOpen(false)} className="px-4 py-2 text-sm font-semibold rounded-md bg-gray-600 text-white hover:bg-gray-700">Batal</button>
              <button onClick={handleConfirmSaveAll} className="px-4 py-2 text-sm font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700">Simpan {pendingItems.length} Data</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;
