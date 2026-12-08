import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { Card } from './ui/kit'
import {
  META_OS, pdfFoiEnviado, dispensarPrimeirosPassos, primeirosPassosDispensado,
} from '../lib/onboarding'

// Checklist de ativação no topo do Painel. Some sozinho quando o técnico
// chega na 3ª OS (é aí que ele "pega" o app) ou se ele dispensar.
export default function PrimeirosPassos() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [dados, setDados] = useState(null)
  const [dispensado, setDispensado] = useState(() => primeirosPassosDispensado(user?.id))

  useEffect(() => {
    if (!user?.id || dispensado) return
    let ativo = true
    Promise.all([
      supabase.from('ordens_servico').select('id', { count: 'exact', head: true }),
      supabase.from('ordens_servico').select('id').order('created_at', { ascending: true }).limit(1),
      supabase.from('lembretes_manutencao').select('id', { count: 'exact', head: true }),
    ]).then(([{ count: totalOS }, { data: primeira }, { count: totalLembretes }]) => {
      if (!ativo) return
      setDados({
        totalOS: totalOS ?? 0,
        primeiraOS: primeira?.[0]?.id ?? null,
        totalLembretes: totalLembretes ?? 0,
      })
    })
    return () => { ativo = false }
  }, [user?.id, dispensado])

  if (!user?.id || dispensado || !dados || dados.totalOS >= META_OS) return null

  const pdfEnviado = pdfFoiEnviado(user.id)
  const passos = [
    {
      id: 'os',
      titulo: 'Crie sua primeira OS',
      desc: 'Cliente, serviço e valor. Leva 1 minuto.',
      feito: dados.totalOS >= 1,
      acao: () => navigate('/ordens/nova'),
    },
    {
      id: 'pdf',
      titulo: 'Envie o orçamento em PDF pelo WhatsApp',
      desc: 'Seu cliente recebe um orçamento com a sua marca.',
      feito: pdfEnviado,
      acao: () => navigate(dados.primeiraOS ? `/ordens/${dados.primeiraOS}` : '/ordens/nova'),
    },
    {
      id: 'lembrete',
      titulo: 'Agende a próxima revisão de um cliente',
      desc: 'O app te avisa na época certa e o cliente volta.',
      feito: dados.totalLembretes >= 1,
      acao: () => navigate(dados.primeiraOS ? `/ordens/${dados.primeiraOS}` : '/lembretes'),
    },
    {
      id: 'tres',
      titulo: `Registre ${META_OS} serviços (${Math.min(dados.totalOS, META_OS)}/${META_OS})`,
      desc: 'Com 3 serviços você já vê seu faturamento no app.',
      feito: dados.totalOS >= META_OS,
      acao: () => navigate('/ordens/nova'),
    },
  ]
  const feitos = passos.filter(p => p.feito).length
  const proximo = passos.find(p => !p.feito)

  function dispensar() {
    dispensarPrimeirosPassos(user.id)
    setDispensado(true)
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest ac-text">Primeiros passos</p>
          <p className="text-[17px] font-extrabold text-gray-800 mt-0.5">
            {feitos === 0 ? 'Comece pela sua primeira OS' : `Você já fez ${feitos} de ${passos.length}`}
          </p>
        </div>
        <button onClick={dispensar} className="text-[12px] text-gray-400 font-medium shrink-0 pt-1">
          Ocultar
        </button>
      </div>

      <div className="mt-3 h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full ac-bg rounded-full transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} />
      </div>

      <ul className="mt-3 space-y-1">
        {passos.map(p => {
          const ehProximo = p.id === proximo?.id
          return (
            <li key={p.id}>
              <button
                onClick={p.acao}
                disabled={p.feito}
                className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.99] ${
                  ehProximo ? 'ac-bg-lt' : ''
                }`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
                  p.feito ? 'bg-emerald-500 text-white' : ehProximo ? 'ac-bg text-white' : 'bg-gray-100 text-gray-400'
                }`}>
                  {p.feito ? '✓' : passos.indexOf(p) + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[14px] font-semibold ${p.feito ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                    {p.titulo}
                  </span>
                  {ehProximo && <span className="block text-[12px] text-gray-500">{p.desc}</span>}
                </span>
                {ehProximo && <span className="ac-text text-[18px] font-bold">›</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
