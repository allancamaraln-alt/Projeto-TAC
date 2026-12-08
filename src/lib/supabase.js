import { createClient } from '@supabase/supabase-js'
import { instalarModoDemo, instalarBloqueioEnvio } from './demo'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Não muda nada pra usuários reais: só age com o modo demonstração ativo.
instalarModoDemo(supabase)
instalarBloqueioEnvio()
