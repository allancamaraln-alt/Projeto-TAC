// Indicador de carregamento no estilo do iPhone: 12 "pétalas" em volta de um
// centro, acendendo em sequência. A animação fica em index.css (.ios-spinner).
export default function IosSpinner({ size = 32, color = '#8e8e93', label = 'Carregando' }) {
  return (
    <span
      className="ios-spinner"
      role="status"
      aria-label={label}
      style={{ width: size, height: size, color }}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ transform: `rotate(${i * 30}deg)`, animationDelay: `${(i - 12) / 12}s` }} />
      ))}
    </span>
  )
}

// Tela cheia de carregamento (abertura do app e troca de página).
export function TelaCarregando({ fundo = '#f8fafc', color }) {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: fundo }}>
      <IosSpinner size={34} color={color} />
    </div>
  )
}
