import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import WhatsAppFloatButton from '../components/WhatsAppFloatButton'
import { captureTracking, getSessionKey } from '../lib/tracking'
import { supabase } from '../lib/supabase'

// ─────────────────────────────────────────────────────────────────────────────
// Landing — visual escuro/tecnológico, texto direto e simples.
// Regra de ouro: tudo que é número ou promessa aqui precisa ser verdade.
// ─────────────────────────────────────────────────────────────────────────────

const C = {
  bg: '#050b18',
  bg2: '#0a1428',
  ink: '#f1f5f9',
  mut: '#94a3b8',
  line: 'rgba(148,163,184,0.16)',
  cyan: '#22d3ee',
  sky: '#38bdf8',
  blue: '#0284c7',
  green: '#22c55e',
  red: '#f87171',
}

// Números REAIS do banco (levantados em 08/12/2026, arredondados para baixo).
// Atualize de tempos em tempos — nunca coloque número que o banco não comprova.
const STATS = [
  {
    icon: '📋',
    target: 600,
    format: (n) => '+' + Math.round(n).toLocaleString('pt-BR'),
    label: 'ordens de serviço\ncriadas',
  },
  {
    icon: '👥',
    target: 550,
    format: (n) => '+' + Math.round(n).toLocaleString('pt-BR'),
    label: 'clientes\ncadastrados',
  },
  {
    icon: '💰',
    target: 390,
    format: (n) => 'R$ ' + Math.round(n) + ' mil',
    label: 'em serviços\nregistrados',
  },
  {
    icon: '📍',
    target: 13,
    format: (n) => Math.round(n) + ' estados',
    label: 'com clientes\natendidos',
  },
]

const LP_CSS = `
.lp { background:${C.bg}; color:${C.ink}; font-family: Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.lp * { box-sizing: border-box; }
.lp-wrap { max-width: 1120px; margin: 0 auto; padding: 0 22px; }
.lp-grid-bg { position:absolute; inset:0; pointer-events:none;
  background-image: linear-gradient(rgba(56,189,248,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,.07) 1px, transparent 1px);
  background-size: 44px 44px;
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 75%);
          mask-image: radial-gradient(ellipse 80% 70% at 50% 30%, #000 30%, transparent 75%); }
.lp-orb { position:absolute; border-radius:50%; filter: blur(70px); pointer-events:none; }
.lp-grad { background: linear-gradient(90deg, ${C.sky}, ${C.cyan} 55%, #a5f3fc); -webkit-background-clip:text; background-clip:text; color: transparent; }
.lp-badge { display:inline-flex; align-items:center; gap:8px; padding:7px 14px; border-radius:999px; font-size:13px; font-weight:600;
  color:#cffafe; background: rgba(34,211,238,.10); border:1px solid rgba(34,211,238,.35); }
.lp-dot { width:8px; height:8px; border-radius:50%; background:${C.cyan}; box-shadow:0 0 12px ${C.cyan}; animation: lpBlink 1.6s infinite; }
.lp-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:none; cursor:pointer; font-weight:800; font-size:17px;
  padding:16px 28px; border-radius:14px; color:#04121f; background: linear-gradient(135deg, #67e8f9, ${C.sky} 45%, ${C.blue});
  box-shadow: 0 10px 34px rgba(34,211,238,.35), inset 0 1px 0 rgba(255,255,255,.45); transition: transform .15s, box-shadow .15s; }
.lp-btn:hover { transform: translateY(-2px); box-shadow: 0 14px 44px rgba(34,211,238,.5), inset 0 1px 0 rgba(255,255,255,.45); }
.lp-btn:active { transform: translateY(0); }
.lp-btn-ghost { display:inline-flex; align-items:center; justify-content:center; gap:8px; cursor:pointer; font-weight:700; font-size:16px;
  padding:15px 24px; border-radius:14px; color:${C.ink}; background: rgba(255,255,255,.04); border:1px solid ${C.line}; transition: background .15s; }
.lp-btn-ghost:hover { background: rgba(255,255,255,.08); }
.lp-card { background: linear-gradient(180deg, rgba(15,23,42,.85), rgba(10,20,40,.75)); border:1px solid ${C.line}; border-radius:20px; }
.lp-card-hover { transition: transform .2s, border-color .2s, box-shadow .2s; }
.lp-card-hover:hover { transform: translateY(-3px); border-color: rgba(34,211,238,.4); box-shadow: 0 16px 40px rgba(2,132,199,.18); }
.lp-tile { width:48px; height:48px; border-radius:14px; display:grid; place-items:center; font-size:24px;
  background: linear-gradient(135deg, rgba(56,189,248,.22), rgba(2,132,199,.10)); border:1px solid rgba(56,189,248,.3); }
.lp-h2 { font-size: clamp(28px, 4.4vw, 44px); line-height:1.1; font-weight:900; letter-spacing:-.02em; margin:0 0 12px; text-align:center; }
.lp-sub { color:${C.mut}; font-size:17px; line-height:1.6; text-align:center; margin:0 auto 44px; max-width:620px; }
.lp-sec { padding: 84px 0; position:relative; }
.lp-chip { position:absolute; display:flex; align-items:center; gap:10px; padding:10px 14px; border-radius:14px; font-size:13px; font-weight:700;
  color:${C.ink}; background: rgba(10,20,40,.88); border:1px solid rgba(56,189,248,.35); box-shadow: 0 12px 30px rgba(0,0,0,.45);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); white-space:nowrap; animation: lpFloat 5s ease-in-out infinite; }
.lp-chip small { display:block; font-size:11px; font-weight:500; color:${C.mut}; }
.lp-check { flex-shrink:0; width:22px; height:22px; border-radius:50%; display:grid; place-items:center; font-size:12px; font-weight:900; }
.lp-step-n { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; font-weight:900; font-size:19px; color:#04121f;
  background: linear-gradient(135deg, #67e8f9, ${C.sky}); box-shadow: 0 0 24px rgba(34,211,238,.45); }
.lp-scroll-x { display:flex; overflow-x:auto; scroll-snap-type:x mandatory; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
.lp-scroll-x::-webkit-scrollbar { display:none; }
@keyframes lpFloat { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
@keyframes lpBlink { 0%,100% { opacity:1 } 50% { opacity:.35 } }
@keyframes lpPulse { 0% { box-shadow: 0 0 0 0 rgba(34,211,238,.55) } 70% { box-shadow: 0 0 0 16px rgba(34,211,238,0) } 100% { box-shadow: 0 0 0 0 rgba(34,211,238,0) } }
.lp-pulse { animation: lpPulse 2.2s infinite; }
@media (max-width: 767px) {
  .lp-sec { padding: 64px 0; }
  .lp-sub { font-size:16px; margin-bottom:32px; }
  .lp-btn, .lp-btn-ghost { width:100%; }
  .lp-chip { font-size:12px; padding:8px 11px; }
}
@media (prefers-reduced-motion: reduce) { .lp-chip, .lp-dot, .lp-pulse { animation: none; } }
`

