import { createClient } from '@supabase/supabase-js';

const SUPABASE_CLOUD_URL = process.env.EXPO_PUBLIC_SUPABASE_CLOUD_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_CLOUD_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
        'Missing EXPO_PUBLIC_SUPABASE_CLOUD_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
    );
}

export const signalCoverageSupabase = createClient(
    SUPABASE_CLOUD_URL,
    SUPABASE_PUBLISHABLE_KEY
);
