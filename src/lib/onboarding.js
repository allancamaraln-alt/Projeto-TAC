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