function useCountUp(target, duration = 1600) {
  const [value, setValue] = useState(0)
  const raf = useRef(null)
  const start = useRef(null)

  const run = useCallback(() => {
    start.current = null
    function step(ts) {
      if (!start.current) start.current = ts
      const progress = Math.min((ts - start.current) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(target * eased)
      if (progress < 1) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }, [target, duration])

  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return [value, run]
}

function StatCard({ icon, target, format, label }) {
  const [val, startCount] = useCountUp(target)
  const ref = useRef(null)
  const fired = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !fired.current) {
          fired.current = true
          startCount()
        }
      },
      { threshold: 0.4 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [startCount])

  return (
    <div ref={ref} className="lp-card" style={{ padding: '22px 14px', textAlign: 'center' }}>
      <div style={{ fontSize: 24, marginBottom: 8, lineHeight: 1 }}>{icon}</div>
      <div className="lp-grad" style={{
        fontSize: 'clamp(26px, 4vw, 36px)', fontWeight: 900, lineHeight: 1.05,
        letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      }}>
        {format(val)}
      </div>
      <div style={{ marginTop: 8, fontSize: 13.5, color: C.mut, lineHeight: 1.45 }}>
        {label.split('\n').map((l, i) => <span key={i} style={{ display: 'block' }}>{l}</span>)}
      </div>
    </div>
  )
}

