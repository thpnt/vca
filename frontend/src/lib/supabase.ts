import { createClient } from '@supabase/supabase-js'

// Authentication only: all data goes through the API.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY)
