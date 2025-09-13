import { supabase } from './supabaseClient';
import { BiodiversityFeature, BoundaryLayerFeature, BiodiversityType, ConservationStatus, Photo, FloraCondition } from './types';
import type { Geometry } from 'geojson';
import type { Json, Database } from './Types/database';

// Kata sandi default, hanya digunakan jika database belum diinisialisasi.
const DEFAULT_PASSWORD = 'Yogs123';
const ADMIN_PASSWORD_KEY = 'admin_password';


// ===================================
//  ADMIN PASSWORD MANAGEMENT API (Persistent in Supabase)
// ===================================

/**
 * Mengambil kata sandi admin dari tabel 'app_settings' terpusat di Supabase.
 * Jika kata sandi tidak diatur, ia akan menginisialisasinya dengan nilai default.
 * Dibuat tangguh untuk menangani kesalahan RLS/tabel yang hilang dengan kembali ke default.
 */
export const getAdminPassword = async (): Promise<string> => {
    try {
        const { data, error } = await supabase
            .from('app_settings')
            .select('value')
            .eq('key', ADMIN_PASSWORD_KEY)
            .single();

        if (error && error.code !== 'PGRST116') {
            console.warn(
                `Tidak dapat mengambil kata sandi admin dari database. Ini mungkin karena tabel atau kebijakan RLS yang hilang. Kembali ke kata sandi default. Error: ${error.message}`,
                error
            );
            return DEFAULT_PASSWORD; 
        }

        if (data && data.value) {
            return data.value;
        }

        console.log('Kata sandi admin tidak ditemukan di DB, mencoba mengatur default.');
        const { error: upsertError } = await supabase
            .from('app_settings')
            .upsert({ key: ADMIN_PASSWORD_KEY, value: DEFAULT_PASSWORD }, { onConflict: 'key' });

        if (upsertError) {
            console.error(`Fatal: Tidak dapat mengatur kata sandi admin default di database. Ini mungkin karena tabel atau kebijakan RLS yang hilang. Error: ${upsertError.message}`, upsertError);
            return DEFAULT_PASSWORD;
        }
        
        console.log('Kata sandi admin default berhasil diatur di database.');
        return DEFAULT_PASSWORD;

    } catch (e: any) {
        console.error(`Terjadi kesalahan kritis di getAdminPassword. Kembali ke default. Error: ${e.message}`, e);
        return DEFAULT_PASSWORD;
    }
};

/**
 * Memperbarui kata sandi admin di tabel 'app_settings' terpusat di Supabase.
 * Perubahan ini akan berlaku untuk semua pengguna.
 */