function StatsStrip() {
  return (
    <section style={{ padding: '8px 0 24px', position: 'relative' }}>
      <div className="lp-wrap">
        <p style={{ textAlign: 'center', color: C.mut, fontSize: 13, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', margin: '0 0 18px' }}>
          Números reais de quem já usa o ClimaPro
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          {STATS.map((s, i) => <StatCard key={i} {...s} />)}
        </div>
      </div>
    </section>
  )
}

const ANTES = [
  'Orçamento escrito à mão ou no bloco de notas',
  'Esquece de chamar o cliente na época da limpeza',
  'No fim do mês, não sabe quanto ganhou',
  'Foto do serviço perdida no meio das fotos da família',
  'Cliente que ficou devendo e você nem lembra',
]

const DEPOIS = [
  'Orçamento em PDF com o seu nome, direto no WhatsApp',
  'O app avisa a hora da revisão e o cliente volta',
  'Faturamento do dia, da semana e do mês na tela',
  'Fotos guardadas dentro de cada serviço',
  'Lista de quem está devendo e quando cobrar',
]

const PASSOS = [
  { titulo: 'Cadastre o cliente', desc: 'Só o nome e o WhatsApp. Leva 10 segundos.' },
  { titulo: 'Crie o serviço e mande o orçamento', desc: 'O PDF sai pronto, com o seu nome, e vai direto pro WhatsApp do cliente.' },
  { titulo: 'Acompanhe e receba', desc: 'Veja o que falta cobrar, o que já entrou e quando é a próxima revisão de cada cliente.' },
]

const FEATURES = [
  { icon: '📋', title: 'Ordens de Serviço', desc: 'Crie, acompanhe e finalize cada serviço com fotos, valores e histórico.' },
  { icon: '📄', title: 'Orçamento e recibo em PDF', desc: 'Documento com cara de empresa grande, enviado pelo WhatsApp em 1 minuto.' },
  { icon: '🔔', title: 'Lembrete de revisão', desc: 'O app te avisa na época certa da próxima limpeza. Cliente que volta é dinheiro garantido.' },
  { icon: '💰', title: 'Quanto você faturou', desc: 'Semana, mês ou últimos 3 meses. Ticket médio e serviços concluídos num só lugar.' },
  { icon: '🧾', title: 'Gastos e lucro', desc: 'Lance gastos por voz ou texto e veja o lucro do mês, sem planilha.' },
  { icon: '🤖', title: 'Assistente com IA', desc: 'Fale ou mande foto e a IA ajuda no atendimento, no diagnóstico e no laudo.' },
  { icon: '👥', title: 'Clientes e endereço', desc: 'Telefone, endereço com mapa e todo o histórico de serviços de cada cliente.' },
  { icon: '📱', title: 'Feito para o celular', desc: 'Rápido e leve, pensado para usar em campo, no Android ou no iPhone.' },
  { icon: '📶', title: 'Funciona sem sinal', desc: 'Sem internet no local? O app abre e você consulta seus dados mesmo assim.' },
]

const BENEFICIOS_PLANO = [
  'Ordens de serviço e clientes ilimitados',
  'Orçamento e recibo em PDF pelo WhatsApp',
  'Lembrete automático de revisão',
  'Relatório de faturamento e controle de gastos',
  'Laudos em PDF',
  'Assistente com IA',
  'Funciona sem sinal em campo',
  'Suporte pelo WhatsApp',
]

// Depoimentos: SÓ de clientes reais, com autorização (nome, cidade e, se possível, print
// ou vídeo verdadeiro). Enquanto a lista estiver vazia, a seção não aparece na landing.
// Formato: { name, role, city, color, photo, messages: [{ from: 'customer'|'support', text, time }] }
const TESTIMONIALS = []

const FAQS = [
  { q: 'Preciso entender de tecnologia?', a: 'Não. Se você usa WhatsApp, consegue usar o ClimaPro. E se travar em alguma coisa, o suporte te ajuda pelo WhatsApp.' },
  { q: 'Funciona no iPhone e no Android?', a: 'Sim. Funciona em qualquer celular pelo navegador, sem precisar instalar nada. No Android também tem na Google Play.' },
  { q: 'Precisa de internet para usar?', a: 'Não o tempo todo. O app abre sem sinal e você consulta seus dados. Quando a internet volta, ele sincroniza sozinho.' },
  { q: 'Posso cancelar quando quiser?', a: 'Sim, a qualquer momento, sem multa. No plano mensal o acesso continua até o fim do período pago. No anual, o cancelamento encerra a renovação.' },
  { q: 'Meus dados ficam seguros?', a: 'Sim. Seus dados ficam em servidores seguros na nuvem, com criptografia, e só você tem acesso à sua conta.' },
  { q: 'Como funciona o pagamento?', a: 'Você escolhe o plano mensal (R$ 39,90 por mês) ou o anual (R$ 239,90 de uma vez) e paga no cartão ou no Pix. O acesso é liberado na hora.' },
]

function PhoneScreenshot({ src, alt, width = 220, glow = false }) {
  return (
    <div style={{ position: 'relative', width, margin: '0 auto' }}>
      {glow && (
        <div className="lp-orb" style={{ inset: '-12% -20%', background: 'radial-gradient(circle, rgba(34,211,238,.45), rgba(2,132,199,.15) 55%, transparent 70%)' }} />
      )}
      <div style={{
        position: 'relative', width, borderRadius: 38, background: 'linear-gradient(160deg, #1e293b, #0b1220)',
        padding: '11px 8px', boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(148,163,184,.22)',
      }}>
        <div style={{ borderRadius: 30, overflow: 'hidden', background: '#0f172a', aspectRatio: '390 / 844' }}>
          <img src={src} alt={alt} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }} />
        </div>
      </div>
    </div>
  )
}

const SCREENSHOTS = [
  { src: '/landing/screen-inicio.png', title: 'Seu dia num só lugar', desc: 'Faturamento, cobranças em aberto e o resumo do dia logo na primeira tela.' },
  { src: '/landing/screen-financeiro.png', title: 'Lucro na hora', desc: 'Lance gastos e receitas e veja quanto sobrou no mês.' },
  { src: '/landing/screen-os.png', title: 'Cada serviço sob controle', desc: 'Orçamento, aprovado, em andamento e concluído. Nada se perde.' },
  { src: '/landing/screen-chat.png', title: 'IA que trabalha por você', desc: 'Fale um gasto por voz e a IA lança sozinho.' },
]

