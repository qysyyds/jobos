"use client";
import { createBrowserClient } from "@supabase/ssr";
export function createClient() {
 const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if (!url || !key) throw new Error("Configure Supabase environment variables before using live data.");
 return createBrowserClient(url, key);
}
