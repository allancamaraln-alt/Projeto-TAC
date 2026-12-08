import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../hooks/useToast'

const FILTROS = [
  { id: 'aguardando', label: 'Aguardando' },
  { id: 'publicados', label: 'No site' },
  { id: 'todos', label: 'Todos' },
]

function Estrelas({ nota }) {
  return (
    <span className="text-amber-400 tracking-wide" aria-label={`${nota} de 5`}>
      {'★'.repeat(nota)}<span className="text-gray-200">{'★'.repeat(5 - nota)}</span>
    </span>
  )
}

// Moderação dos depoimentos: só aparecem na landing os que estão aprovados
// E têm autorização do técnico (autoriza_publicar).
export default function AdminDepoimentos() {
  const navigate = useNavigate()
  const toast = useToast()
  const [lista, setLista] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [filtro, setFiltro] = useState('aguardando')
  const [salvandoId, setSalvandoId] = useState(null)

  useEffect(() => {
    supabase.from('depoimentos').select('*').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) toast('Erro ao carregar depoimentos', 'error')
        setLista(data ?? [])
        setCarregando(false)
      })
  }, [toast])

  async function definirAprovado(d, aprovado) {
    setSalvandoId(d.id)
    const { error } = await supabase.from('depoimentos').update({ aprovado }).eq('id', d.id)
    setSalvandoId(null)
    if (error) { toast('Não foi possível salvar', 'error'); return }
    setLista(prev => prev.map(x => x.id === d.id ? { ...x, aprovado } : x))
    toast(aprovado ? 'Publicado no site' : 'Removido do site')
  }

  const noSite = lista.filter(d => d.aprovado && d.autoriza_publicar && d.texto.trim())
  const visiveis = lista.filter(d =>
    filtro === 'todos' ? true : filtro === 'publicados' ? d.aprovado : !d.aprovado)
  const media = lista.length ? (lista.reduce((s, d) => s + d.nota, 0) / lista.length).toFixed(1).replace('.', ',') : '–'

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="bg-white px-4 pt-12 pb-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => navigate('/')} aria-label="Voltar" className="w-9 h-9 flex items-center justify-center rounded-full active:bg-gray-100">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold text-gray-800">Depoimentos</h1>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            ['Recebidos', lista.length],
            ['No site', `${noSite.length}`],
            ['Nota média', media],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="bg-white rounded-2xl border border-gray-100 p-3 text-center">
              <p className="text-2xl font-extrabold text-gray-800">{valor}</p>
              <p className="text-xs text-gray-400 mt-0.5">{rotulo}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400">
          A seção de depoimentos aparece na landing quando houver pelo menos 3 publicados.
        </p>

        <div className="flex gap-2">
          {FILTROS.map(f => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${filtro === f.id ? 'ac-bg text-white' : 'bg-white text-gray-500 border border-gray-200'}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {carregando ? (
          <p className="text-center text-gray-400 py-10">Carregando...</p>
        ) : visiveis.length === 0 ? (
          <p className="text-center text-gray-400 py-10">Nenhum depoimento aqui ainda.</p>
        ) : visiveis.map(d => {
          const podePublicar = d.autoriza_publicar && d.texto.trim()
          return (
            <div key={d.id} className="bg-white rounded-2xl border border-gray-100 p-4">
              <div className="flex items-center justify-between gap-2">
                <Estrelas nota={d.nota} />
                <span className="text-xs text-gray-400">{new Date(d.created_at).toLocaleDateString('pt-BR')}</span>
              </div>
              <p className="text-gray-800 mt-2 whitespace-pre-wrap">{d.texto || <em className="text-gray-400">Sem comentário</em>}</p>
              <p className="text-sm text-gray-500 mt-2">
                {d.nome_exibicao || 'Sem nome'}{d.cidade ? ` · ${d.cidade}` : ''}
              </p>
              <div className="flex items-center justify-between gap-2 mt-3">
                <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${d.autoriza_publicar ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>
                  {d.autoriza_publicar ? 'Autorizou publicar' : 'Não autorizou publicar'}
                </span>
                {d.aprovado ? (
                  <button
                    disabled={salvandoId === d.id}
                    onClick={() => definirAprovado(d, false)}
                    className="text-sm font-semibold text-red-500 px-3 py-1.5"
                  >
                    Tirar do site
                  </button>
                ) : (
                  <button
                    disabled={!podePublicar || salvandoId === d.id}
                    onClick={() => definirAprovado(d, true)}
                    className="text-sm font-semibold text-white ac-bg rounded-xl px-4 py-1.5 disabled:opacity-40"
                  >
                    Publicar no site
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