function ScreenshotsGallery({ isMobile, galleryRef }) {
  return (
    <section ref={galleryRef} className="lp-sec" style={{ background: `linear-gradient(180deg, ${C.bg}, ${C.bg2} 50%, ${C.bg})` }}>
      <div className="lp-wrap">
        <h2 className="lp-h2">Veja o app <span className="lp-grad">por dentro</span></h2>
        <p className="lp-sub">Telas reais do ClimaPro, do jeito que aparecem no seu celular.</p>
      </div>
      {isMobile ? (
        <div className="lp-scroll-x" style={{ padding: '8px 22px 4px', gap: 18 }}>
          {SCREENSHOTS.map(s => (
            <div key={s.title} style={{ flex: '0 0 76%', scrollSnapAlign: 'center', textAlign: 'center' }}>
              <PhoneScreenshot src={s.src} alt={s.title} width={210} />
              <p style={{ fontWeight: 800, fontSize: 17, margin: '20px 0 6px' }}>{s.title}</p>
              <p style={{ color: C.mut, fontSize: 14.5, lineHeight: 1.5, margin: '0 auto', maxWidth: 260 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="lp-wrap" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24 }}>
          {SCREENSHOTS.map(s => (
            <div key={s.title} style={{ textAlign: 'center' }}>
              <PhoneScreenshot src={s.src} alt={s.title} width={210} />
              <p style={{ fontWeight: 800, fontSize: 17, margin: '20px 0 6px' }}>{s.title}</p>
              <p style={{ color: C.mut, fontSize: 14.5, lineHeight: 1.5, margin: 0 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      )}
      {isMobile && (
        <p style={{ textAlign: 'center', color: C.mut, fontSize: 13, marginTop: 18 }}>👉 Arraste para o lado para ver mais telas</p>
      )}
    </section>
  )
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lp-card" style={{ marginBottom: 10, borderRadius: 16 }}>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        style={{ width: '100%', background: 'none', border: 'none', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left', color: C.ink }}
      >
        <span style={{ fontWeight: 700, fontSize: 16 }}>{q}</span>
        <span style={{ fontSize: 22, color: C.cyan, flexShrink: 0, marginLeft: 12, transition: 'transform 0.2s', transform: open ? 'rotate(45deg)' : 'rotate(0deg)' }}>+</span>
      </button>
      {open && (
        <p style={{ color: C.mut, fontSize: 15, lineHeight: 1.7, margin: 0, padding: '0 20px 18px' }}>{a}</p>
      )}
    </div>
  )
}

function AnimatedCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const ctx = canvas.getContext('2d')
    let animId
    const COUNT = 34
    let particles = []

    function resize() {
      canvas.width  = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
      particles = Array.from({ length: COUNT }, () => ({
        x:  Math.random() * canvas.width,
        y:  Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r:  Math.random() * 1.6 + 0.6,
      }))
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const w = canvas.width
      const h = canvas.height
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x
          const dy = particles[i].y - particles[j].y
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < 130) {
            ctx.beginPath()
            ctx.strokeStyle = `rgba(56,189,248,${(1 - d / 130) * 0.18})`
            ctx.lineWidth = 0.8
            ctx.moveTo(particles[i].x, particles[i].y)
            ctx.lineTo(particles[j].x, particles[j].y)
            ctx.stroke()
          }
        }
      }
      particles.forEach(p => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(103,232,249,0.5)'
        ctx.fill()
        p.x += p.vx
        p.y += p.vy
        if (p.x < 0) { p.x = 0; p.vx *= -1 }
        if (p.x > w) { p.x = w; p.vx *= -1 }
        if (p.y < 0) { p.y = 0; p.vy *= -1 }
        if (p.y > h) { p.y = h; p.vy *= -1 }
      })
      animId = requestAnimationFrame(draw)
    }

    resize()
    draw()
    window.addEventListener('resize', resize)
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  )
}

const WA_BG = "url(\"data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23c8bfb5' fill-opacity='0.15'%3E%3Cpath d='M0 0h40v40H0V0zm40 40h40v40H40V40zm0-40h2l-2 2V0zm0 4l4-4h2l-6 6V4zm0 4l8-8h2L40 10V8zm0 4L52 0h2L40 14v-2zm0 4L56 0h2L40 18v-2zm0 4L60 0h2L40 22v-2zm0 4L64 0h2L40 26v-2zm0 4L68 0h2L40 30v-2zm0 4L72 0h2L40 34v-2zm0 4L76 0h2L40 38v-2zm0 4L80 0v2L42 40h-2zm4 0L80 4v2L46 40h-2zm4 0L80 8v2L50 40h-2zm4 0l28-28v2L54 40h-2zm4 0l24-24v2L58 40h-2zm4 0l20-20v2L62 40h-2zm4 0l16-16v2L66 40h-2zm4 0l12-12v2L70 40h-2zm4 0l8-8v2l-6 6h-2zm4 0l4-4v2l-2 2h-2z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")"

