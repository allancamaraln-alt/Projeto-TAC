// Indicador de carregamento: anel fininho com um arco azul girando (estilo
// iOS). A animação fica em index.css (.ios-spinner).
export default function IosSpinner({ size = 32, color = '#0a84ff', label = 'Carregando' }) {
  return (
    <svg
      className="ios-spinner"
      role="status"
      aria-label={label}
      width={size}
      height={size}
      viewBox="0 0 50 50"
    >
      <circle cx="25" cy="25" r="20" fill="none" strokeWidth="4.5" className="ios-spinner-trilha" />
      <circle
        cx="25" cy="25" r="20" fill="none" strokeWidth="4.5" stroke={color}
        strokeLinecap="round" strokeDasharray="94 126"
      />
    </svg>
  )
}

// Tela cheia de carregamento (abertura do app e troca de página).
// bg-slate-50 já vira escuro no modo escuro (ver index.css).
export function TelaCarregando({ color }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <IosSpinner size={36} color={color} />
    </div>
  )
}
