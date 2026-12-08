import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { openWhatsApp } from '../lib/whatsapp'
import { marcarAvaliacaoFeita } from '../lib/onboarding'

const ROTULOS = ['', 'Ruim', 'Fraco', 'Bom', 'Muito bom', 'Excelente']

// Avaliação real do técnico. Só vai para o site se ele autorizar E o admin
// aprovar em /admin/depoimentos. Editar volta para "aguardando revisão".
export default function Avaliar() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const toast = useToast()

  const [carregando, setCarregando] = useState(true)
  const [nota, setNota] = useState(0)
  const [texto, setTexto] = useState('')
  const [nome, setNome] = useState('')
  const [cidade, setCidade] = useState('')
  const [autoriza, setAutoriza] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!user?.id) return
    supabase.from('depoimentos').select('*').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setNota(data.nota)
          setTexto(data.texto)
          setNome(data.nome_exibicao)
          setCidade(data.cidade)
          setAutoriza(data.autoriza_publicar)
        } else {
          setNome((profile?.nome || '').trim().split(/\s+/)[0] || '')
        }
        setCarregando(false)
      })
  }, [user?.id, profile?.nome])

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    if (!nota) { setErro('Toque nas estrelas para dar sua nota.'); return }
    if (nota >= 4 && texto.trim().length < 10) { setErro('Escreva pelo menos uma frase contando como o app te ajuda.'); return }
    setSalvando(true)
    const { error } = await supabase.from('depoimentos').upsert({
      user_id: user.id,
      nota,
      texto: texto.trim(),
      nome_exibicao: nome.trim(),
      cidade: cidade.trim(),
      autoriza_publicar: autoriza,
      aprovado: false,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
    setSalvando(false)
    if (error) { setErro('Não foi possível enviar. Tente novamente.'); return }
    marcarAvaliacaoFeita(user.id)
    setEnviado(true)
    toast('Avaliação enviada. Obrigado!')
  }

  if (carregando) {
    return <div className="page-container flex items-center justify-center"><p className="text-gray-400">Carregando...</p></div>
  }

  if (enviado) {
    const positiva = nota >= 4
    return (
      <div className="page-container px-6 pt-20 text-center">
        <div className="text-6xl mb-4">{positiva ? '🙌' : '🤝'}</div>
        <h1 className="text-2xl font-extrabold text-gray-800">Obrigado pela avaliação!</h1>
        <p className="text-gray-500 mt-3 leading-relaxed">
          {positiva
            ? (autoriza
                ? 'Seu depoimento vai para o site do ClimaPro depois de uma revisão rápida.'
                : 'Sua opinião ajuda a gente a melhorar o app todo dia.')
            : 'Valeu pela sinceridade. Conta pra gente o que faltou que a gente resolve.'}
        </p>
        {!positiva && (
          <button
            onClick={() => openWhatsApp('Olá! Avaliei o ClimaPro e queria contar o que pode melhorar:')}
            className="btn-primary mt-6"
          >
            Falar no WhatsApp
          </button>
        )}
        <button onClick={() => navigate('/')} className="mt-4 w-full text-center ac-text font-semibold py-3">
          Voltar ao início
        </button>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="bg-white px-4 pt-12 pb-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="w-9 h-9 flex items-center justify-center rounded-full active:bg-gray-100">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold text-gray-800">Avaliar o ClimaPro</h1>
      </div>

      <form onSubmit={enviar} className="px-4 pt-6 space-y-6">
        <div className="text-center">
          <p className="text-gray-700 font-semibold">Qual nota você dá para o ClimaPro?</p>
          <div className="flex justify-center gap-2 mt-3" role="radiogroup" aria-label="Nota">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={nota === n}
                aria-label={`${n} estrela${n > 1 ? 's' : ''}`}
                onClick={() => setNota(n)}
                className="text-[42px] leading-none transition active:scale-90"
                style={{ color: n <= nota ? '#fbbf24' : '#d1d5db' }}
              >
                ★
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-400 mt-2 h-5">{ROTULOS[nota]}</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {nota && nota <= 3 ? 'O que podemos melhorar?' : 'Como o ClimaPro te ajuda no dia a dia?'}
          </label>
          <textarea
            className="input-field min-h-[110px]"
            maxLength={600}
            placeholder={nota && nota <= 3
              ? 'Conte o que faltou ou o que atrapalha...'
              : 'Ex.: Antes eu fazia orçamento no papel. Agora mando o PDF pelo WhatsApp e o cliente aprova na hora.'}
            value={texto}
            onChange={e => setTexto(e.target.value)}
          />
          <p className="text-right text-xs text-gray-300 mt-1">{texto.length}/600</p>
        </div>

        {nota >= 4 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seu nome</label>
                <input className="input-field" maxLength={60} placeholder="Ex.: Carlos" value={nome} onChange={e => setNome(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sua cidade</label>
                <input className="input-field" maxLength={60} placeholder="Ex.: Recife, PE" value={cidade} onChange={e => setCidade(e.target.value)} />
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-2xl ac-bg-lt p-4 cursor-pointer">
              <input type="checkbox" className="mt-1 w-5 h-5 shrink-0" checked={autoriza} onChange={e => setAutoriza(e.target.checked)} />
              <span className="text-sm text-gray-700 leading-relaxed">
                Autorizo o ClimaPro a publicar meu comentário no site, com meu nome e cidade.
              </span>
            </label>
          </>
        )}

        {erro && <p className="text-sm text-red-500">{erro}</p>}

        <button type="submit" className="btn-primary" disabled={salvando}>
          {salvando ? 'Enviando...' : 'Enviar avaliação'}
        </button>
      </form>
    </div>
  )
}
