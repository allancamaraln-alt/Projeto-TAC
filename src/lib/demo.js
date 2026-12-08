// ============================================================
// Modo demonstração ("Ver o app por dentro" na landing)
// ============================================================
// O visitante entra numa conta fictícia, somente leitura no banco
// (ver supabase/demo.sql). Aqui o app intercepta tudo que gravaria ou
// enviaria algo — em vez de um erro, aparece o convite pra criar conta.
// Abrir PDF, navegar, filtrar, preencher formulário etc. funciona normal.

import { SUPPORT_PHONE } from './whatsapp'

export const DEMO_USER_ID = '00000000-0000-4000-a000-00000000de30'
// Conta de vitrine: a senha é pública por definição. O banco não deixa
// essa conta gravar nada e um job restaura a senha se alguém trocar.
export const DEMO_EMAIL = 'demo@climaproapp.com.br'
export const DEMO_PASSWORD = 'climapro-demo-2026'

export const DEMO_EVENT = 'climapro:demo-bloqueio'

let demoAtivo = false
export function setDemoAtivo(v) { demoAtivo = !!v }
export function isDemoAtivo() { return demoAtivo }

const DEMO_ERROR = {
  message: 'Modo demonstração: nada é salvo. Crie sua conta para usar de verdade.',
  code: 'DEMO',
  details: null,
  hint: null,
}

// Gravações que o app faz sozinho (sem o usuário clicar) — bloqueia sem
// mostrar o convite, senão ele pularia na cara do visitante do nada.
const SILENCIOSAS = new Set(['afiliados', 'push_subscriptions', 'notificacoes_enviadas'])
const TABELAS_IA = new Set(['ai_conversations', 'ai_messages', 'atendimento_eventos'])

export function avisarBloqueio(tipo = 'salvar') {
  window.dispatchEvent(new CustomEvent(DEMO_EVENT, { detail: { tipo } }))
}

// Builder falso: aceita qualquer encadeamento (.select().eq().single()...)
// e, quando aguardado, devolve { data: null, error } como o supabase-js.
function builderBloqueado() {
  const resultado = { data: null, error: DEMO_ERROR, count: null, status: 403, statusText: 'Demo' }
  const alvo = function () {}
  const proxy = new Proxy(alvo, {
    get(_t, prop) {
      if (prop === 'then') return (ok, falha) => Promise.resolve(resultado).then(ok, falha)
      if (prop === 'catch') return (falha) => Promise.resolve(resultado).catch(falha)
      if (prop === 'finally') return (fn) => Promise.resolve(resultado).finally(fn)
      return () => proxy
    },
    apply() { return proxy },
  })
  return proxy
}

function tipoDaTabela(tabela) {
  if (SILENCIOSAS.has(tabela)) return null
  if (TABELAS_IA.has(tabela)) return 'ia'
  return 'salvar'
}

// Envolve o client do Supabase. Só muda o comportamento com o modo demo
// ativo — pra qualquer usuário real tudo passa direto, sem custo.
export function instalarModoDemo(supabase) {
  const fromOriginal = supabase.from.bind(supabase)
  supabase.from = (tabela) => {
    const builder = fromOriginal(tabela)
    if (!demoAtivo) return builder
    return new Proxy(builder, {
      get(alvo, prop, receiver) {
        if (prop === 'insert' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
          return () => {
            const tipo = tipoDaTabela(tabela)
            if (tipo) avisarBloqueio(tipo)
            return builderBloqueado()
          }
        }
        const v = Reflect.get(alvo, prop, receiver)
        return typeof v === 'function' ? v.bind(alvo) : v
      },
    })
  }

  const rpcOriginal = supabase.rpc.bind(supabase)
  supabase.rpc = (fn, ...args) => {
    if (demoAtivo && fn === 'registrar_push_subscription') return builderBloqueado()
    return rpcOriginal(fn, ...args)
  }

  const storageFrom = supabase.storage.from.bind(supabase.storage)
  supabase.storage.from = (bucket) => {
    const api = storageFrom(bucket)
    if (!demoAtivo) return api
    return new Proxy(api, {
      get(alvo, prop, receiver) {
        if (['upload', 'update', 'remove', 'move', 'copy', 'uploadToSignedUrl'].includes(prop)) {
          return async () => { avisarBloqueio('salvar'); return { data: null, error: DEMO_ERROR } }
        }
        const v = Reflect.get(alvo, prop, receiver)
        return typeof v === 'function' ? v.bind(alvo) : v
      },
    })
  }

  // `functions` é um getter que cria um client novo a cada acesso: por isso
  // embrulhamos o getter, não o objeto.
  let proto = Object.getPrototypeOf(supabase)
  let desc
  while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, 'functions'))) proto = Object.getPrototypeOf(proto)
  if (desc?.get) {
    Object.defineProperty(supabase, 'functions', {
      configurable: true,
      get() {
        const client = desc.get.call(this)
        const invokeOriginal = client.invoke.bind(client)
        client.invoke = async (nome, opts) => {
          if (!demoAtivo) return invokeOriginal(nome, opts)
          avisarBloqueio(nome === 'ai-chat' || nome === 'transcribe-audio' ? 'ia' : 'salvar')
          return { data: null, error: DEMO_ERROR }
        }
        return client
      },
    })
  }
}

// WhatsApp/compartilhar: o botão aparece e o PDF é gerado normalmente, mas
// em vez de enviar pro cliente mostramos como funciona na versão completa.
// O WhatsApp do suporte continua funcionando (é por onde o visitante tira
// dúvida antes de assinar).
export function instalarBloqueioEnvio() {
  const abrir = window.open.bind(window)
  window.open = (url, ...resto) => {
    if (demoAtivo && typeof url === 'string' && /wa\.me|whatsapp\.com/i.test(url) && !url.includes(SUPPORT_PHONE)) {
      avisarBloqueio('whatsapp')
      return null
    }
    return abrir(url, ...resto)
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const compartilhar = navigator.share.bind(navigator)
    try {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (dados) => {
          if (demoAtivo) { avisarBloqueio('whatsapp'); return }
          return compartilhar(dados)
        },
      })
    } catch {
      // navegador não deixou sobrescrever — o window.open acima cobre o desktop
    }
  }
}