export const setAdminPassword = async (newPass: string): Promise<void> => {
    const { error } = await supabase
        .from('app_settings')
        .upsert({ key: ADMIN_PASSWORD_KEY, value: newPass }, { onConflict: 'key' });

    if (error) {
        const errorMessage = `Gagal memperbarui kata sandi admin. Pesan: ${error.message}.`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
};

// ===================================
//  APP SETTINGS (Cesium) HELPERS
// ===================================

/** Generic getter for a single app setting key */
export const getAppSetting = async (key: string): Promise<string | null> => {
    const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', key)
        .maybeSingle();
    if (error) {
        console.warn(`Gagal mengambil app_setting '${key}': ${error.message}`);
        return null;
    }
    return data?.value ?? null;
};

/** Upsert a single app setting key */
export const setAppSetting = async (key: string, value: string): Promise<void> => {
    const { error } = await supabase
        .from('app_settings')
        .upsert({ key, value }, { onConflict: 'key' });
    if (error) {
        throw new Error(`Gagal menyimpan app_setting '${key}': ${error.message}`);
    }
};

// Canonical keys for Cesium configuration in app_settings
export const CESIUM_KEYS = {
    ionAccessToken: 'cesium_ion_access_token',
    ionAssetIdTiles: 'cesium_ion_asset_id_tiles',
    ionAssetIdImagery: 'cesium_ion_asset_id_imagery',
} as const;

export type CesiumSettings = {
    ionAccessToken: string | null;
    ionAssetIdTiles: string | null;
    ionAssetIdImagery: string | null;
};

/**
 * Ambil pengaturan Cesium dari Supabase app_settings.
 * Mengembalikan null untuk nilai yang tidak ditemukan.
 */
export const getCesiumSettings = async (): Promise<CesiumSettings> => {
    const [ionAccessToken, ionAssetIdTiles, ionAssetIdImagery] = await Promise.all([
        getAppSetting(CESIUM_KEYS.ionAccessToken),
        getAppSetting(CESIUM_KEYS.ionAssetIdTiles),
        getAppSetting(CESIUM_KEYS.ionAssetIdImagery),
    ]);
    return { ionAccessToken, ionAssetIdTiles, ionAssetIdImagery };
};

/** Simpan beberapa/semua pengaturan Cesium ke Supabase */
export const setCesiumSettings = async (input: Partial<CesiumSettings>): Promise<void> => {
    const ops: Promise<void>[] = [];
    if (typeof input.ionAccessToken === 'string') {
        ops.push(setAppSetting(CESIUM_KEYS.ionAccessToken, input.ionAccessToken));
    }
    if (typeof input.ionAssetIdTiles === 'string') {
        ops.push(setAppSetting(CESIUM_KEYS.ionAssetIdTiles, input.ionAssetIdTiles));
    }
    if (typeof input.ionAssetIdImagery === 'string') {
        ops.push(setAppSetting(CESIUM_KEYS.ionAssetIdImagery, input.ionAssetIdImagery));
    }
    await Promise.all(ops);
};
// ===================================
//  BIODIVERSITY DATA API
// ===================================
type BiodiversityRowFromRPC = Database['public']['Tables']['biodiversity']['Row'];
type PhotoRowFromRPC = Database['public']['Tables']['photos']['Row'];

type BiodiversityRowWithPhotos = BiodiversityRowFromRPC & {
    photos: PhotoRowFromRPC[];
};


export const getAllBiodiversityData = async (): Promise<BiodiversityFeature[]> => {
    const { data, error } = await supabase
      .from('biodiversity')
      .select('*, photos(*)')
      .order('id', { ascending: true });

    if (error) {
        const errorMessage = `Gagal mengambil data keanekaragaman hayati. Pesan dari Supabase: ${error.message}. (Detail: ${error.details || 'tidak ada'}, Petunjuk: ${error.hint || 'tidak ada'})`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }

    if (!data) {
        return [];
    }

    const validData = data.filter(
        (record): record is BiodiversityRowWithPhotos & { longitude: number; latitude: number } => 
        record.longitude != null && record.latitude != null
    );

    return validData.map((record): BiodiversityFeature => ({
        id: record.id,
        type: 'Feature',
        geometry: {
            type: 'Point',
            coordinates: [record.longitude, record.latitude]
        },
        properties: {
            plot_name: record.plot_name,
            year: record.year,
            type: record.type as BiodiversityType,
            species_name: record.species_name,
            tinggi_pohon: record.h_index, // Repurposed h_index for tree height
            h_index: record.h_index,
            status: record.status as ConservationStatus,
            condition: record.condition as FloraCondition | null,
            latitude: record.latitude,
            longitude: record.longitude,
            photos: record.photos.map(p => ({
                id: p.id,
                biodiversity_record_id: p.biodiversity_record_id,
                image_url: p.image_url,
                capture_date: p.capture_date
            }))
        }
    }));
};

export const addBiodiversityFeatures = async (features: BiodiversityFeature[], clearFirst: boolean): Promise<void> => {
    if (clearFirst) {
        await clearAllBiodiversityData();
    }
    
    const recordsToInsert: Database['public']['Tables']['biodiversity']['Insert'][] = features.map(f => ({
        plot_name: f.properties.plot_name,
        year: f.properties.year,
        type: f.properties.type,
        species_name: f.properties.species_name,
        h_index: f.properties.tinggi_pohon ?? 0, // Repurposed h_index for tree height
        status: f.properties.status,
        latitude: f.properties.latitude ?? null,
        longitude: f.properties.longitude ?? null,
        condition: f.properties.condition ?? null,
    }));

    const { error } = await supabase.from('biodiversity').insert(recordsToInsert);

    if (error) {
        const errorMessage = `Gagal menyisipkan data keanekaragaman hayati. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
}

// Insert a single biodiversity record and return its new ID
export const createBiodiversityRecord = async (input: {
    plot_name: string;
    year: number;
    type: BiodiversityType;
    species_name: string;
    status: ConservationStatus;
    latitude?: number | null;
    longitude?: number | null;
    tinggi_pohon?: number | null;
    condition?: FloraCondition | null;
}): Promise<number> => {
    const row: Database['public']['Tables']['biodiversity']['Insert'] = {
        plot_name: input.plot_name,
        year: input.year,
        type: input.type,
        species_name: input.species_name,
        h_index: input.tinggi_pohon ?? 0,
        status: input.status,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        condition: input.condition ?? null,
    };

    const { data, error } = await supabase
        .from('biodiversity')
        .insert(row)
        .select('id')
        .single();

    if (error) {
        const errorMessage = `Gagal membuat record keanekaragaman hayati. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }

    if (!data || typeof data.id !== 'number') {
        throw new Error('Gagal mendapatkan ID record yang dibuat.');
    }

    return data.id;
}

export const clearAllBiodiversityData = async (): Promise<void> => {
    const { error } = await supabase.from('biodiversity').delete().neq('id', -1);
    if (error) {
        const errorMessage = `Gagal menghapus semua data keanekaragaman hayati. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
}

export const updateBiodiversityFeature = async (featureToUpdate: BiodiversityFeature): Promise<void> => {
    if (!featureToUpdate.id) throw new Error("Tidak dapat memperbarui fitur tanpa ID.");

    const { properties } = featureToUpdate;
    
    const dataToUpdate: Database['public']['Tables']['biodiversity']['Update'] = {
        plot_name: properties.plot_name,
        year: properties.year,
        type: properties.type,
        species_name: properties.species_name,
        h_index: properties.tinggi_pohon ?? 0, // Repurposed h_index for tree height
        status: properties.status,
        latitude: properties.latitude ?? null,
        longitude: properties.longitude ?? null,
        condition: properties.condition ?? null,
    };

    const { error } = await supabase
        .from('biodiversity')
        .update(dataToUpdate)
        .eq('id', featureToUpdate.id);

    if (error) {
        const errorMessage = `Gagal memperbarui fitur keanekaragaman hayati. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
}

export const deleteBiodiversityFeature = async (id: number): Promise<void> => {
    const { error } = await supabase.from('biodiversity').delete().eq('id', id);
    if (error) {
        const errorMessage = `Gagal menghapus fitur keanekaragaman hayati. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
}


// ===================================
//  PHOTO DATA API
// ===================================
export const addPhotoToRecord = async (recordId: number, imageFile: File, capture_date: string): Promise<void> => {
    const fileExtension = imageFile.name.split('.').pop();
    const filePath = `${recordId}/${new Date().getTime()}.${fileExtension}`;

    const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(filePath, imageFile);

    if (uploadError) {
        const errorMessage = `Gagal mengunggah foto. Pesan: ${uploadError.message}`;
        console.error(errorMessage, uploadError);
        throw new Error(errorMessage);
    }

    const { data } = supabase.storage
        .from('photos')
        .getPublicUrl(filePath);

    if (!data || !data.publicUrl) {
        // Attempt to clean up the uploaded file if URL retrieval fails
        await supabase.storage.from('photos').remove([filePath]);
        const errorMessage = "Gagal mendapatkan URL publik untuk foto yang diunggah.";
        console.error(errorMessage);
        throw new Error(errorMessage);
    }

    const { error: insertError } = await supabase.from('photos').insert({
        biodiversity_record_id: recordId,
        image_url: data.publicUrl,
        capture_date
    });
    if (insertError) {
        // Attempt to clean up the uploaded file if DB insert fails
        await supabase.storage.from('photos').remove([filePath]);
        const errorMessage = `Gagal menyimpan URL foto. Pesan: ${insertError.message}`;
        console.error(errorMessage, insertError);
        throw new Error(errorMessage);
    }
}

export const deletePhotoFromRecord = async (photoId: number, imageUrl: string): Promise<void> => {
    try {
        const url = new URL(imageUrl);
        const pathSegments = url.pathname.split('/');
        const bucketIndex = pathSegments.findIndex(segment => segment === 'photos');
        if (bucketIndex !== -1 && bucketIndex < pathSegments.length -1) {
            const filePath = pathSegments.slice(bucketIndex + 1).join('/');
            
            const { error: storageError } = await supabase.storage.from('photos').remove([filePath]);
            if (storageError && storageError.message !== 'The resource was not found') {
                console.warn(`Gagal menghapus file dari storage, mungkin sudah dihapus. Pesan: ${storageError.message}`);
            }
        } else {
             console.warn(`Tidak dapat mengekstrak path file dari URL: ${imageUrl}`);
        }
    } catch (e) {
        console.error(`URL tidak valid untuk menghapus file: ${imageUrl}`, e);
    }

    const { error: dbError } = await supabase.from('photos').delete().eq('id', photoId);
    if (dbError) {
        const errorMessage = `Gagal menghapus data foto. Pesan: ${dbError.message}`;
        console.error(errorMessage, dbError);
        throw new Error(errorMessage);
    }
}


// ===================================
//  BOUNDARY LAYER API
// ===================================
export const getAllBoundaryData = async (): Promise<BoundaryLayerFeature[]> => {
    const { data, error } = await supabase
      .from('boundaries')
      .select('*')
      .order('id', { ascending: true });

    if (error) {
        const errorMessage = `Gagal mengambil data layer batas. Pesan dari Supabase: ${error.message}. (Detail: ${error.details || 'tidak ada'}, Petunjuk: ${error.hint || 'tidak ada'})`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
    
    if (!data) {
        return [];
    }
    
    const validData = data.filter((record) => !!record.geometry);

    return validData.map((record) => ({
        id: record.id,
        type: 'Feature',
        geometry: record.geometry as unknown as Geometry,
        properties: {
            name: record.name,
            feature_name: record.feature_name ?? undefined,
            color: record.color ?? undefined,
        }
    }));
};

export const addBoundaryFeatures = async (features: BoundaryLayerFeature[]): Promise<void> => {
     const recordsToInsert: Database['public']['Tables']['boundaries']['Insert'][] = features.map(f => ({
        name: f.properties.name,
        feature_name: f.properties.feature_name ?? null,
        color: f.properties.color ?? null,
        geometry: f.geometry as unknown as Json,
    }));

    const { error } = await supabase.from('boundaries').insert(recordsToInsert);

    if (error) {
        const errorMessage = `Gagal menyisipkan data layer batas. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
}

export const updateBoundaryFeature = async (featureToUpdate: BoundaryLayerFeature): Promise<void> => {
    if (!featureToUpdate.id) throw new Error("Tidak dapat memperbarui fitur batas tanpa ID.");
    
    const dataToUpdate: Database['public']['Tables']['boundaries']['Update'] = {
        feature_name: featureToUpdate.properties.feature_name ?? null,
        color: featureToUpdate.properties.color ?? null,
    };

    const { error } = await supabase
        .from('boundaries')
        .update(dataToUpdate)
        .eq('id', featureToUpdate.id);
        
    if (error) {
        const errorMessage = `Gagal memperbarui fitur batas. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
};

export const clearAllBoundaryData = async (): Promise<void> => {
    const { error } = await supabase.from('boundaries').delete().neq('id', -1);
    if (error) {
        const errorMessage = `Gagal menghapus semua data layer batas. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
};

export const deleteBoundaryLayerByName = async (name: string): Promise<void> => {
    const { error } = await supabase.from('boundaries').delete().eq('name', name);
    if (error) {
        const errorMessage = `Gagal menghapus layer batas berdasarkan nama. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
};

export const updateBoundaryLayerColor = async (name: string, color: string): Promise<void> => {
    const { error } = await supabase
        .from('boundaries')
        .update({ color: color })
        .eq('name', name);
        
    if (error) {
        const errorMessage = `Gagal memperbarui warna layer batas. Pesan: ${error.message}`;
        console.error(errorMessage, error);
        throw new Error(errorMessage);
    }
};


// ===================================
//  ANALYSIS REQUEST API
// ===================================
export type AnalysisRequest = Database['public']['Tables']['requests']['Row'] & {
    request_files: Database['public']['Tables']['request_files']['Row'][];
};

export const getClientId = (): string => {
    let clientId = localStorage.getItem('app_clientId');
    if (!clientId) {
        clientId = crypto.randomUUID();
        localStorage.setItem('app_clientId', clientId);
    }
    return clientId;
};

export const createRequest = async (projectName: string, description: string | null): Promise<Database['public']['Tables']['requests']['Row']> => {
    const clientId = getClientId();
    const { data, error } = await supabase
        .from('requests')
        .insert({
            project_name: projectName,
            description: description,
            client_id: clientId,
            status: 'Pending'
        })
        .select()
        .single();

    if (error) {
        console.error("Gagal membuat permintaan:", error);
        let errorMessage = `Gagal membuat permintaan. Pesan: ${error.message}`;
        if (error.code === '42501' || error.message.includes("violates row-level security policy")) {
            errorMessage = `Izin ditolak. Harap periksa apakah kebijakan keamanan (RLS) untuk tabel 'requests' sudah dikonfigurasi untuk mengizinkan operasi INSERT oleh pengguna anonim.`;
        }
        throw new Error(errorMessage);
    }
    if (!data) throw new Error('Gagal mendapatkan kembali permintaan yang dibuat dari DB.');
    return data;
};

export const uploadRequestFiles = async (requestId: number, files: File[], type: 'submitted' | 'result'): Promise<void> => {
    const uploadPromises = files.map(async file => {
        const filePath = `${requestId}/${type}/${file.name}`;
        
        // 1. Upload file to Storage
        const { error: uploadError } = await supabase.storage
            .from('analysis_requests')
            .upload(filePath, file, { upsert: true }); // Use upsert to avoid issues on re-upload attempts

        if (uploadError) {
             console.error(`Gagal mengunggah file ${file.name}:`, uploadError);
             let errorMessage = `Gagal mengunggah file ${file.name}. Pesan: ${uploadError.message}`;
             if (uploadError.message.includes('security policy') || uploadError.message.includes('permission denied')) {
                 errorMessage = `Gagal mengunggah file ${file.name}: Izin ditolak. Harap periksa kebijakan penyimpanan (Storage Policies) untuk bucket 'analysis_requests' untuk mengizinkan operasi UPLOAD.`;
             }
            throw new Error(errorMessage);
        }

        const { data: urlData } = supabase.storage.from('analysis_requests').getPublicUrl(filePath);
        if (!urlData || !urlData.publicUrl) throw new Error(`Gagal mendapatkan URL publik untuk ${file.name}`);

        // 2. Insert file record into the database table
        const { error: insertError } = await supabase.from('request_files').insert({
            request_id: requestId,
            file_name: file.name,
            storage_url: urlData.publicUrl,
            file_type: type
        });

        if (insertError) {
            // If DB insert fails, try to clean up the uploaded file from storage
            await supabase.storage.from('analysis_requests').remove([filePath]);
            console.error(`Gagal memasukkan catatan file untuk ${file.name}:`, insertError);
            let errorMessage = `Gagal menyimpan catatan file untuk ${file.name}. Pesan: ${insertError.message}`;
            if (insertError.code === '42501' || insertError.message.includes("violates row-level security policy")) {
                errorMessage = `Gagal menyimpan catatan file untuk ${file.name}: Izin ditolak. Harap periksa kebijakan keamanan (RLS) untuk tabel 'request_files' untuk mengizinkan operasi INSERT.`;
            }
            throw new Error(errorMessage);
        }
    });

    await Promise.all(uploadPromises);
};

export const getRequestsByClientId = async (clientId: string): Promise<AnalysisRequest[]> => {
    const { data, error } = await supabase
        .from('requests')
        .select('*, request_files(*)')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false });

    if (error) throw new Error(`Gagal mengambil permintaan: ${error.message}`);
    return data || [];
};

export const getAllRequests = async (): Promise<AnalysisRequest[]> => {
    const { data, error } = await supabase
        .from('requests')
        .select('*, request_files(*)')
        .order('created_at', { ascending: false });
    
    if (error) throw new Error(`Gagal mengambil semua permintaan: ${error.message}`);
    return data || [];
};

export const updateRequest = async (requestId: number, updates: Database['public']['Tables']['requests']['Update']): Promise<void> => {
    const { error } = await supabase
        .from('requests')
        .update(updates)
        .eq('id', requestId);
    if (error) throw new Error(`Gagal memperbarui permintaan: ${error.message}`);
};

export const deleteRequestFile = async (fileId: number, fileUrl: string): Promise<void> => {
    try {
        const url = new URL(fileUrl);
        const pathSegments = url.pathname.split('/');
        const bucketIndex = pathSegments.findIndex(segment => segment === 'analysis_requests');
        if (bucketIndex !== -1 && bucketIndex < pathSegments.length -1) {
            const filePath = pathSegments.slice(bucketIndex + 1).join('/');
            await supabase.storage.from('analysis_requests').remove([filePath]);
        }
    } catch (e) {
        console.error(`URL tidak valid untuk menghapus file dari storage: ${fileUrl}`, e);
    }

    const { error: dbError } = await supabase.from('request_files').delete().eq('id', fileId);
    if (dbError) throw new Error(`Gagal menghapus catatan file dari DB: ${dbError.message}`);
}

export const deleteRequest = async (requestId: number): Promise<void> => {
    // 1. Get all files associated with the request to delete them from storage
    const { data: files, error: filesError } = await supabase
        .from('request_files')
        .select('storage_url')
        .eq('request_id', requestId);

    if (filesError) {
        throw new Error(`Gagal mengambil file permintaan untuk dihapus: ${filesError.message}`);
    }

    // 2. Delete files from storage
    if (files && files.length > 0) {
        const filePaths = files.map(file => {
            try {
                const url = new URL(file.storage_url);
                const pathSegments = url.pathname.split('/');
                const bucketIndex = pathSegments.findIndex(segment => segment === 'analysis_requests');
                if (bucketIndex !== -1 && bucketIndex < pathSegments.length - 1) {
                    return pathSegments.slice(bucketIndex + 1).join('/');
                }
                return null;
            } catch (e) {
                console.error(`URL tidak valid untuk file storage: ${file.storage_url}`, e);
                return null;
            }
        }).filter((path): path is string => path !== null);

        if (filePaths.length > 0) {
            const { error: storageError } = await supabase.storage
                .from('analysis_requests')
                .remove(filePaths);

            if (storageError) {
                // Log a warning but continue, as the DB records are the source of truth.
                console.warn(`Tidak dapat menghapus semua file dari storage: ${storageError.message}`);
            }
        }
    }

    // 3. Delete records from `request_files`. This is crucial if CASCADE is not set.
    const { error: requestFilesDeleteError } = await supabase
        .from('request_files')
        .delete()
        .eq('request_id', requestId);
    
    if (requestFilesDeleteError) {
         throw new Error(`Gagal menghapus catatan file dari database: ${requestFilesDeleteError.message}`);
    }

    // 4. Delete the main request record from `requests`
    const { error: requestDeleteError } = await supabase
        .from('requests')
        .delete()
        .eq('id', requestId);

    if (requestDeleteError) {
        throw new Error(`Gagal menghapus permintaan: ${requestDeleteError.message}`);
    }
};
