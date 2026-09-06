/* Configuracion publica de Supabase para Storage. */
const SUPABASE_URL = "https://yvxebklxgwwzjyziwvew.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_OqyXqU9FNI0pS5ywoWegSA_f0OLkPS0";
const SUPABASE_BUCKET = "paquetes";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
