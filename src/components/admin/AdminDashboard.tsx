import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, apiRequest, signIn } from './api';
import type { DashboardData, DemoLeague, DemoUser } from './types';
import type { LiveDashboardData } from './types';
import LiveDashboard from './LiveDashboard';

const sections = [
  { id: 'overview', name: 'Resumen', icon: 'grid', description: 'Una mirada a todo lo que está pasando en Tenka.' },
  { id: 'users', name: 'Usuarios', icon: 'users', description: 'Conoce a las personas que hacen crecer la comunidad.' },
  { id: 'leagues', name: 'Ligas', icon: 'trophy', description: 'Cada liga, cada equipo y cada nueva temporada.' },
  { id: 'usage', name: 'Uso de la app', icon: 'chart', description: 'Cómo vuelve y participa tu comunidad.' },
  { id: 'billing', name: 'Suscripciones', icon: 'card', description: 'Un panorama de los planes y sus renovaciones.' },
  { id: 'system', name: 'Sistema', icon: 'pulse', description: 'Servicios, tiempos de respuesta y trabajo pendiente.' },
  { id: 'catalogs', name: 'Catálogos', icon: 'layers', description: 'La estructura que organiza las competencias.' },
] as const;
type Section = typeof sections[number]['id'];
const number = (n: number) => new Intl.NumberFormat('es-MX').format(n);
const money = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);
const date = (value: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value));
const initials = (name: string) => name.split(' ').slice(0, 2).map(n => n[0]).join('');

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3" /></>,
    trophy: <><path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a5 5 0 0 0 4 5m8-7h4v2a5 5 0 0 1-4 5M12 13v6m-4 2h8" /></>,
    chart: <><path d="M3 3v18h18M7 15l4-5 4 3 6-8" /></>,
    card: <><rect x="2" y="4" width="20" height="16" rx="3" /><path d="M2 9h20M6 15h4" /></>,
    pulse: <path d="M2 12h5l3-8 4 16 3-8h5" />,
    layers: <><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5" /></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    up: <path d="m5 16 7-8 7 8M12 8v13" />,
    search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
    exit: <><path d="M9 4H4v16h5M10 12h12m-5-5 5 5-5 5" /></>,
    menu: <path d="M3 6h18M3 12h18M3 18h18" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6m10-6v6M3 11h18" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>;
}

export function Brand() {
  return <div className="ad-brand"><img src="/assets/icon.png" alt="" width="36" height="36" /><span>tenka<span className="ad-brand-dot">.</span></span><span className="ad-brand-label">CONSOLE</span></div>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`ad-badge ad-badge-${tone}`}><span className="ad-dot" />{children}</span>;
}

export function Metric({ label, value, foot, icon, accent = 'cyan' }: { label: string; value: string; foot: string; icon: string; accent?: string }) {
  return <article className="ad-metric"><div className="ad-metric-top"><span>{label}</span><span className={`ad-metric-icon ${accent}`}><Icon name={icon} /></span></div><strong>{value}</strong><div className="ad-metric-foot">{foot}</div></article>;
}

export function Panel({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`ad-panel ${className}`}><div className="ad-panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}

export function Chart({ points, field, title, color = '#4dd0e1', example = true }: { points: DashboardData['trend']; field: 'registered' | 'active' | 'matches'; title: string; color?: string; example?: boolean }) {
  const id = useId().replace(/:/g, '');
  const max = Math.max(...points.map(p => p[field]), 1);
  const coords = points.map((p, i) => `${48 + i * 700 / Math.max(points.length - 1, 1)},${210 - p[field] * 170 / max}`).join(' ');
  return <div className="ad-chart">
    <svg viewBox="0 0 780 250" role="img" aria-labelledby={`${id}-title`}>
      <title id={`${id}-title`}>{title}. De {points[0]?.[field]} a {points.at(-1)?.[field]}; máximo {max}. {example ? 'Datos de ejemplo.' : 'Datos reales, días UTC.'}</title>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".2" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {[0, 1, 2, 3].map(i => <g key={i}><line x1="48" y1={40 + i * 170 / 3} x2="748" y2={40 + i * 170 / 3} stroke="#293241" strokeDasharray="3 5" /><text x="30" y={44 + i * 170 / 3} textAnchor="end">{Math.round(max * (1 - i / 3))}</text></g>)}
      <polygon points={`48,210 ${coords} 748,210`} fill={`url(#${id})`} />
      <polyline points={coords} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
      {[0, Math.floor((points.length - 1) / 2), points.length - 1].map((index, i) => <text key={i} x={48 + index * 700 / Math.max(points.length - 1, 1)} y="239" textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{points[index] && new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(points[index]!.date))}</text>)}
    </svg>
    <details className="ad-chart-data"><summary>Ver valores de la gráfica</summary><div className="ad-chart-values">{points.map(p => <span key={p.date}>{date(p.date)} <b>{p[field]}</b></span>)}</div></details>
  </div>;
}

