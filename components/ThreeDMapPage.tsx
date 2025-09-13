import React, { useEffect, useRef, useState } from 'react';
import { getCesiumSettings, setCesiumSettings } from '../db';

type TilesMode = 'ion' | 'url';

declare global {
  interface Window {
    Cesium?: any;
    CESIUM_BASE_URL?: string;
  }
}

const CESIUM_JS = 'https://unpkg.com/cesium/Build/Cesium/Cesium.js';
const CESIUM_CSS = 'https://unpkg.com/cesium/Build/Cesium/Widgets/widgets.css';
const CESIUM_BASE = 'https://unpkg.com/cesium/Build/Cesium/';

async function ensureCesiumLoaded(): Promise<any> {
  if (window.Cesium) return window.Cesium;

  // Inject CSS once
  if (!document.querySelector(`link[href="${CESIUM_CSS}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CESIUM_CSS;
    document.head.appendChild(link);
  }

  // Set base URL for workers/assets
  window.CESIUM_BASE_URL = CESIUM_BASE;

  // Inject JS
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CESIUM_JS;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat CesiumJS dari CDN.'));
    document.body.appendChild(script);
  });

  if (!window.Cesium) throw new Error('Cesium tidak tersedia di window.');
  return window.Cesium;
}

const LS_KEYS = {
  imageryUrl: 'map3d_imageryUrl',
  imageryMode: 'map3d_imageryMode',
  imageryIonAssetId: 'map3d_imageryIonAssetId',
  showImagery: 'map3d_showImagery',
  tilesMode: 'map3d_tilesMode',
  ionToken: 'map3d_ionToken',
  ionAssetId: 'map3d_ionAssetId',
  tilesetUrl: 'map3d_tilesetUrl',
  showLidar: 'map3d_showLidar',
  useTerrain: 'map3d_useTerrain',
  terrainMode: 'map3d_terrainMode',
  terrainExaggeration: 'map3d_terrainExaggeration',
  pointSize: 'map3d_pointSize'
};

const FieldLabel: React.FC<{ label: string }> = ({ label }) => (
  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">{label}</label>
);

const ThreeDMapPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<any>(null);
  const tilesetRef = useRef<any>(null);
  const imageryLayerRef = useRef<any>(null);
  const imageryFallbackRef = useRef<any>(null);

  const [imageryUrl, setImageryUrl] = useState<string>(() => localStorage.getItem(LS_KEYS.imageryUrl) || '');
  const [imageryMode, setImageryMode] = useState<'xyz' | 'ion'>(() => 'ion');
  const [imageryIonAssetId, setImageryIonAssetId] = useState<string>(() => localStorage.getItem(LS_KEYS.imageryIonAssetId) || '');
  const [tilesMode, setTilesMode] = useState<TilesMode>(() => 'ion');
  const [ionToken, setIonToken] = useState<string>(() => localStorage.getItem(LS_KEYS.ionToken) || '');
  const [ionAssetId, setIonAssetId] = useState<string>(() => localStorage.getItem(LS_KEYS.ionAssetId) || '');
  const [tilesetUrl, setTilesetUrl] = useState<string>(() => localStorage.getItem(LS_KEYS.tilesetUrl) || '');
  const [useTerrain, setUseTerrain] = useState<boolean>(() => (localStorage.getItem(LS_KEYS.useTerrain) || 'true') === 'true');
  const [terrainMode, setTerrainMode] = useState<'none'|'ion'>(() => (localStorage.getItem(LS_KEYS.terrainMode) as any) || ((localStorage.getItem(LS_KEYS.useTerrain)||'true')==='true' ? 'ion' : 'none'));
  const [terrainExaggeration, setTerrainExaggeration] = useState<number>(() => parseFloat(localStorage.getItem(LS_KEYS.terrainExaggeration) || '1'));
  const [pointSize, setPointSize] = useState<number>(() => parseFloat(localStorage.getItem(LS_KEYS.pointSize) || '2'));
  const [showImagery, setShowImagery] = useState<boolean>(() => (localStorage.getItem(LS_KEYS.showImagery) || 'true') === 'true');
  const [showLidar, setShowLidar] = useState<boolean>(() => (localStorage.getItem(LS_KEYS.showLidar) || 'true') === 'true');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState<boolean>(false);

  // Fetch Cesium settings from Supabase on first mount, then proceed
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await getCesiumSettings();
        if (cancelled) return;

        const newToken = settings.ionAccessToken || ionToken;
        const newTilesId = settings.ionAssetIdTiles || ionAssetId;
        const newImageryId = settings.ionAssetIdImagery || imageryIonAssetId;

        if (newToken && newToken !== ionToken) {
          setIonToken(newToken);
          localStorage.setItem(LS_KEYS.ionToken, newToken);
        }
        if (newTilesId && newTilesId !== ionAssetId) {
          setIonAssetId(newTilesId);
          localStorage.setItem(LS_KEYS.ionAssetId, newTilesId);
        }
        if (newImageryId && newImageryId !== imageryIonAssetId) {
          setImageryIonAssetId(newImageryId);
          localStorage.setItem(LS_KEYS.imageryIonAssetId, newImageryId);
        }
      } catch (e) {
        console.warn('Gagal memuat pengaturan Cesium dari Supabase; memakai localStorage.', e);
      } finally {
        if (!cancelled) setInitialized(true);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!initialized) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const Cesium = await ensureCesiumLoaded();
        if (cancelled) return;

        // Init viewer
        if (!containerRef.current) return;
        const opts: any = {
          baseLayerPicker: false,
          animation: false,
          timeline: false,
          geocoder: false,
          navigationHelpButton: true,
          sceneModePicker: true,
          fullscreenButton: true,
          // Biar benar-benar layar penuh, bukan sebatas div container grid
          fullscreenElement: document.body,
        };
        if (terrainMode === 'ion') {
          opts.terrain = Cesium.Terrain.fromWorldTerrain();
        }

        // Set Ion token lebih awal bila ada
        if (ionToken) {
          Cesium.Ion.defaultAccessToken = ionToken;
        }

        const viewer = new Cesium.Viewer(containerRef.current, opts);
        viewerRef.current = viewer;

        // Pastikan canvas menyesuaikan saat masuk/keluar fullscreen
        const onFsChange = () => {
          try {
            viewer.resize?.();
            viewer.scene?.requestRender?.();
          } catch {}
        };
        document.addEventListener('fullscreenchange', onFsChange);
        document.addEventListener('webkitfullscreenchange', onFsChange as any);
        document.addEventListener('mozfullscreenchange', onFsChange as any);
        document.addEventListener('MSFullscreenChange', onFsChange as any);
        // simpan referensi untuk cleanup
        try { (viewer as any).__onFsChange = onFsChange; } catch {}

        // Muat orthofoto dan LiDAR sebagai layer terpisah
        await applyImagery(viewer);
        await applyLidar(viewer);
        await applyTerrain(viewer);

        setLoading(false);
      } catch (e: any) {
        console.error(e);
        setError(e?.message || 'Terjadi kesalahan saat memuat 3D Map.');
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      try {
        const viewer = viewerRef.current;
        // Lepaskan event listener fullscreen lebih dulu
        try {
          const fn = (viewer as any)?.__onFsChange;
          if (fn) {
            document.removeEventListener('fullscreenchange', fn);
            document.removeEventListener('webkitfullscreenchange', fn as any);
            document.removeEventListener('mozfullscreenchange', fn as any);
            document.removeEventListener('MSFullscreenChange', fn as any);
          }
        } catch {}
        if (tilesetRef.current) {
          tilesetRef.current.destroy?.();
          tilesetRef.current = null;
        }
        if (viewer) {
          try { delete (viewer as any).__onFsChange; } catch {}
          viewer.destroy?.();
          viewerRef.current = null;
        }
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized]);

  async function loadTiles(viewer: any) {
    const Cesium = window.Cesium!;
    // Clear previous
    if (tilesetRef.current) {
      try {
        viewer.scene.primitives.remove(tilesetRef.current);
        tilesetRef.current.destroy?.();
      } catch {}
      tilesetRef.current = null;
    }

    let tileset: any;
    if (tilesMode === 'ion') {
      if (!ionToken || !ionAssetId) return;
      Cesium.Ion.defaultAccessToken = ionToken;
      tileset = await Cesium.Cesium3DTileset.fromIonAssetId(parseInt(ionAssetId, 10));
    } else {
      if (!tilesetUrl) return;
      tileset = await Cesium.Cesium3DTileset.fromUrl(tilesetUrl);
    }

    // Point cloud aesthetics
    try {
      tileset.pointCloudShading = tileset.pointCloudShading || new Cesium.PointCloudShading();
      tileset.pointCloudShading.attenuation = true;
      tileset.style = new Cesium.Cesium3DTileStyle({
        pointSize: pointSize,
      });
    } catch {}

    viewer.scene.primitives.add(tileset);
    tilesetRef.current = tileset;
    // Pada Cesium versi baru, instance dari fromIonAssetId/fromUrl sudah siap tanpa readyPromise.
    // Tetap jaga kompatibilitas jika properti ini ada.
    try {
      if (tileset.readyPromise && typeof tileset.readyPromise.then === 'function') {
        await tileset.readyPromise;
      }
    } catch {}
    try {
      await viewer.zoomTo(tileset);
    } catch {}
  }

  async function addFallbackImagery(viewer: any) {
    const Cesium = window.Cesium!;
    try {
      // Upayakan selalu pakai citra satelit dunia (Ion World Imagery)
      let provider: any;
      try {
        if (typeof Cesium.createWorldImageryAsync === 'function') {
          provider = await Cesium.createWorldImageryAsync({ style: Cesium.IonWorldImageryStyle.AERIAL });
        } else if (typeof Cesium.createWorldImagery === 'function') {
          provider = Cesium.createWorldImagery({ style: Cesium.IonWorldImageryStyle.AERIAL });
        }
      } catch {}

      // Fallback lain ke Ion Imagery Provider (asset id umum)
      if (!provider && Cesium.IonImageryProvider?.fromAssetId) {
        try {
          provider = await Cesium.IonImageryProvider.fromAssetId(3);
        } catch {
          try { provider = await Cesium.IonImageryProvider.fromAssetId(2); } catch {}
        }
      }

      // Jika semua gagal, baru pakai OSM agar tidak gelap
      if (!provider) {
        provider = new Cesium.UrlTemplateImageryProvider({ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', credit: 'OSM' });
      }

      const layer = viewer.imageryLayers.addImageryProvider(provider);
      imageryFallbackRef.current = layer;
      layer.show = true; // fallback selalu terlihat sebagai dasar
    } catch {}
  }

  async function applyImagery(viewer: any) {
    const Cesium = window.Cesium!;
    try {
      while (viewer.imageryLayers.length > 0) {
        viewer.imageryLayers.remove(viewer.imageryLayers.get(0), true);
      }
    } catch {}
    imageryLayerRef.current = null;
    imageryFallbackRef.current = null;

    // Tambah fallback OSM dulu agar tidak gelap
    await addFallbackImagery(viewer);

    try {
      if (imageryMode === 'ion' && imageryIonAssetId) {
        if (ionToken) Cesium.Ion.defaultAccessToken = ionToken;
        const provider = await Cesium.IonImageryProvider.fromAssetId(parseInt(imageryIonAssetId, 10));
        const layer = viewer.imageryLayers.addImageryProvider(provider);
        imageryLayerRef.current = layer;
        layer.show = showImagery;
      } else if (imageryUrl) {
        const provider = new Cesium.UrlTemplateImageryProvider({ url: imageryUrl, credit: 'Orthophoto' });
        const layer = viewer.imageryLayers.addImageryProvider(provider);
        imageryLayerRef.current = layer;
        layer.show = showImagery;
      }
    } catch (e) {
      console.error('Gagal memuat orthofoto:', e);
      setError('Gagal memuat orthofoto. Cek Asset ID/token atau URL. Menampilkan OSM sebagai dasar.');
      // fallback sudah terpasang, tidak lakukan apa-apa
    }
  }

  async function applyLidar(viewer: any) {
    await loadTiles(viewer);
    try { if (tilesetRef.current) tilesetRef.current.show = showLidar; } catch {}
  }

  async function applyTerrain(viewer: any) {
    const Cesium = window.Cesium!;
    try {
      if (terrainMode === 'ion') {
        if (ionToken) Cesium.Ion.defaultAccessToken = ionToken;
        viewer.terrainProvider = Cesium.Terrain.fromWorldTerrain();
      } else {
        viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
      }
      // Terapkan eksagerasi jika tersedia
      try {
        if (viewer.scene?.globe && typeof viewer.scene.globe.terrainExaggeration !== 'undefined') {
          viewer.scene.globe.terrainExaggeration = terrainExaggeration;
        }
      } catch {}
    } catch (e) {
      console.error('Gagal memuat terrain:', e);
      setError('Gagal memuat World Terrain. Pastikan token Ion mengizinkan akses.');
    }
  }

  const handleApply = async () => {
    setError(null);
    // Validasi sederhana agar tidak tertukar
    if (tilesMode === 'ion') {
      if (!ionToken || !ionAssetId) {
        setError('Mohon isi Cesium ion Access Token dan Ion Asset ID (3D Tiles).');
        return;
      }
      if (imageryMode === 'ion' && imageryIonAssetId && imageryIonAssetId === ionAssetId) {
        setError('Ion Asset ID LiDAR harus berbeda dari Asset ID Imagery. Gunakan ID aset 3D Tiles untuk LiDAR.');
        return;
      }
    }
    // Persist settings
    localStorage.setItem(LS_KEYS.imageryUrl, imageryUrl);
    localStorage.setItem(LS_KEYS.imageryMode, imageryMode);
    localStorage.setItem(LS_KEYS.imageryIonAssetId, imageryIonAssetId);
    localStorage.setItem(LS_KEYS.showImagery, String(showImagery));
    localStorage.setItem(LS_KEYS.tilesMode, tilesMode);
    localStorage.setItem(LS_KEYS.ionToken, ionToken);
    localStorage.setItem(LS_KEYS.ionAssetId, ionAssetId);
    localStorage.setItem(LS_KEYS.tilesetUrl, tilesetUrl);
    localStorage.setItem(LS_KEYS.showLidar, String(showLidar));
    localStorage.setItem(LS_KEYS.useTerrain, String(terrainMode === 'ion'));
    localStorage.setItem(LS_KEYS.terrainMode, terrainMode);
    localStorage.setItem(LS_KEYS.terrainExaggeration, String(terrainExaggeration));
    localStorage.setItem(LS_KEYS.pointSize, String(pointSize));

    try {
      // Persist to Supabase as well
      try {
        await setCesiumSettings({
          ionAccessToken: ionToken,
          ionAssetIdTiles: ionAssetId,
          ionAssetIdImagery: imageryIonAssetId,
        });
      } catch (e) {
        console.warn('Gagal menyimpan ke Supabase, tetap lanjut gunakan localStorage.', e);
      }

      const Cesium = await ensureCesiumLoaded();
      const viewer = viewerRef.current;
      if (!viewer) return;

      await applyImagery(viewer);
      await applyLidar(viewer);
      await applyTerrain(viewer);
    } catch (e: any) {
      console.error(e);
      setError(e?.message || 'Gagal menerapkan pengaturan.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">3D Map</h2>
        <div className="text-sm text-gray-500 dark:text-gray-400">Sumber Data Via Cesium Ion</div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-1 bg-white dark:bg-gray-800 rounded-lg shadow p-4 space-y-4 border border-gray-200 dark:border-gray-700">
          <div className="p-3 rounded-md border border-gray-200 dark:border-gray-700 bg-white/60 dark:bg-gray-800/60">
            <div className="text-sm font-semibold mb-2">Orthofoto (Base Layer)</div>
            <FieldLabel label="Ion Asset ID (Imagery)" />
            <input value={imageryIonAssetId} onChange={e => setImageryIonAssetId(e.target.value)} placeholder="contoh: 3692450" className="w-full px-3 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-sm" />
            <p className="text-xs text-gray-500 mt-1">Orthofoto menggunakan Cesium ion Imagery. Token ion di bawah akan dipakai.</p>
          </div>

          <div className="p-3 rounded-md border border-gray-200 dark:border-gray-700 bg-white/60 dark:bg-gray-800/60">
            <div className="text-sm font-semibold mb-2">LiDAR (Point Cloud)</div>
            <div>
              <FieldLabel label="Cesium ion Access Token" />
              <input value={ionToken} onChange={e => setIonToken(e.target.value)} placeholder="Ion token" className="w-full px-3 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-sm" />
              <p className="text-xs text-gray-500 mt-1">Scope: assets:read. Allowed URLs: tambahkan http://localhost:5173 saat dev.</p>
            </div>
            <div>
              <FieldLabel label="Ion Asset ID (3D Tiles)" />
              <input value={ionAssetId} onChange={e => setIonAssetId(e.target.value)} placeholder="contoh (3D Tiles): 3692489" className="w-full px-3 py-2 rounded-md bg-gray-100 dark:bg-gray-700 text-sm" />
            </div>
            {imageryIonAssetId && (
              <p className="text-xs text-amber-600 mt-1">Catatan: ID ini berbeda dengan Asset ID Imagery ({imageryIonAssetId}).</p>
            )}
          </div>

          <div className="p-3 rounded-md border border-gray-200 dark:border-gray-700 bg-white/60 dark:bg-gray-800/60">
            <div className="text-sm font-semibold mb-2">Terrain (Elevasi)</div>
            <div className="flex space-x-2 text-sm mb-2">
              <label className="flex items-center space-x-1"><input type="radio" checked={terrainMode==='ion'} onChange={()=>{setTerrainMode('ion'); setUseTerrain(true);}} /> <span>Cesium World Terrain</span></label>
              <label className="flex items-center space-x-1"><input type="radio" checked={terrainMode==='none'} onChange={()=>{setTerrainMode('none'); setUseTerrain(false);}} /> <span>Tidak ada terrain</span></label>
            </div>
            <FieldLabel label="Eksagerasi Terrain" />
            <input type="range" min={1} max={5} step={0.5} value={terrainExaggeration} onChange={e=>setTerrainExaggeration(parseFloat(e.target.value))} className="w-full" />
            <div className="text-xs text-gray-400">{terrainExaggeration.toFixed(1)}x</div>
            <div className="mt-2 flex justify-end">
              <button onClick={async()=>{ setError(null); localStorage.setItem(LS_KEYS.terrainMode, terrainMode); localStorage.setItem(LS_KEYS.terrainExaggeration, String(terrainExaggeration)); const viewer = viewerRef.current; if (viewer) await applyTerrain(viewer); }} className="text-xs bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded-md">Simpan & Muat Terrain</button>
            </div>
          </div>

          <div>
            <FieldLabel label="Ukuran Titik (LiDAR)" />
            <input type="range" min={1} max={6} step={0.5} value={pointSize} onChange={e=>setPointSize(parseFloat(e.target.value))} className="w-full" />
            <div className="text-xs text-gray-400">{pointSize.toFixed(1)} px</div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-sm"><input type="checkbox" checked={showImagery} onChange={e=>{ setShowImagery(e.target.checked); try{ if (imageryLayerRef.current) imageryLayerRef.current.show = e.target.checked; localStorage.setItem(LS_KEYS.showImagery, String(e.target.checked)); } catch{} }} /> <span>Tampilkan Orthofoto</span></label>
              <button onClick={async()=>{ setError(null); localStorage.setItem(LS_KEYS.imageryIonAssetId, imageryIonAssetId); try { await setCesiumSettings({ ionAssetIdImagery: imageryIonAssetId }); } catch(e){ console.warn('Gagal simpan imagery ID ke Supabase', e);} const viewer = viewerRef.current; if (viewer) await applyImagery(viewer); }} className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-md">Simpan & Muat Orthofoto</button>
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-sm"><input type="checkbox" checked={showLidar} onChange={e=>{ setShowLidar(e.target.checked); try{ if (tilesetRef.current) tilesetRef.current.show = e.target.checked; localStorage.setItem(LS_KEYS.showLidar, String(e.target.checked)); } catch{} }} /> <span>Tampilkan LiDAR</span></label>
              <button onClick={async()=>{ setError(null); localStorage.setItem(LS_KEYS.ionToken, ionToken); localStorage.setItem(LS_KEYS.ionAssetId, ionAssetId); localStorage.setItem(LS_KEYS.pointSize, String(pointSize)); try { await setCesiumSettings({ ionAccessToken: ionToken, ionAssetIdTiles: ionAssetId }); } catch(e){ console.warn('Gagal simpan LiDAR setting ke Supabase', e);} const viewer = viewerRef.current; if (viewer) await applyLidar(viewer); }} className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-md">Simpan & Muat LiDAR</button>
            </div>
          </div>

          <button onClick={handleApply} className="w-full bg-emerald-600/80 hover:bg-emerald-700/80 text-white px-4 py-2 rounded-md">Simpan & Muat Semua</button>
          {error && <div className="text-sm text-red-600">{error}</div>}
          <div className="text-xs text-gray-500 mt-2">Catatan: Token ion akan disimpan di browser (localStorage).</div>
        </div>

        <div className="lg:col-span-3">
          <div className="relative h-[70vh] lg:h-[78vh] bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
            <div ref={containerRef} className="absolute inset-0" />
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="px-4 py-2 rounded bg-white/80 dark:bg-gray-800/80 text-sm">Memuat 3D Map...</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThreeDMapPage;