const DOUBLE_CHECK = (
  <svg width="14" height="10" viewBox="0 0 16 11" fill="none" style={{ flexShrink: 0 }}>
    <path d="M1 5.5L5 9.5L11 1.5" stroke="#53BDEB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M5 5.5L9 9.5L15 1.5" stroke="#53BDEB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

function TestimonialCard({ t }) {
  return (
    <div style={{ borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.13)', background: 'white', border: '1px solid #d1d5db', height: '100%', display: 'flex', flexDirection: 'column' }}>

      {/* Header WhatsApp */}
      <div style={{ background: 'linear-gradient(to right, #128C7E, #075E54)', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', border: '2px solid rgba(255,255,255,0.25)' }}>
            <img
              src={t.photo}
              alt=""
              style={{ width: '130%', height: '130%', marginLeft: '-15%', marginTop: '-15%', objectFit: 'cover', filter: 'blur(4px)' }}
            />
          </div>
          <span style={{ position: 'absolute', bottom: 1, right: 1, width: 9, height: 9, borderRadius: '50%', background: '#25D366', border: '2px solid #075E54' }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ color: 'white', fontWeight: 700, fontSize: 14 }}>{t.name.split(' ')[0]} ClimaPro</div>
          <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }}>online</div>
        </div>
        <div style={{ display: 'flex', gap: 18 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z"/></svg>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.63A2 2 0 012 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 8.91a16 16 0 006.18 6.18l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="rgba(255,255,255,0.75)"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
        </div>
      </div>

      {/* Área do chat */}
      <div style={{ background: '#ece5dd', backgroundImage: WA_BG, padding: '12px 10px', flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>

        {/* HOJE */}
        <div style={{ textAlign: 'center', marginBottom: 4 }}>
          <span style={{ background: 'rgba(255,255,255,0.82)', borderRadius: 6, padding: '3px 10px', fontSize: 10.5, color: '#6b7280', fontWeight: 500 }}>HOJE</span>
        </div>

        {/* Aviso de criptografia */}
        <div style={{ background: '#fef9e3', border: '1px solid #f5e179', borderRadius: 8, padding: '7px 12px', textAlign: 'center', fontSize: 10.5, color: '#7c6a00', lineHeight: 1.5, marginBottom: 4 }}>
          🔒 As mensagens e chamadas desta conversa estão agora seguras com criptografia de ponta-a-ponta.
        </div>

        {/* Mensagens */}
        {t.messages.map((msg, i) => {
          const isCustomer = msg.from === 'customer'
          return (
            <div key={i} style={{ display: 'flex', justifyContent: isCustomer ? 'flex-start' : 'flex-end' }}>
              <div style={{
                background: isCustomer ? 'white' : '#dcf8c6',
                borderRadius: isCustomer ? '0 10px 10px 10px' : '10px 0 10px 10px',
                padding: '7px 9px 5px',
                maxWidth: '82%',
                position: 'relative',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
              }}>
                {isCustomer && (
                  <div style={{ position: 'absolute', top: 0, left: -7, width: 0, height: 0, borderTop: '7px solid white', borderLeft: '7px solid transparent' }} />
                )}
                {!isCustomer && (
                  <div style={{ position: 'absolute', top: 0, right: -7, width: 0, height: 0, borderTop: '7px solid #dcf8c6', borderRight: '7px solid transparent' }} />
                )}
                <p style={{ margin: 0, fontSize: 12.5, color: '#111827', lineHeight: 1.5 }}>{msg.text}</p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 3, marginTop: 2 }}>
                  <span style={{ fontSize: 10, color: '#9ca3af' }}>{msg.time}</span>
                  {!isCustomer && DOUBLE_CHECK}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Barra de digitação */}
      <div style={{ background: '#f0f0f0', padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid #d1d5db' }}>
        <span style={{ fontSize: 20, color: '#9ca3af' }}>😊</span>
        <div style={{ flex: 1, background: 'white', borderRadius: 20, padding: '7px 14px', fontSize: 13, color: '#9ca3af' }}>Digite aqui...</div>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#128C7E', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round"/><line x1="12" y1="19" x2="12" y2="23" stroke="white" strokeWidth="2" strokeLinecap="round"/><line x1="8" y1="23" x2="16" y2="23" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>
        </div>
      </div>

      {/* Rodapé com cargo e estrelas */}
      <div style={{ background: 'white', padding: '10px 14px 12px', borderTop: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>{t.role}</div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{t.city}</div>
        </div>
        <div style={{ color: '#fbbf24', fontSize: 14, letterSpacing: 1 }}>★★★★★</div>
      </div>
    </div>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  const planosRef = useRef(null)
  const galleryRef = useRef(null)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768)
  const [activeSlide, setActiveSlide] = useState(0)
  const sliderRef = useRef(null)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  function handleSliderScroll() {
    const el = sliderRef.current
    if (!el) return
    setActiveSlide(Math.round(el.scrollLeft / el.clientWidth))
  }

  function goToSlide(i) {
    const el = sliderRef.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref')
    if (ref) localStorage.setItem('climapro_ref', ref.toUpperCase())

    // Captura fbclid/fbc/fbp/UTMs assim que a Landing (ponto de entrada do tráfego
    // pago) carrega. Refaz a captura após um pequeno delay para pegar o cookie _fbp
    // do Meta Pixel, que é setado de forma assíncrona pelo fbevents.js.
    const tracking = captureTracking()
    const timeout = setTimeout(captureTracking, 1500)

    // Log de visita para "Conversão da Landing" em /admin/analytics — não
    // bloqueante, erro engolido (se a tabela/rede falhar, não afeta a página).
    supabase.from('page_views').insert({
      session_key: getSessionKey(),
      path: window.location.pathname,
      fbclid: tracking.fbclid ?? null,
      utm_source: tracking.utm_source ?? null,
      utm_campaign: tracking.utm_campaign ?? null,
    }).then(() => {}, () => {})

    return () => clearTimeout(timeout)
  }, [])

  function scrollToPlanos() {
    planosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function scrollToGallery() {
    galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const ctaPrincipal = (texto = 'Começar agora') => (
    <button onClick={scrollToPlanos} className="lp-btn lp-pulse">
      {texto} <span aria-hidden="true">→</span>
    </button>
  )

  return (
    <div className="lp" style={{ position: 'fixed', inset: 0, overflowY: 'auto' }}>
      <style>{LP_CSS}</style>

      <WhatsAppFloatButton message="Olá! Vim pelo site do ClimaPro e preciso de ajuda." />

      {/* Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(5,11,24,.78)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: `1px solid ${C.line}` }}>
        <div className="lp-wrap" style={{ height: 62, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/icons/icon-192.webp" alt="ClimaPro" style={{ width: 34, height: 34, borderRadius: 10, boxShadow: '0 0 18px rgba(56,189,248,.45)' }} />
            <span style={{ fontWeight: 900, fontSize: 18, letterSpacing: '-.01em' }}>ClimaPro</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => navigate('/entrar')}
              style={{ background: 'none', border: `1px solid ${C.line}`, color: C.ink, fontWeight: 600, fontSize: 14, padding: '8px 16px', borderRadius: 10, cursor: 'pointer' }}
            >
              Entrar
            </button>
            {!isMobile && (
              <button onClick={scrollToPlanos} className="lp-btn" style={{ fontSize: 14, padding: '8px 16px', borderRadius: 10 }}>
                Começar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: isMobile ? '44px 0 64px' : '80px 0 96px' }}>
        <div className="lp-grid-bg" />
        <div className="lp-orb" style={{ width: 520, height: 520, top: -180, left: -160, background: 'rgba(2,132,199,.35)' }} />
        <div className="lp-orb" style={{ width: 420, height: 420, bottom: -200, right: -120, background: 'rgba(34,211,238,.22)' }} />
        <AnimatedCanvas />

        <div className="lp-wrap" style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 540px', minWidth: 280, maxWidth: 620 }}>
            <span className="lp-badge"><span className="lp-dot" />O calor chegou. Sua agenda vai lotar.</span>

            <h1 style={{ fontSize: 'clamp(38px, 7vw, 66px)', fontWeight: 900, lineHeight: 1.02, letterSpacing: '-.03em', margin: '22px 0 20px' }}>
              Técnico organizado <span className="lp-grad">fatura mais.</span>
            </h1>

            <p style={{ fontSize: isMobile ? 17.5 : 19, color: '#cbd5e1', lineHeight: 1.6, margin: '0 0 30px' }}>
              Mande orçamento em PDF pelo WhatsApp em 1 minuto, receba aviso na hora da próxima limpeza do cliente
              e saiba <strong style={{ color: C.ink }}>exatamente quanto você ganhou no mês</strong>. Tudo no celular.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {ctaPrincipal('Quero começar agora')}
              <button onClick={scrollToGallery} className="lp-btn-ghost">Ver o app por dentro</button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', marginTop: 22, color: '#cbd5e1', fontSize: 14, fontWeight: 500 }}>
              {['Funciona no celular', 'Sem instalar nada', 'Cancele quando quiser'].map(t => (
                <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: C.green, fontWeight: 900 }}>✓</span>{t}
                </span>
              ))}
            </div>
            <p style={{ color: C.mut, fontSize: 13.5, margin: '14px 0 0' }}>
              Planos a partir de <strong style={{ color: C.ink }}>R$ 19,99/mês</strong> no anual (R$ 239,90 de uma vez) ou R$ 39,90 no mensal.
            </p>
          </div>

          {/* Celular com "notificações" flutuando */}
          <div style={{ flex: '1 1 340px', maxWidth: isMobile ? '100%' : 460, display: 'flex', justifyContent: 'center', position: 'relative', minHeight: isMobile ? 470 : 540 }}>
            <PhoneScreenshot src="/landing/screen-inicio.png" alt="Tela inicial do ClimaPro" width={isMobile ? 220 : 250} glow />
            <div className="lp-chip" style={{ top: isMobile ? 40 : 60, left: isMobile ? 0 : 10, animationDelay: '0s' }}>
              <span style={{ fontSize: 18 }}>📄</span><span>Orçamento enviado<small>pelo WhatsApp</small></span>
            </div>
            <div className="lp-chip" style={{ top: isMobile ? 200 : 240, right: isMobile ? 0 : 0, animationDelay: '1.2s' }}>
              <span style={{ fontSize: 18 }}>🔔</span><span>Revisão do cliente<small>daqui a 3 dias</small></span>
            </div>
            <div className="lp-chip" style={{ bottom: isMobile ? 40 : 60, left: isMobile ? 6 : 20, animationDelay: '2.4s', borderColor: 'rgba(34,197,94,.45)' }}>
              <span style={{ fontSize: 18 }}>💰</span><span style={{ color: '#86efac' }}>+ R$ 250,00 recebido<small>Limpeza de split</small></span>
            </div>
          </div>
        </div>
      </section>

      <StatsStrip />

      {/* Antes x Depois */}
      <section className="lp-sec">
        <div className="lp-wrap">
          <h2 className="lp-h2">Ainda trabalha <span style={{ color: C.red }}>assim?</span></h2>
          <p className="lp-sub">Cada orçamento esquecido e cada cliente que não volta é dinheiro que fica na mesa.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
            <div className="lp-card" style={{ padding: 26, borderColor: 'rgba(248,113,113,.28)' }}>
              <p style={{ margin: '0 0 18px', fontWeight: 800, fontSize: 18, color: '#fecaca' }}>📒 No caderno</p>
              {ANTES.map(t => (
                <div key={t} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                  <span className="lp-check" style={{ background: 'rgba(248,113,113,.15)', color: C.red }}>✕</span>
                  <span style={{ fontSize: 15.5, color: '#cbd5e1', lineHeight: 1.45 }}>{t}</span>
                </div>
              ))}
            </div>
            <div className="lp-card" style={{ padding: 26, borderColor: 'rgba(34,211,238,.45)', boxShadow: '0 0 50px rgba(34,211,238,.12)' }}>
              <p style={{ margin: '0 0 18px', fontWeight: 800, fontSize: 18 }}>⚡ <span className="lp-grad">Com o ClimaPro</span></p>
              {DEPOIS.map(t => (
                <div key={t} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                  <span className="lp-check" style={{ background: 'rgba(34,197,94,.16)', color: C.green }}>✓</span>
                  <span style={{ fontSize: 15.5, color: C.ink, lineHeight: 1.45 }}>{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="lp-sec" style={{ background: `linear-gradient(180deg, ${C.bg}, ${C.bg2})` }}>
        <div className="lp-wrap">
          <h2 className="lp-h2">Simples assim. <span className="lp-grad">3 passos.</span></h2>
          <p className="lp-sub">Se você sabe usar o WhatsApp, você sabe usar o ClimaPro.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
            {PASSOS.map((p, i) => (
              <div key={p.titulo} className="lp-card lp-card-hover" style={{ padding: 26 }}>
                <div className="lp-step-n">{i + 1}</div>
                <h3 style={{ fontSize: 19, fontWeight: 800, margin: '18px 0 8px' }}>{p.titulo}</h3>
                <p style={{ color: C.mut, fontSize: 15.5, lineHeight: 1.6, margin: 0 }}>{p.desc}</p>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 36 }}>{ctaPrincipal()}</div>
        </div>
      </section>

      {/* Funcionalidades */}
      <section className="lp-sec">
        <div className="lp-wrap">
          <h2 className="lp-h2">Tudo que você precisa <span className="lp-grad">em campo</span></h2>
          <p className="lp-sub">Feito para a rotina de quem instala, limpa e conserta ar-condicionado.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 16 }}>
            {FEATURES.map(f => (
              <div key={f.title} className="lp-card lp-card-hover" style={{ padding: 22, display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div className="lp-tile">{f.icon}</div>
                <div>
                  <h3 style={{ fontWeight: 800, fontSize: 17, margin: '2px 0 6px' }}>{f.title}</h3>
                  <p style={{ color: C.mut, fontSize: 14.5, lineHeight: 1.55, margin: 0 }}>{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ScreenshotsGallery isMobile={isMobile} galleryRef={galleryRef} />

      {/* Custa menos que um serviço */}
      <section className="lp-sec">
        <div className="lp-wrap">
          <div className="lp-card" style={{ padding: isMobile ? '34px 22px' : '48px 44px', position: 'relative', overflow: 'hidden', borderColor: 'rgba(34,211,238,.4)' }}>
            <div className="lp-orb" style={{ width: 380, height: 380, top: -160, right: -120, background: 'rgba(34,211,238,.18)' }} />
            <div style={{ position: 'relative', display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div style={{ flex: '1 1 380px' }}>
                <h2 style={{ fontSize: 'clamp(28px, 4.4vw, 42px)', lineHeight: 1.1, fontWeight: 900, letterSpacing: '-.02em', margin: '0 0 14px' }}>
                  Custa menos que <span className="lp-grad">1 limpeza</span> por mês.
                </h2>
                <p style={{ color: '#cbd5e1', fontSize: 17, lineHeight: 1.65, margin: 0 }}>
                  Um serviço típico registrado no ClimaPro é de <strong style={{ color: C.ink }}>R$ 400</strong>.
                  O plano mensal custa <strong style={{ color: C.ink }}>R$ 39,90</strong>.
                  Se o lembrete trouxer de volta <strong style={{ color: C.ink }}>um único cliente</strong> pra revisão, o app já se pagou.
                </p>
              </div>
              <div style={{ flex: '0 0 auto', display: 'flex', gap: 12, alignItems: 'stretch', flexWrap: 'wrap' }}>
                <div className="lp-card" style={{ padding: '18px 22px', textAlign: 'center', minWidth: 140 }}>
                  <div style={{ color: C.mut, fontSize: 13, fontWeight: 600 }}>1 serviço</div>
                  <div style={{ fontSize: 30, fontWeight: 900, color: '#86efac', marginTop: 4 }}>R$ 400</div>
                </div>
                <div className="lp-card" style={{ padding: '18px 22px', textAlign: 'center', minWidth: 140 }}>
                  <div style={{ color: C.mut, fontSize: 13, fontWeight: 600 }}>ClimaPro / mês</div>
                  <div className="lp-grad" style={{ fontSize: 30, fontWeight: 900, marginTop: 4 }}>R$ 39,90</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials (só aparece com depoimentos reais) */}
      {TESTIMONIALS.length > 0 && (
        <section className="lp-sec">
          <div className="lp-wrap">
            <h2 className="lp-h2">O que os técnicos <span className="lp-grad">dizem</span></h2>
            <p className="lp-sub">Mensagens reais de quem já usa no dia a dia.</p>
            {isMobile ? (
              <div>
                <div
                  ref={sliderRef}
                  onScroll={handleSliderScroll}
                  className="lp-scroll-x"
                  style={{ margin: '0 -22px' }}
                >
                  {TESTIMONIALS.map(t => (
                    <div key={t.name} style={{ flex: '0 0 100%', scrollSnapAlign: 'start', padding: '0 22px' }}>
                      <TestimonialCard t={t} />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 20 }}>
                  {TESTIMONIALS.map((_, i) => (
                    <div key={i} onClick={() => goToSlide(i)} style={{ width: i === activeSlide ? 20 : 6, height: 6, borderRadius: 3, background: i === activeSlide ? C.cyan : '#334155', transition: 'width 0.3s ease', cursor: 'pointer' }} />
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
                {TESTIMONIALS.map(t => <TestimonialCard key={t.name} t={t} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Planos */}
      <section ref={planosRef} className="lp-sec" style={{ background: `linear-gradient(180deg, ${C.bg}, ${C.bg2} 60%, ${C.bg})` }}>
        <div className="lp-wrap" style={{ maxWidth: 940 }}>
          <h2 className="lp-h2">Escolha seu plano e <span className="lp-grad">comece hoje</span></h2>
          <p className="lp-sub">Os dois planos têm tudo liberado. A diferença é só a forma de pagar.</p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, alignItems: 'stretch' }}>
            {/* Anual */}
            <div className="lp-card" style={{ padding: 28, position: 'relative', borderColor: 'rgba(34,211,238,.6)', boxShadow: '0 0 60px rgba(34,211,238,.16)' }}>
              <div style={{ position: 'absolute', top: -14, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #67e8f9, #38bdf8)', color: '#04121f', fontWeight: 900, fontSize: 12, padding: '5px 14px', borderRadius: 100, whiteSpace: 'nowrap', letterSpacing: '.04em' }}>
                MELHOR PREÇO · 50% OFF
              </div>
              <p style={{ fontWeight: 800, fontSize: 20, margin: '4px 0 4px' }}>Plano Anual</p>
              <p style={{ color: C.mut, fontSize: 14, margin: '0 0 18px' }}>Pague uma vez e esqueça o ano inteiro.</p>
              <div>
                <span className="lp-grad" style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-.02em' }}>R$ 19,99</span>
                <span style={{ color: C.mut, fontSize: 15 }}>/mês</span>
              </div>
              <p style={{ color: '#cbd5e1', fontSize: 14, margin: '4px 0 2px' }}>
                Pagamento único de <strong style={{ color: C.ink }}>R$ 239,90</strong> por ano
              </p>
              <p style={{ color: C.mut, fontSize: 13, margin: '0 0 20px' }}>No mensal, o ano sairia R$ 478,80.</p>
              <button onClick={() => navigate('/entrar?modo=cadastro&plano=annual')} className="lp-btn" style={{ width: '100%', marginBottom: 22 }}>
                Quero o plano anual
              </button>
              {BENEFICIOS_PLANO.map(b => (
                <div key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                  <span style={{ color: C.green, fontWeight: 900, fontSize: 15, flexShrink: 0 }}>✓</span>
                  <span style={{ fontSize: 14.5, color: '#cbd5e1', lineHeight: 1.45 }}>{b}</span>
                </div>
              ))}
            </div>

            {/* Mensal */}
            <div className="lp-card" style={{ padding: 28 }}>
              <p style={{ fontWeight: 800, fontSize: 20, margin: '4px 0 4px' }}>Plano Mensal</p>
              <p style={{ color: C.mut, fontSize: 14, margin: '0 0 18px' }}>Pague mês a mês, sem compromisso.</p>
              <div>
                <span style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-.02em' }}>R$ 39,90</span>
                <span style={{ color: C.mut, fontSize: 15 }}>/mês</span>
              </div>
              <p style={{ color: '#cbd5e1', fontSize: 14, margin: '4px 0 2px' }}>Cobrado todo mês no cartão ou Pix</p>
              <p style={{ color: C.mut, fontSize: 13, margin: '0 0 20px' }}>Cancele quando quiser, sem multa.</p>
              <button onClick={() => navigate('/entrar?modo=cadastro&plano=professional')} className="lp-btn-ghost" style={{ width: '100%', marginBottom: 22, borderColor: 'rgba(56,189,248,.5)' }}>
                Quero o plano mensal
              </button>
              {BENEFICIOS_PLANO.map(b => (
                <div key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                  <span style={{ color: C.green, fontWeight: 900, fontSize: 15, flexShrink: 0 }}>✓</span>
                  <span style={{ fontSize: 14.5, color: '#cbd5e1', lineHeight: 1.45 }}>{b}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px 22px', marginTop: 28, color: C.mut, fontSize: 14 }}>
            {['🔒 Pagamento seguro', '⚡ Acesso liberado na hora', '💬 Suporte pelo WhatsApp', '🚫 Cancele quando quiser'].map(t => <span key={t}>{t}</span>)}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="lp-sec">
        <div className="lp-wrap" style={{ maxWidth: 760 }}>
          <h2 className="lp-h2">Perguntas <span className="lp-grad">frequentes</span></h2>
          <p className="lp-sub">Tire suas dúvidas antes de começar.</p>
          {FAQS.map(faq => <FaqItem key={faq.q} q={faq.q} a={faq.a} />)}
        </div>
      </section>

      {/* CTA final */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: isMobile ? '72px 0' : '96px 0', textAlign: 'center', borderTop: `1px solid ${C.line}` }}>
        <div className="lp-grid-bg" />
        <div className="lp-orb" style={{ width: 560, height: 560, left: '50%', top: '50%', transform: 'translate(-50%,-50%)', background: 'rgba(2,132,199,.28)' }} />
        <div className="lp-wrap" style={{ position: 'relative', maxWidth: 760 }}>
          <h2 style={{ fontSize: 'clamp(32px, 5.5vw, 54px)', lineHeight: 1.05, fontWeight: 900, letterSpacing: '-.03em', margin: '0 0 16px' }}>
            O calor chegou.<br /><span className="lp-grad">Vai encarar a temporada no caderno?</span>
          </h2>
          <p style={{ color: '#cbd5e1', fontSize: 18, margin: '0 0 32px' }}>
            Cadastro em 2 minutos. Cancele quando quiser.
          </p>
          {ctaPrincipal('Organizar meus serviços agora')}
        </div>
      </section>

      {/* Footer */}
      <footer style={{ background: '#03070f', padding: '28px 22px 96px', textAlign: 'center', borderTop: `1px solid ${C.line}` }}>
        <p style={{ color: '#64748b', fontSize: 13, margin: '0 0 8px' }}>
          © 2026 ClimaPro — Todos os direitos reservados
        </p>
        <button
          onClick={() => navigate('/privacidade')}
          style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}
        >
          Política de Privacidade
        </button>
        <span style={{ color: '#334155', margin: '0 8px' }}>·</span>
        <a href="mailto:climapro.suporte@gmail.com" style={{ color: '#64748b', fontSize: 13 }}>
          climapro.suporte@gmail.com
        </a>
      </footer>
    </div>
  )
}
