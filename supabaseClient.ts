import { createClient } from '@supabase/supabase-js'
import type { Database } from './Types/database';

const supabaseUrl = 'https://zazanceqavxvqdbfspkc.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InphemFuY2VxYXZ4dnFkYmZzcGtjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQwNDY4OTYsImV4cCI6MjA2OTYyMjg5Nn0.1wHZhsEMimzNA7Mk8ej6qNn7z480_PcYC8zYE9HDhcg';

// Warning: Never expose your 'service_role' key in a client-side app!

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);