type TableRow = { id: string; search: string; category: string; cells: ReactNode[] };
export function DataTable({ title, columns, rows, categories, placeholder = 'Buscar…', example = true }: { title: string; columns: string[]; rows: TableRow[]; categories?: string[]; placeholder?: string; example?: boolean }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todas');
  const [page, setPage] = useState(1);
  const filtered = rows.filter(row => row.search.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')) && (category === 'Todas' || row.category === category));
  const pages = Math.max(1, Math.ceil(filtered.length / 8));
  const current = Math.min(page, pages);
  return <div>
    <div className="ad-table-tools"><label className="ad-search"><Icon name="search" /><span className="ad-sr">Buscar en {title}</span><input type="search" placeholder={placeholder} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>{categories && <label><span className="ad-sr">Filtrar {title}</span><select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option>Todas</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>}</div>
    <div className="ad-table-wrap" tabIndex={0} role="region" aria-label={title}><table><caption className="ad-sr">{title}{example ? ' — datos de ejemplo' : ''}</caption><thead><tr>{columns.map(col => <th scope="col" key={col}>{col}</th>)}</tr></thead><tbody>{filtered.slice((current - 1) * 8, current * 8).map(row => <tr key={row.id}>{row.cells.map((cell, i) => i === 0 ? <th scope="row" key={i}>{cell}</th> : <td key={i}>{cell}</td>)}</tr>)}</tbody></table>{filtered.length === 0 && <div className="ad-empty"><Icon name="search" size={30} /><h3>Sin coincidencias</h3><p>Prueba otro nombre o cambia los filtros.</p></div>}</div>
    <div className="ad-pagination"><span aria-live="polite">{filtered.length === 0 ? '0 resultados' : `${(current - 1) * 8 + 1}–${Math.min(current * 8, filtered.length)} de ${filtered.length} resultados`}</span><div><button disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Página anterior">←</button><span>{current} / {pages}</span><button disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Página siguiente">→</button></div></div>
  </div>;
}

function Detail({ detail, data, close }: { detail: DemoUser | DemoLeague | null; data: DashboardData; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => { if (detail) ref.current?.showModal(); else ref.current?.close(); }, [detail]);
  const isUser = detail && 'email' in detail;
  const user = isUser ? detail as DemoUser : null;
  const league = detail && !isUser ? detail as DemoLeague : null;
  const associated = user ? data.leagues.filter(l => l.ownerId === user.id) : [];
  return <dialog ref={ref} className="ad-dialog" aria-labelledby={headingId} onClose={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="ad-dialog-inner">{detail && <><div className="ad-dialog-top"><span className="ad-eyebrow">{isUser ? 'FICHA DE USUARIO' : 'FICHA DE LIGA'}</span><button className="ad-icon-button" onClick={close} aria-label="Cerrar ficha"><Icon name="close" /></button></div><div className="ad-detail-avatar">{initials(detail.name)}</div><h2 id={headingId}>{detail.name}</h2><p className="ad-muted">{detail.city}</p><Badge tone="amber">Datos de ejemplo · Solo lectura</Badge>
    <dl className="ad-definition">{(user ? [['Correo', user.email], ['Rol', user.role === 'LIGA' ? 'Organizador' : 'Capitán'], ['Registro', date(user.createdAt)], ['Última actividad', date(user.lastActiveAt)], ['Ligas propias', String(associated.length)], ['Equipos propios', user.role === 'CAPITAN' ? '1' : '0']] : league ? [['Organizador', data.users.find(u => u.id === league.ownerId)?.name || '—'], ['Estado', league.state], ['Plan', league.plan], ['Divisiones', String(league.divisions)], ['Equipos', String(league.teams)], ['Jugadores', number(league.players)], ['Partidos', number(league.matches)], ['Creación', date(league.createdAt)]] : []).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    {associated.length > 0 && <div className="ad-detail-related"><h3>Ligas asociadas</h3>{associated.map(l => <p key={l.id}><Icon name="trophy" />{l.name}<span>{l.divisions} divisiones</span></p>)}</div>}<p className="ad-detail-note">Información ficticia para explorar el diseño del panel.</p></>}</div>
  </dialog>;
}

function Dashboard({ data, signOut, busy, preview = false }: { data: DashboardData; signOut: () => void; busy: boolean; preview?: boolean }) {
  const [section, setSection] = useState<Section>('overview');
  const [period, setPeriod] = useState(30);
  const [menuOpen, setMenuOpen] = useState(false);
  const [detail, setDetail] = useState<DemoUser | DemoLeague | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = sections.find(s => s.id === section)!;
  const points = data.trend.slice(-period);
  const cutoff = Date.parse(data.snapshotAt) - period * 86_400_000;
  const newUsers = data.users.filter(u => Date.parse(u.createdAt) > cutoff).length;
  const total = (field: 'teams' | 'players' | 'matches' | 'divisions') => data.leagues.reduce((sum, l) => sum + l[field], 0);
  const paid = data.subscriptions.filter(s => s.plan === 'Plan 1');
  const navigate = (value: Section) => { setSection(value); setMenuOpen(false); requestAnimationFrame(() => heading.current?.focus()); };
  const personCell = (user: DemoUser) => <button className="ad-person" onClick={() => setDetail(user)}><span className="ad-avatar">{initials(user.name)}</span><span><b>{user.name}</b><small>{user.email}</small></span></button>;
  const leagueCell = (league: DemoLeague) => <button className="ad-person" onClick={() => setDetail(league)}><span className="ad-avatar ad-avatar-league"><Icon name="trophy" size={18} /></span><span><b>{league.name}</b><small>{league.city}</small></span></button>;
  const userRows = data.users.map(u => ({ id: u.id, search: `${u.name} ${u.email} ${u.city}`, category: u.role === 'LIGA' ? 'Organizador' : 'Capitán', cells: [personCell(u), <Badge tone={u.role === 'LIGA' ? 'purple' : 'neutral'}>{u.role === 'LIGA' ? 'Organizador' : 'Capitán'}</Badge>, u.city, date(u.createdAt), date(u.lastActiveAt)] }));
  const leagueRows = data.leagues.map(l => ({ id: l.id, search: `${l.name} ${l.city} ${data.users.find(u => u.id === l.ownerId)?.name}`, category: l.state, cells: [leagueCell(l), data.users.find(u => u.id === l.ownerId)?.name, <Badge tone={l.state === 'En curso' ? 'green' : l.state === 'Borrador' ? 'neutral' : 'cyan'}>{l.state}</Badge>, l.divisions, l.teams, <Badge tone={l.plan === 'Plan 1' ? 'purple' : 'neutral'}>{l.plan}</Badge>] }));
  return <div className="ad-shell">
    <a href="#admin-main" className="ad-skip">Saltar al contenido</a>
    <aside className={`ad-sidebar ${menuOpen ? 'ad-sidebar-open' : ''}`}>
      <Brand /><p className="ad-nav-label">ESPACIO DE TRABAJO</p>
      <nav aria-label="Secciones del panel">{sections.map(s => <button key={s.id} onClick={() => navigate(s.id)} aria-current={section === s.id ? 'page' : undefined}><Icon name={s.icon} /><span>{s.name}</span>{s.id === 'system' && <span className="ad-nav-count">2</span>}</button>)}</nav>
      <div className="ad-sidebar-bottom"><div className="ad-private"><Icon name={preview ? 'grid' : 'lock'} size={17} /><div><b>{preview ? 'Vista previa local' : 'Espacio privado'}</b><p>{preview ? 'Sin sesión · Datos de ejemplo' : 'Acceso personal · Solo lectura'}</p></div></div><div className="ad-account"><span className="ad-avatar">{initials(data.viewer.name)}</span><div><b>{data.viewer.name}</b><small>{data.viewer.email}</small></div>{!preview && <button className="ad-icon-button" onClick={signOut} disabled={busy} aria-label="Cerrar sesión"><Icon name="exit" size={18} /></button>}</div></div>
    </aside>
    <div className="ad-workspace"><header className="ad-topbar"><div><button className="ad-icon-button ad-mobile-menu" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button><span>Administración</span><span className="ad-breadcrumb">/</span><b>{active.name}</b></div><div><Badge tone="amber">Datos de ejemplo</Badge><span className="ad-top-avatar">{initials(data.viewer.name)}</span></div></header>
    <main id="admin-main" className="ad-main"><div className="ad-page-heading"><div><div className="ad-eyebrow">TENKA / VISIÓN INTERNA</div><h1 ref={heading} tabIndex={-1}>{section === 'overview' ? 'Todo empieza con una liga.' : active.name}</h1><p>{active.description}</p></div>{(section === 'overview' || section === 'usage') && <label className="ad-period"><Icon name="calendar" size={17} /><span className="ad-sr">Período de las gráficas</span><select value={period} onChange={e => setPeriod(Number(e.target.value))}><option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option></select></label>}</div>
    <div className="ad-demo-note"><span><span className="ad-demo-spark">✦</span> <b>{preview ? 'Vista previa · Datos de ejemplo' : 'Vista de diseño'}</b><span className="ad-demo-note-copy"> · Información ficticia para explorar el panel.</span></span><span>Corte demo: {date(data.snapshotAt)}</span></div>
    {section === 'overview' && <>
      <div className="ad-metrics"><Metric label="Usuarios registrados" value={number(data.users.length)} foot={`+${newUsers} registros en ${period} días`} icon="users" /><Metric label="Ligas en la comunidad" value={number(data.leagues.length)} foot={`${data.leagues.filter(l => l.state === 'En curso').length} con competencia en curso`} icon="trophy" accent="purple" /><Metric label="Partidos registrados" value={number(total('matches'))} foot={`${total('teams')} equipos conectados`} icon="chart" accent="green" /><Metric label="Suscripciones Plan 1" value={String(paid.length)} foot={`${money(paid.reduce((sum, s) => sum + s.monthlyAmount, 0))} MXN · MRR estimado demo`} icon="card" accent="amber" /></div>
      <div className="ad-chart-grid"><Panel title="Una comunidad que crece" subtitle={`Usuarios registrados acumulados · ${period} días`} action={<span className="ad-legend"><i />Usuarios</span>}><Chart points={points} field="registered" title="Usuarios registrados acumulados" /></Panel><Panel title="De la cancha a Tenka" subtitle="La comunidad en números" className="ad-community"><div className="ad-orbit"><Icon name="trophy" size={34} /><strong>{number(total('players'))}</strong><span>jugadores en plantillas</span></div><div className="ad-community-stats"><div><strong>{total('teams')}</strong><span>Equipos</span></div><div><strong>{total('divisions')}</strong><span>Divisiones</span></div><div><strong>4</strong><span>Ciudades</span></div></div></Panel></div>
      <div className="ad-bottom-grid"><Panel title="Ligas de la comunidad" subtitle="Una selección del espacio de ejemplo" action={<button className="ad-text-button" onClick={() => navigate('leagues')}>Ver todas <Icon name="arrow" size={16} /></button>}><div className="ad-league-list">{data.leagues.slice(0, 4).map(l => <div key={l.id}>{leagueCell(l)}<div><b>{l.teams} equipos</b><Badge tone={l.state === 'En curso' ? 'green' : 'cyan'}>{l.state}</Badge></div></div>)}</div></Panel><Panel title="Pulso de la plataforma" subtitle="Estado simulado de los servicios" action={<button className="ad-text-button" onClick={() => navigate('system')}>Ver <Icon name="arrow" size={16} /></button>}><div className="ad-service-list">{data.services.map(s => <div key={s.name}><span className={`ad-service-dot ${s.status === 'Atención' ? 'amber' : ''}`} /><b>{s.name}</b><span>{s.status}</span></div>)}</div><div className="ad-inline-note">2 notificaciones pendientes de revisión</div></Panel></div>
    </>}
    {section === 'users' && <><div className="ad-metrics ad-metrics-three"><Metric label="Usuarios" value={String(data.users.length)} foot="Cuentas en el conjunto de ejemplo" icon="users" /><Metric label="Organizadores" value={String(data.users.filter(u => u.role === 'LIGA').length)} foot="Cuentas con rol de liga" icon="trophy" accent="purple" /><Metric label="Capitanes" value={String(data.users.filter(u => u.role === 'CAPITAN').length)} foot="Cuentas con rol de capitán" icon="users" accent="green" /></div><Panel title="Directorio de usuarios" subtitle="Selecciona un nombre para consultar su ficha."><DataTable title="Usuarios" columns={['Usuario', 'Rol', 'Ciudad', 'Registro', 'Última actividad']} rows={userRows} categories={['Organizador', 'Capitán']} placeholder="Buscar nombre, correo o ciudad" /></Panel></>}
    {section === 'leagues' && <><div className="ad-metrics ad-metrics-three"><Metric label="Ligas" value={String(data.leagues.length)} foot="Todos los estados incluidos" icon="trophy" /><Metric label="Equipos inscritos" value={number(total('teams'))} foot="Inscripciones dentro de las ligas demo" icon="users" accent="purple" /><Metric label="Divisiones" value={number(total('divisions'))} foot="Competencias en la comunidad" icon="layers" accent="green" /></div><Panel title="Directorio de ligas" subtitle="Selecciona una liga para ver su estructura y organizador."><DataTable title="Ligas" columns={['Liga', 'Organizador', 'Estado', 'Divisiones', 'Equipos', 'Plan']} rows={leagueRows} categories={['En curso', 'Abierta', 'Finalizada', 'Borrador']} placeholder="Buscar liga, organizador o ciudad" /></Panel></>}
    {section === 'usage' && <><div className="ad-metrics"><Metric label="Activos diarios · DAU" value={String(data.usage.daily)} foot="Usuarios únicos · último día demo" icon="pulse" /><Metric label="Activos semanales · WAU" value={String(data.usage.weekly)} foot="Usuarios únicos · últimos 7 días demo" icon="users" accent="purple" /><Metric label="Activos mensuales · MAU" value={String(data.usage.monthly)} foot="Usuarios únicos · últimos 30 días demo" icon="calendar" accent="green" /><Metric label="Frecuencia · DAU / MAU" value={`${Math.round(data.usage.daily / data.usage.monthly * 100)}%`} foot="Relación entre actividad diaria y mensual" icon="chart" accent="amber" /></div><Panel title="Volver también es participar" subtitle={`Usuarios activos por día · ${period} días`}><Chart points={points} field="active" title="Usuarios activos diarios" color="#a78bfa" /></Panel><div className="ad-bottom-grid"><Panel title="Retención por semana" subtitle="Cohorte de ejemplo · usuarios que regresan"><div className="ad-bars">{data.usage.retention.map((value, i) => <div key={i}><span>Semana {i}</span><div><i style={{ width: `${value}%` }} /></div><b>{value}%</b></div>)}</div></Panel><Panel title="Plataformas" subtitle="Distribución de usuarios del conjunto demo"><div className="ad-bars">{data.usage.platforms.map(p => <div key={p.name}><span>{p.name}</span><div><i style={{ width: `${p.value / data.users.length * 100}%` }} /></div><b>{p.value}</b></div>)}</div><p className="ad-explainer">La actividad y la retención son simuladas. La medición real se conectará en una siguiente etapa.</p></Panel></div></>}
    {section === 'billing' && <><div className="ad-metrics ad-metrics-three"><Metric label="MRR estimado · demo" value={money(paid.reduce((sum, s) => sum + s.monthlyAmount, 0))} foot="MXN · tarifa nominal, antes de comisiones" icon="card" /><Metric label="Plan 1" value={String(paid.length)} foot="$500 MXN / mes por cuenta" icon="trophy" accent="purple" /><Metric label="Cuentas gratis" value={String(data.subscriptions.length - paid.length)} foot="Sin cobro recurrente" icon="users" accent="green" /></div><Panel title="Planes y renovaciones" subtitle="Importes simulados: no representan cobros ni ingresos confirmados."><DataTable title="Suscripciones" columns={['Cuenta', 'Liga', 'Plan', 'Estado', 'Mensualidad', 'Próxima fecha']} categories={['Gratis', 'Plan 1']} placeholder="Buscar cuenta o liga" rows={data.subscriptions.map(s => { const u = data.users.find(u => u.id === s.userId)!; const l = data.leagues.find(l => l.id === s.leagueId)!; return { id: s.id, category: s.plan, search: `${u.name} ${u.email} ${l.name}`, cells: [personCell(u), l.name, <Badge tone={s.plan === 'Plan 1' ? 'purple' : 'neutral'}>{s.plan}</Badge>, <Badge tone={s.status === 'Activa' ? 'green' : s.status === 'No renueva' ? 'amber' : 'neutral'}>{s.status}</Badge>, `${money(s.monthlyAmount)} MXN`, s.renewsAt ? date(s.renewsAt) : '—'] }; })} /></Panel></>}
    {section === 'system' && <><div className="ad-metrics ad-metrics-three"><Metric label="Servicios disponibles" value="4 / 4" foot="Estado simulado · no es un monitor en vivo" icon="pulse" accent="green" /><Metric label="Trabajos pendientes" value={String(data.queues.reduce((s, q) => s + q.pending, 0))} foot="Total en las colas de ejemplo" icon="layers" /><Metric label="Requieren revisión" value={String(data.queues.reduce((s, q) => s + q.failed, 0))} foot="Fallos simulados de procesamiento" icon="pulse" accent="amber" /></div><div className="ad-services-grid">{data.services.map(s => <article className="ad-panel ad-service-card" key={s.name}><div><span className="ad-metric-icon cyan"><Icon name="pulse" /></span><Badge tone={s.status === 'Operativo' ? 'green' : 'amber'}>{s.status}</Badge></div><h2>{s.name}</h2><p>{s.detail}</p><footer><span>Latencia de ejemplo</span><b>{s.latency}</b></footer></article>)}</div><Panel title="Colas de trabajo" subtitle="Información simulada · vista de consulta"><DataTable title="Colas" columns={['Cola', 'Pendientes', 'Fallidos', 'Estado']} rows={data.queues.map((q, i) => ({ id: String(i), search: q.name, category: '', cells: [q.name, q.pending, q.failed, <Badge tone={q.failed ? 'amber' : 'green'}>{q.failed ? 'Revisar' : 'Sin incidentes'}</Badge>] }))} /></Panel></>}
    {section === 'catalogs' && <Panel title="Catálogos de la aplicación" subtitle="Valores ilustrativos. Los códigos de estado son identidades estables de la lógica de negocio."><DataTable title="Catálogos" columns={['Nombre', 'Grupo', 'Código', 'Descripción']} rows={data.catalogs.map(c => ({ id: c.id, search: `${c.name} ${c.code} ${c.description}`, category: c.group, cells: [c.name, <Badge>{c.group}</Badge>, <code>{c.code}</code>, c.description] }))} categories={['Categorías', 'Modalidades', 'Estados']} placeholder="Buscar nombre o código" /></Panel>}
    <footer className="ad-footer"><span>Tenka Console <span>·</span> Hecho para ver el juego completo.</span><span><Icon name="lock" size={13} /> Solo lectura · Datos de ejemplo</span></footer>
    </main></div><Detail detail={detail} data={data} close={() => setDetail(null)} />
  </div>;
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [liveData, setLiveData] = useState<LiveDashboardData | null>(null);
  const [status, setStatus] = useState<'loading' | 'login' | 'denied' | 'error' | 'ready'>('loading');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setStatus('loading'); setData(null); setLiveData(null); setError('');
    try {
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1') {
        const { previewData } = await import('./previewData');
        if (id !== requestId.current) return;
        setData(previewData); setStatus('ready');
        return;
      }
      const result = await apiRequest<{ success: boolean; data: LiveDashboardData }>('/api/admin/dashboard', undefined, controller.signal);
      if (id !== requestId.current) return;
      if (!result.success || result.data?.mode !== 'live' || !result.data.totals) throw new Error('La respuesta del panel no es válida.');
      setLiveData(result.data); setStatus('ready');
    } catch (e) {
      if (id !== requestId.current) return;
      if (e instanceof ApiError && e.status === 401) {
        setStatus('login');
        if (new URLSearchParams(window.location.search).has('authError')) setError('No se completó el acceso con Google. Intenta nuevamente.');
      } else if (e instanceof ApiError && e.status === 403) setStatus('denied');
      else { setStatus('error'); setError('No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.'); }
    }
  }, []);
  useEffect(() => {
    void load();
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1') return () => { ++requestId.current; activeRequest.current?.abort(); };
    // Recheck when returning to this tab; nothing sensitive is persisted in browser storage.
    const onVisibility = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { ++requestId.current; activeRequest.current?.abort(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [load]);
  async function login() {
    setBusy(true); setError('');
    try { await signIn(); } catch { setError('No se pudo iniciar Google. Verifica la conexión y la configuración del servidor.'); setBusy(false); }
  }
  async function logout() {
    activeRequest.current?.abort();
    ++requestId.current; setData(null); setLiveData(null); setStatus('loading'); setBusy(true); setError('');
    try {
      await apiRequest('/api/auth/sign-out', {});
      window.history.replaceState(null, '', '/admin');
      setStatus('login');
    } catch { setStatus('error'); setError('No pudimos cerrar la sesión en el servidor. Intenta nuevamente.'); }
    finally { setBusy(false); }
  }
  if (liveData && status === 'ready') return <LiveDashboard data={liveData} signOut={() => void logout()} busy={busy} refresh={() => void load()} accessLost={() => void load()} />;
  if (data && status === 'ready') return <Dashboard data={data} signOut={() => void logout()} busy={busy} preview />;
  return <div className="ad-auth"><div className="ad-auth-brand"><Brand /></div><main className="ad-auth-layout"><section className="ad-auth-story"><span className="ad-eyebrow">EL OTRO LADO DEL JUEGO</span><h1>Una comunidad.<br />Todo el panorama<span>.</span></h1><p>El espacio para entender cómo crece Tenka, desde la primera liga hasta el próximo gran partido.</p><div className="ad-auth-art" aria-hidden="true"><div className="ad-pitch"><div /><span /><i /></div><span className="ad-art-label">LA COMUNIDAD, EN PERSPECTIVA</span></div></section><section className="ad-auth-card" aria-busy={status === 'loading' || busy}><div className="ad-auth-lock"><Icon name="lock" size={25} /></div><span className="ad-eyebrow">TENKA CONSOLE</span><h2>{status === 'loading' ? 'Comprobando tu acceso' : status === 'denied' ? 'Este espacio es privado' : status === 'error' ? 'No pudimos conectar' : 'Bienvenido a tu espacio'}</h2><p>{status === 'loading' ? 'Estamos verificando tu sesión de forma segura.' : status === 'denied' ? 'La cuenta actual no está autorizada para consultar el panel. Cambia a la cuenta de Google autorizada.' : status === 'error' ? 'El panel necesita una conexión con el backend para validar tu acceso.' : 'Inicia sesión con tu cuenta de Google autorizada para entrar al panel de administración.'}</p>{error && <div className="ad-auth-error" role="alert">{error}</div>}
    {status === 'loading' ? <div className="ad-loading" role="status"><span />Verificando sesión…</div> : status === 'denied' ? <button className="ad-primary" onClick={() => void logout()} disabled={busy}>Cerrar sesión y cambiar cuenta <Icon name="arrow" size={18} /></button> : status === 'error' ? <div className="ad-auth-actions"><button className="ad-primary" onClick={() => void load()} disabled={busy}>Reintentar conexión <Icon name="arrow" size={18} /></button><button className="ad-text-button" onClick={() => void logout()} disabled={busy}>Reintentar cierre de sesión</button></div> : <button className="ad-google" onClick={() => void login()} disabled={busy}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.8 3-4.3 3-7.5Z" /><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4L15.4 17c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" /><path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.6V7.6H3.1a10 10 0 0 0 0 8.8l3.3-2.6Z" /><path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.6l3.3 2.6C7.2 7.9 9.4 6.1 12 6.1Z" /></svg>{busy ? 'Conectando con Google…' : 'Continuar con Google'}<Icon name="arrow" size={17} /></button>}
    <div className="ad-auth-foot"><Icon name="lock" size={14} /><span>Acceso restringido · Sesión segura</span></div></section></main><footer className="ad-auth-footer"><span>© {new Date().getFullYear()} Tenka</span><span>Panel privado de administración</span></footer></div>;
}
