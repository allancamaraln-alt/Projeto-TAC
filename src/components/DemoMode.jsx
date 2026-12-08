import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { DEMO_EVENT } from '../lib/demo'

const CADASTRO = '/entrar?modo=cadastro&plano=professional'

const MENSAGENS = {
  salvar: {
    emoji: '💾',
    titulo: 'Gostou? Agora é pra valer.',
    texto: 'Isto é só uma demonstração, então nada fica salvo. Crie sua conta e comece a organizar os seus serviços e clientes de verdade.',
  },
  whatsapp: {
    emoji: '📲',
    titulo: 'Aqui o PDF vai direto pro WhatsApp do cliente',
    texto: 'Na sua conta, esse botão manda o orçamento ou recibo em PDF, com sua marca, direto pro WhatsApp do cliente em 1 toque. Na demonstração o envio fica desligado.',
  },
  ia: {
    emoji: '🤖',
    titulo: 'O assistente de IA fica liberado na sua conta',
    texto: 'Na versão completa você fala com a IA, por texto ou áudio, e ela cria OS, cadastra clientes e responde dúvidas técnicas. Na demonstração ela fica desligada.',
  },
}

async function sairParaCadastro(signOut, navigate) {
  await signOut()
  navigate(CADASTRO, { replace: true })
}

// Faixa fixa no topo: deixa claro que é demonstração e dá a saída pro cadastro.
// Fica por cima do respiro de status bar (pt-12) que os cabeçalhos já têm,
// então não precisa empurrar o layout.
export function DemoBanner() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  return (
    <>
      <div
        className="fixed top-0 left-0 right-0 z-[400] flex items-center justify-center gap-2 px-3 text-white"
        style={{ height: 34, background: 'linear-gradient(90deg, #0f172a, #1e293b)', fontSize: 12 }}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Modo demonstração
        </span>
        <span className="text-slate-400 hidden sm:inline">· dados fictícios, nada é salvo</span>
        <button
          onClick={() => sairParaCadastro(signOut, navigate)}
          className="ml-1 rounded-full font-bold px-3 py-1"
          style={{ background: '#22c55e', color: '#052e16', fontSize: 12 }}
        >
          Criar minha conta
        </button>
      </div>
    </>
  )
}

// Convite que aparece quando o visitante tenta salvar / enviar / usar a IA.
export function DemoConvite() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [tipo, setTipo] = useState(null)

  useEffect(() => {
    const abrir = (e) => setTipo(e.detail?.tipo || 'salvar')
    window.addEventListener(DEMO_EVENT, abrir)
    return () => window.removeEventListener(DEMO_EVENT, abrir)
  }, [])

  if (!tipo) return null
  const m = MENSAGENS[tipo] ?? MENSAGENS.salvar

  return (
    <div
      className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(2,6,23,.6)', backdropFilter: 'blur(3px)' }}
      onClick={() => setTipo(null)}
      role="dialog"
      aria-modal="true"
      aria-label={m.titulo}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-4xl mb-3">{m.emoji}</div>
        <h2 className="text-lg font-extrabold text-slate-900 leading-snug">{m.titulo}</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">{m.texto}</p>
        <button
          onClick={() => sairParaCadastro(signOut, navigate)}
          className="w-full mt-5 rounded-2xl py-3.5 font-extrabold text-white"
          style={{ background: 'linear-gradient(135deg, #16a34a, #22c55e)', boxShadow: '0 8px 24px rgba(34,197,94,.35)' }}
        >
          Criar minha conta
        </button>
        <button onClick={() => setTipo(null)} className="w-full mt-2 py-3 text-sm font-semibold text-slate-500">
          Continuar explorando
        </button>
      </div>
    </div>
  )
}

// Rota /demo (deslogado): entra na conta de demonstração e vai pro painel.
export function DemoEntrar() {
  const { signInDemo } = useAuth()
  const navigate = useNavigate()
  const [erro, setErro] = useState(false)
  const iniciou = useRef(false)

  useEffect(() => {
    if (iniciou.current) return
    iniciou.current = true
    // Ao logar, o App troca sozinho pra área logada (e /demo cai no painel).
    signInDemo().then(({ error }) => { if (error) setErro(true) })
  }, [signInDemo])

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#020617' }}>
      <div className="text-center text-white">
        {erro ? (
          <>
            <p className="font-bold">Não foi possível abrir a demonstração agora.</p>
            <button onClick={() => navigate('/', { replace: true })} className="mt-4 underline text-sky-300">Voltar</button>
          </>
        ) : (
          <>
            <span className="inline-block w-8 h-8 border-[3px] border-slate-700 border-t-sky-400 rounded-full animate-spin" />
            <p className="mt-4 font-semibold">Abrindo o ClimaPro por dentro…</p>
            <p className="text-sm text-slate-400 mt-1">Conta de demonstração com dados fictícios</p>
          </>
        )}
      </div>
    </div>
  )
}
