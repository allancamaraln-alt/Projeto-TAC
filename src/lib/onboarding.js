// Onboarding de ativação ("Primeiros passos").
//
// Os dados mostram que quem cria 3+ OS assina em ~75% dos casos, e quem não
// cria nenhuma assina em ~2%. Tudo aqui existe para levar o técnico novo até
// a 3ª OS o mais rápido possível.
//
// O envio do PDF não fica registrado no banco, então é marcado localmente
// (por usuário) no momento em que o técnico compartilha um orçamento/recibo.

export const META_OS = 3

const chave = (userId, nome) => `climapro:onboarding:${nome}:${userId}`

export function marcarPdfEnviado(userId) {
  if (!userId) return
  try { localStorage.setItem(chave(userId, 'pdf'), '1') } catch { /* sem storage */ }
}

export function pdfFoiEnviado(userId) {
  if (!userId) return false
  try { return localStorage.getItem(chave(userId, 'pdf')) === '1' } catch { return false }
}

export function dispensarPrimeirosPassos(userId) {
  if (!userId) return
  try { localStorage.setItem(chave(userId, 'dispensado'), '1') } catch { /* sem storage */ }
}

export function primeirosPassosDispensado(userId) {
  if (!userId) return false
  try { return localStorage.getItem(chave(userId, 'dispensado')) === '1' } catch { return false }
}

// --- Pedido de avaliação (depoimentos) ---
// Aparece no Painel para quem já tem 3+ OS (já "pegou" o app). "Agora não"
// esconde por 7 dias; depois de avaliar, some de vez.

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000

export function marcarAvaliacaoFeita(userId) {
  if (!userId) return
  try { localStorage.setItem(chave(userId, 'avaliou'), '1') } catch { /* sem storage */ }
}

export function avaliacaoFeita(userId) {
  if (!userId) return false
  try { return localStorage.getItem(chave(userId, 'avaliou')) === '1' } catch { return false }
}

export function adiarAvaliacao(userId) {
  if (!userId) return
  try { localStorage.setItem(chave(userId, 'avaliar-depois'), String(Date.now())) } catch { /* sem storage */ }
}

export function avaliacaoAdiada(userId) {
  if (!userId) return false
  try {
    const t = Number(localStorage.getItem(chave(userId, 'avaliar-depois')) || 0)
    return Date.now() - t < SETE_DIAS
  } catch { return false }
}
