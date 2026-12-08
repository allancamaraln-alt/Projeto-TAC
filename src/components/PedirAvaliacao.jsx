import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { Card } from './ui/kit'
import { META_OS, avaliacaoFeita, avaliacaoAdiada, adiarAvaliacao, marcarAvaliacaoFeita } from '../lib/onboarding'

// Card do Painel que pede a avaliação. Só para quem já tem META_OS+ serviços
// (é quando o técnico já viu valor) e ainda não avaliou.
export default function PedirAvaliacao() {
  const { user, isDemo } = useAuth()
  const navigate = useNavigate()
  const [mostrar, setMostrar] = useState(false)

  useEffect(() => {
    if (!user?.id || isDemo || avaliacaoFeita(user.id) || avaliacaoAdiada(user.id)) return
    let ativo = true
    Promise.all([
      supabase.from('ordens_servico').select('id', { count: 'exact', head: true }),
      supabase.from('depoimentos').select('id').eq('user_id', user.id).maybeSingle(),
    ]).then(([{ count }, { data: existente }]) => {
      if (!ativo) return
      if (existente) { marcarAvaliacaoFeita(user.id); return }
      setMostrar((count ?? 0) >= META_OS)
    })
    return () => { ativo = false }
  }, [user?.id, isDemo])

  if (!mostrar) return null

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none">⭐</span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-extrabold text-gray-800">O ClimaPro está te ajudando?</p>
          <p className="text-[13px] text-gray-500 mt-0.5">Dê sua nota. Leva 30 segundos e ajuda outros técnicos a conhecer o app.</p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button onClick={() => navigate('/avaliar')} className="flex-1 ac-bg text-white text-sm font-semibold rounded-xl py-2.5">
          Avaliar agora
        </button>
        <button
          onClick={() => { adiarAvaliacao(user.id); setMostrar(false) }}
          className="px-4 text-sm font-medium text-gray-400"
        >
          Agora não
        </button>
      </div>
    </Card>
  )
}
