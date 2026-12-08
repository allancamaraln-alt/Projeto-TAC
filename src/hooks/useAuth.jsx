import { createContext, useContext, useEffect, useRef, useState } from 'react'
import * as Sentry from '@sentry/react'
import { supabase } from '../lib/supabase'
import { extractPalette, applyPalette } from '../lib/palette'
import { desativarNotificacoes } from '../lib/push'
import { DEMO_USER_ID, DEMO_EMAIL, DEMO_PASSWORD, setDemoAtivo } from '../lib/demo'

const AuthContext = createContext({})

function normalizePhone(input) {
  const d = input.replace(/\D/g, '')
  if (d.length === 13 && d.startsWith('55')) return `(${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return input.trim()
}

// Usa RPC com security definer para contornar o RLS — o usuário ainda
// não está autenticado neste momento, então a query direta retornaria vazio.
async function findEmailByPhone(phone) {
  const candidates = [...new Set([normalizePhone(phone), phone.replace(/\D/g, ''), phone.trim()])]
  for (const q of candidates) {
    const { data } = await supabase.rpc('get_email_by_phone', { phone_input: q })
    if (data) return data
  }
  return null
}

const TRIAL_DAYS = 7

function computeSubscription(profile) {
  if (!profile) return { status: 'loading', trialDaysLeft: 0, isActive: false }

  const now = new Date()

  if (profile.subscribed_until && new Date(profile.subscribed_until) > now) {
    return { status: 'active', trialDaysLeft: 0, isActive: true }
  }

  if (profile.trial_starts_at) {
    const trialEnd = profile.trial_expires_at
      ? new Date(profile.trial_expires_at)
      : (() => { const d = new Date(profile.trial_starts_at); d.setDate(d.getDate() + TRIAL_DAYS); return d })()
    const msLeft = trialEnd - now
    if (msLeft > 0) {
      return {
        status: 'trial',
        trialDaysLeft: Math.ceil(msLeft / 86_400_000),
        isActive: true,
      }
    }
  }

  return { status: 'expired', trialDaysLeft: 0, isActive: false }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  // true só quando o perfil não pôde ser carregado (ex.: sem internet). Enquanto
  // o perfil não chega, o App mostra o carregamento — nunca a tela de planos.
  const [perfilFalhou, setPerfilFalhou] = useState(false)
  const ultimaBusca = useRef(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setDemoAtivo(session?.user?.id === DEMO_USER_ID)
      setUser(session?.user ?? null)
      if (session?.user) {
        // Identifica os erros no Sentry pelo usuário logado — sem isso não dá
        // pra saber de quem é um relato de bug (todo evento chegava anônimo).
        Sentry.setUser({ id: session.user.id, email: session.user.email })
        fetchProfile(session.user.id, session.user.email)
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setDemoAtivo(session?.user?.id === DEMO_USER_ID)
      setUser(session?.user ?? null)
      if (session?.user) {
        // Trocou de conta: descarta o perfil anterior pra não misturar planos.
        setProfile(p => (p && p.id !== session.user.id ? null : p))
        Sentry.setUser({ id: session.user.id, email: session.user.email })
        fetchProfile(session.user.id, session.user.email)
      } else {
        Sentry.setUser(null)
        setProfile(null); setLoading(false); applyPalette(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(userId, userEmail) {
    const busca = ++ultimaBusca.current
    setPerfilFalhou(false)
    // Logo na abertura o token pode estar sendo renovado e a primeira leitura
    // volta vazia — antes isso fazia a tela de planos piscar. Tenta de novo.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      try {
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('offline')), 5000))
        const query = supabase.from('profiles').select('*').eq('id', userId).single()
        const { data } = await Promise.race([query, timeout])
        if (data) {
          setProfile(data)
          if (data.cover_url) extractPalette(data.cover_url).then(applyPalette)
          if (userEmail && !data.email) {
            supabase.from('profiles').update({ email: userEmail }).eq('id', userId).then(() => {})
          }
          setLoading(false)
          return
        }
      } catch {
        // sem internet / demorou demais — tenta de novo
      }
      if (busca !== ultimaBusca.current) return // uma busca mais nova assumiu
      await new Promise(r => setTimeout(r, 600 * (tentativa + 1)))
    }
    if (busca === ultimaBusca.current) {
      setPerfilFalhou(true)
      setLoading(false)
    }
  }

  async function signIn(identifier, password) {
    const trimmed = identifier.trim()
    let email = trimmed

    if (!trimmed.includes('@')) {
      const found = await findEmailByPhone(trimmed)
      if (!found) return { error: { message: 'phone_not_found' } }
      email = found
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error }
  }

  async function signUp(email, password, nome, telefone) {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nome,
          telefone: telefone ? normalizePhone(telefone) : '',
        },
        emailRedirectTo: window.location.origin,
      }
    })
    return { error }
  }

  // Entra na conta de demonstração (somente leitura) — "Ver o app por dentro".
  async function signInDemo() {
    const { error } = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
    return { error }
  }

  async function signOut() {
    // Desinscreve este aparelho antes de sair, senão os avisos da conta
    // continuariam chegando aqui pra quem logar depois.
    await desativarNotificacoes().catch(() => {})
    await supabase.auth.signOut()
    applyPalette(null)
  }

  async function resetPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    })
    return { error }
  }

  async function updateProfile(updates) {
    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
    if (!error) {
      setProfile(prev => ({ ...prev, ...updates }))
      if (updates.cover_url) {
        extractPalette(updates.cover_url).then(applyPalette)
      }
    }
    return { error }
  }

  async function refreshProfile() {
    if (user) await fetchProfile(user.id, user.email)
  }

  const subscription = computeSubscription(profile)
  const plan = profile?.plan ?? null

  // isLocked: assinante ativo sob o novo regime de planos (tem plan_locked_at)
  // Usuários sem plan_locked_at são grandfathered e recebem acesso completo.
  const isLocked = subscription.status === 'active' && !!profile?.plan_locked_at
  const isBasico = profile?.plan === 'monthly'

  const hasFaturamento        = !(isLocked && isBasico)
  const hasSound              = !(isLocked && isBasico)
  // historico_liberado: override manual pra liberar o histórico completo de OS de um
  // cliente Básico específico (ex: reclamação), sem destravar o resto do plano dele.
  const hasHistoricoCompleto  = !(isLocked && isBasico) || !!profile?.historico_liberado
  const hasRelatorioAvancado  = !isLocked || profile?.plan === 'annual'

  // IA é recurso incluso nos planos Profissional e Anual (não é mais add-on à parte).
  const hasAiAssistant = !isLocked || profile?.plan === 'professional' || profile?.plan === 'annual'

  // A conta demo fica num plano "travado" no banco só pra bloquear a IA no
  // servidor (custo); na tela ela mostra tudo, como o plano mais completo.
  const isDemo = user?.id === DEMO_USER_ID

  return (
    <AuthContext.Provider value={{
      user, profile, loading,
      signIn, signUp, signOut, signInDemo, updateProfile, resetPassword, refreshProfile,
      subscriptionStatus: subscription.status,
      trialDaysLeft: subscription.trialDaysLeft,
      isActive: subscription.isActive,
      plan,
      hasFaturamento:       hasFaturamento || isDemo,
      hasSound:             hasSound || isDemo,
      hasAiAssistant:       hasAiAssistant || isDemo,
      hasHistoricoCompleto: hasHistoricoCompleto || isDemo,
      hasRelatorioAvancado: hasRelatorioAvancado || isDemo,
      isAdmin: !!profile?.is_admin,
      isDemo,
      perfilFalhou,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
