// Supabase client initialization
import { createClient } from '@supabase/supabase-js';

// Get environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Please check your .env file.\n' +
    'Required: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY'
  );
}

// Create Supabase client singleton to avoid multiple instances warning
let supabaseInstance: ReturnType<typeof createClient> | null = null;

function getSupabaseClient() {
  if (!supabaseInstance) {
    supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false, // We'll handle sessions manually
        autoRefreshToken: false,
        detectSessionInUrl: false, // Suppress auth warnings
      },
      realtime: {
        // Suppress WebSocket connection errors in console
        params: {
          eventsPerSecond: 10,
        },
      },
      global: {
        headers: {
          'x-client-info': 'bits-whispers',
        },
      },
    });
  }
  return supabaseInstance;
}

export const supabase = getSupabaseClient();

// Database types
export interface Message {
  id: string;
  channel: string;
  username: string;
  content: string;
  created_at: string;
  reported: boolean;
  report_count: number;
  reply_to_message_id?: string | null;
  reply_to_content?: string | null;
  reply_to_username?: string | null;
}

export interface UsernameReservation {
  username: string;
  user_id: string;
  reserved_at: string;
}

