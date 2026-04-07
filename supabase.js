const SUPABASE_URL  = 'https://abwckmmgoxiwqpdhkyng.supabase.co';
const SUPABASE_ANON = 'sb_publishable_Auc8wvrXZnMb4hvRJ9lCdQ_gFVlr6kF';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON);
