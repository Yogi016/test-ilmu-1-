
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      app_settings: {
        Row: {
          created_at: string
          key: string
          value: string
        }
        Insert: {
          created_at?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      biodiversity: {
        Row: {
          condition: "Sehat" | "Sakit" | "Mati" | null
          created_at: string
          h_index: number
          id: number
          latitude: number | null
          longitude: number | null
          plot_name: string
          species_name: string
          status: 'Endemic' | 'Endangered' | 'Protected' | 'Common'
          type: 'Flora' | 'Fauna'
          year: number
        }
        Insert: {
          condition?: "Sehat" | "Sakit" | "Mati" | null
          created_at?: string
          h_index: number
          id?: number
          latitude?: number | null
          longitude?: number | null
          plot_name: string
          species_name: string
          status: 'Endemic' | 'Endangered' | 'Protected' | 'Common'
          type: 'Flora' | 'Fauna'
          year: number
        }
        Update: {
          condition?: "Sehat" | "Sakit" | "Mati" | null
          created_at?: string
          h_index?: number
          id?: number
          latitude?: number | null
          longitude?: number | null
          plot_name?: string
          species_name?: string
          status?: 'Endemic' | 'Endangered' | 'Protected' | 'Common'
          type?: 'Flora' | 'Fauna'
          year?: number
        }
        Relationships: []
      }
      boundaries: {
        Row: {
          color: string | null
          created_at: string
          feature_name: string | null
          geometry: Json | null
          id: number
          name: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          feature_name?: string | null
          geometry?: Json | null
          id?: number
          name: string
        }
        Update: {
          color?: string | null
          created_at?: string
          feature_name?: string | null
          geometry?: Json | null
          id?: number
          name?: string
        }
        Relationships: []
      }
      photos: {
        Row: {
          biodiversity_record_id: number
          capture_date: string
          created_at: string
          id: number
          image_url: string
        }
        Insert: {
          biodiversity_record_id: number
          capture_date: string
          created_at?: string
          id?: number
          image_url: string
        }
        Update: {
          biodiversity_record_id?: number
          capture_date?: string
          created_at?: string
          id?: number
          image_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "photos_biodiversity_record_id_fkey"
            columns: ["biodiversity_record_id"]
            isOneToOne: false
            referencedRelation: "biodiversity"
            referencedColumns: ["id"]
          }
        ]
      }
      requests: {
        Row: {
          admin_response: string | null
          client_id: string
          created_at: string
          description: string | null
          id: number
          project_name: string
          status: "Pending" | "In Progress" | "Completed" | "Rejected"
        }
        Insert: {
          admin_response?: string | null
          client_id: string
          created_at?: string
          description?: string | null
          id?: number
          project_name: string
          status?: "Pending" | "In Progress" | "Completed" | "Rejected"
        }
        Update: {
          admin_response?: string | null
          client_id?: string
          created_at?: string
          description?: string | null
          id?: number
          project_name?: string
          status?: "Pending" | "In Progress" | "Completed" | "Rejected"
        }
        Relationships: []
      }
      request_files: {
        Row: {
          created_at: string
          file_name: string
          file_type: "submitted" | "result"
          id: number
          request_id: number
          storage_url: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_type: "submitted" | "result"
          id?: number
          request_id: number
          storage_url: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_type?: "submitted" | "result"
          id?: number
          request_id?: number
          storage_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_files_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
  }
}
