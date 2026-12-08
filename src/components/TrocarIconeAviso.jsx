import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { Card } from './ui/kit'

// Aviso só para iPhone/iPad com o app na tela inicial e o ícone antigo.
// O iOS nunca atualiza o ícone de um app adicionado pelo Safari: a única
// forma é remover e adicionar de novo. A marcação "antigo"/"novo" é feita
// num script no index.html, antes de qualquer outro gravar no aparelho.
const CHAVE = 'climapro:icone-natal'
const DISPENSADO = 'climapro:icone-natal-dispensado'
const ATE = new Date('2027-01-07T00:00:00-03:00') // passou o Natal, some sozinho

function deveMostrar() {
  try {
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const naTelaInicial = window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches
    return ios && naTelaInicial && new Date() < ATE &&
      localStorage.getItem(CHAVE) === 'antigo' && !localStorage.getItem(DISPENSADO)
  } catch {
    return false
  }
}

export default function TrocarIconeAviso() {
  const { isDemo } = useAuth()
  const [mostrar, setMostrar] = useState(deveMostrar)
  const [aberto, setAberto] = useState(false)

  if (!mostrar || isDemo) return null

  function dispensar() {
    try { localStorage.setItem(DISPENSADO, '1') } catch { /* sem armazenamento */ }
    setMostrar(false)
  }

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <img src="/icons/icon-128.webp" alt="" className="w-14 h-14 rounded-[14px] shadow-md shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-extrabold text-gray-800">Ícone de Natal chegou 🎄</p>
          <p className="text-[13px] text-gray-500 mt-0.5">No iPhone ele não troca sozinho. Leva 1 minuto.</p>
        </div>
      </div>

      {aberto && (
        <ol className="mt-3 space-y-2 text-[14px] text-gray-700">
          <li><b>1.</b> Lembre seu e-mail (ou telefone) e senha: você vai entrar de novo. Seus clientes e serviços continuam salvos.</li>
          <li><b>2.</b> Na tela inicial, segure o ícone do ClimaPro → <b>Remover app</b> → <b>Remover da Tela de Início</b>.</li>
          <li><b>3.</b> Abra o <b>Safari</b> em <b>climaproapp.com.br</b>.</li>
          <li><b>4.</b> Toque em <b>Compartilhar</b> (quadrado com seta) → <b>Adicionar à Tela de Início</b>.</li>
        </ol>
      )}

      <div className="flex gap-2 mt-3">
        {aberto ? (
          <button onClick={dispensar} className="flex-1 ac-bg text-white text-sm font-semibold rounded-xl py-2.5">
            Entendi
          </button>
        ) : (
          <button onClick={() => setAberto(true)} className="flex-1 ac-bg text-white text-sm font-semibold rounded-xl py-2.5">
            Ver como trocar
          </button>
        )}
        <button onClick={dispensar} className="px-4 text-sm font-medium text-gray-400">
          Não quero
        </button>
      </div>
    </Card>
  )
}
