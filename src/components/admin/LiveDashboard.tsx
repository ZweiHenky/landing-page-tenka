import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError, apiRequest } from './api';
import { Badge, Brand, Chart, DataTable, Icon, Metric, Panel } from './AdminDashboard';
import type { LeagueRecord, LiveDashboardData, Page, SubscriptionRecord, UserRecord } from './types';

const sections = [
  { id: 'overview', name: 'Resumen', icon: 'grid', description: 'La comunidad de Tenka, con datos de la plataforma.' },
  { id: 'users', name: 'Usuarios', icon: 'users', description: 'Cuentas registradas y sus recursos propios.' },
  { id: 'leagues', name: 'Ligas', icon: 'trophy', description: 'Organizadores, divisiones y participación en cada liga.' },
  { id: 'usage', name: 'Uso de la app', icon: 'chart', description: 'Registros y partidos creados en el período.' },
  { id: 'billing', name: 'Suscripciones', icon: 'card', description: 'Cobertura verificada de las cuentas organizadoras.' },
  { id: 'system', name: 'Sistema', icon: 'pulse', description: 'Consulta de las colas operativas persistidas.' },
  { id: 'catalogs', name: 'Catálogos', icon: 'layers', description: 'Valores reales que organizan las competencias.' },
] as const;
const number = (n: number) => new Intl.NumberFormat('es-MX').format(n);
const date = (value: string) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value));
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join('');
const roles: Record<string, string> = { LIGA: 'Organizador', CAPITAN: 'Capitán', ADMINISTRADOR: 'Administrador' };
type DetailRecord = { kind: 'user'; value: UserRecord } | { kind: 'league'; value: LeagueRecord };
type Option = { value: string; label: string };

function RemoteTable<T>({ directory, title, columns, categories = [], cells, accessLost }: {
  directory: 'users' | 'leagues' | 'subscriptions'; title: string; columns: string[]; categories?: Option[];
  cells: (record: T) => ReactNode[]; accessLost: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todas');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Page<T & { id: string }> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setResult(null);
    const timer = window.setTimeout(async () => {
      try {
        const query = new URLSearchParams({ search, category, page: String(page) });
        const response = await apiRequest<{ success: boolean; data: Page<T & { id: string }> }>(`/api/admin/dashboard/${directory}?${query}`, undefined, controller.signal);
        if (controller.signal.aborted) return;
        if (!response.success || !Array.isArray(response.data?.items)) throw new Error('Respuesta no válida');
        const lastPage = Math.max(1, Math.ceil(response.data.total / response.data.pageSize));
        if (page > lastPage) { setPage(lastPage); return; }
        setResult(response.data);
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof ApiError && [401, 403].includes(e.status)) { accessLost(); return; }
        setError('No pudimos cargar esta lista. Intenta nuevamente.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [directory, search, category, page, retry, accessLost]);
  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  return <div aria-busy={loading}>
    <div className="ad-table-tools"><label className="ad-search"><Icon name="search" /><span className="ad-sr">Buscar en {title}</span><input type="search" maxLength={100} placeholder={directory === 'leagues' ? 'Buscar liga, organizador o ubicación' : 'Buscar nombre o correo'} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>{categories.length > 0 && <label><span className="ad-sr">Filtrar {title}</span><select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option>Todas</option>{categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>}</div>
    {loading ? <div className="ad-loading" role="status"><span />Cargando {title.toLowerCase()}…</div> : error ? <div className="ad-empty" role="alert"><p>{error}</p><button className="ad-text-button" onClick={() => setRetry(n => n + 1)}>Reintentar</button></div> : <>
      <div className="ad-table-wrap" tabIndex={0} role="region" aria-label={title}><table><caption className="ad-sr">{title} — consulta de datos reales</caption><thead><tr>{columns.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead><tbody>{result?.items.map(item => <tr key={item.id}>{cells(item).map((cell, i) => i === 0 ? <th scope="row" key={i}>{cell}</th> : <td key={i}>{cell}</td>)}</tr>)}</tbody></table>{result?.items.length === 0 && <div className="ad-empty"><Icon name="search" size={30} /><h3>Sin resultados</h3><p>No hay registros que coincidan con esta búsqueda.</p></div>}</div>
      <div className="ad-pagination"><span aria-live="polite">{result?.total ? `${(page - 1) * result.pageSize + 1}–${Math.min(page * result.pageSize, result.total)} de ${number(result.total)} resultados` : '0 resultados'}</span><div><button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Página anterior">←</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(p => p + 1)} aria-label="Página siguiente">→</button></div></div>
    </>}
  </div>;
}

function RecordDetail({ detail, close }: { detail: DetailRecord | null; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => { if (detail) ref.current?.showModal(); else ref.current?.close(); }, [detail]);
  const user = detail?.kind === 'user' ? detail.value : null;
  const league = detail?.kind === 'league' ? detail.value : null;
  const fields = user ? [['Correo', user.email], ['Rol', roles[user.role] || user.role], ['Registro', date(user.createdAt)], ['Ligas propias', number(user.leagues)], ['Equipos propios', number(user.teams)]]
    : league ? [['Organizador', league.ownerName], ['Ubicación', league.city], ['Cobertura', league.plan], ['Divisiones', number(league.divisions)], ['Equipos únicos inscritos', number(league.teams)], ['Jugadores únicos inscritos', number(league.players)], ['Partidos', number(league.matches)], ['Creación', date(league.createdAt)]] : [];
  return <dialog ref={ref} className="ad-dialog" aria-labelledby={headingId} onClose={close} onClick={e => { if (e.target === e.currentTarget) close(); }}><div className="ad-dialog-inner">{detail && <>
    <div className="ad-dialog-top"><span className="ad-eyebrow">{user ? 'FICHA DE USUARIO' : 'FICHA DE LIGA'}</span><button className="ad-icon-button" onClick={close} aria-label="Cerrar ficha"><Icon name="close" /></button></div><div className="ad-detail-avatar">{initials(detail.value.name)}</div><h2 id={headingId}>{detail.value.name}</h2><Badge tone="cyan">Datos reales · Solo lectura</Badge>
    <dl className="ad-definition">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {league && <div className="ad-detail-related"><h3>Divisiones y estados</h3>{league.divisionDetails.length ? league.divisionDetails.map(d => <p key={d.id}><Icon name="layers" />{d.name}<span>{d.state}</span></p>) : <p>Esta liga todavía no tiene divisiones.</p>}</div>}
  </>}</div></dialog>;
}

export default function LiveDashboard({ data, signOut, busy, refresh, accessLost }: {
  data: LiveDashboardData; signOut: () => void; busy: boolean; refresh: () => void; accessLost: () => void;
}) {
  const [section, setSection] = useState<typeof sections[number]['id']>('overview');
  const [period, setPeriod] = useState(30);
  const [menuOpen, setMenuOpen] = useState(false);
  const [detail, setDetail] = useState<DetailRecord | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = sections.find(s => s.id === section)!;
  const t = data.totals;
  const points = data.trend.slice(-period);
  const chartPoints = points.map(p => ({ ...p, active: 0 }));
  const newUsers = points.reduce((sum, p) => sum + p.newUsers, 0);
  const pending = data.queues.reduce((sum, q) => sum + q.pending, 0);
  const failed = data.queues.reduce((sum, q) => sum + q.failed, 0);
  const platformRows = data.platforms ? [
    { label: 'Solo Android', value: data.platforms.androidOnly },
    { label: 'Solo iOS (iPhone/iPad)', value: data.platforms.iosOnly },
    { label: 'Ambas plataformas', value: data.platforms.both },
    { label: 'Sin detectar', value: data.platforms.unknown },
  ] : [];
  function navigate(value: typeof section) { setSection(value); setDetail(null); setMenuOpen(false); requestAnimationFrame(() => heading.current?.focus()); }
  const person = (u: UserRecord) => <button className="ad-person" onClick={() => setDetail({ kind: 'user', value: u })}><span className="ad-avatar">{initials(u.name)}</span><span><b>{u.name}</b><small>{u.email}</small></span></button>;
  return <div className="ad-shell">
    <a href="#admin-main" className="ad-skip">Saltar al contenido</a>
    <aside className={`ad-sidebar ${menuOpen ? 'ad-sidebar-open' : ''}`}><Brand /><p className="ad-nav-label">ESPACIO DE TRABAJO</p><nav aria-label="Secciones del panel">{sections.map(s => <button key={s.id} onClick={() => navigate(s.id)} aria-current={section === s.id ? 'page' : undefined}><Icon name={s.icon} /><span>{s.name}</span>{s.id === 'system' && failed > 0 && <span className="ad-nav-count">{failed}</span>}</button>)}</nav><div className="ad-sidebar-bottom"><div className="ad-private"><Icon name="lock" size={17} /><div><b>Espacio privado</b><p>Datos reales · Solo lectura</p></div></div><div className="ad-account"><span className="ad-avatar">{initials(data.viewer.name)}</span><div><b>{data.viewer.name}</b><small>{data.viewer.email}</small></div><button className="ad-icon-button" onClick={signOut} disabled={busy} aria-label="Cerrar sesión"><Icon name="exit" size={18} /></button></div></div></aside>
    <div className="ad-workspace"><header className="ad-topbar"><div><button className="ad-icon-button ad-mobile-menu" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button><span>Administración</span><span className="ad-breadcrumb">/</span><b>{active.name}</b></div><div><Badge tone="cyan">{data.environment === 'PRODUCTION' ? 'Producción' : 'Pruebas'}</Badge><button className="ad-text-button" onClick={refresh} disabled={busy}>Actualizar</button></div></header>
    <main id="admin-main" className="ad-main"><div className="ad-page-heading"><div><div className="ad-eyebrow">TENKA / VISIÓN INTERNA</div><h1 ref={heading} tabIndex={-1}>{section === 'overview' ? 'Todo empieza con una liga.' : active.name}</h1><p>{active.description}</p></div>{['overview', 'usage'].includes(section) && <label className="ad-period"><Icon name="calendar" size={17} /><span className="ad-sr">Período de las gráficas</span><select value={period} onChange={e => setPeriod(Number(e.target.value))}>{[7, 30, 90].map(p => <option key={p} value={p}>Últimos {p} días</option>)}</select></label>}</div>
    <div className="ad-demo-note"><span><b>Datos reales · Solo consulta</b><span className="ad-demo-note-copy"> · Totales de la base actual.</span></span><span>Actualizado: {date(data.snapshotAt)} · {new Date(data.snapshotAt).toISOString().slice(11, 16)} UTC</span></div>
    {section === 'overview' && <>
      <div className="ad-metrics"><Metric label="Usuarios registrados" value={number(t.users)} foot={`+${newUsers} registros en ${period} días UTC`} icon="users" /><Metric label="Ligas en la comunidad" value={number(t.leagues)} foot={`${t.inProgress} con divisiones en curso`} icon="trophy" accent="purple" /><Metric label="Partidos registrados" value={number(t.matches)} foot={`${number(t.teams)} equipos en la plataforma`} icon="chart" accent="green" /><Metric label="Cuentas Plan 1" value={number(t.paid)} foot="Cobertura vigente verificada · organizadores" icon="card" accent="amber" /></div>
      <div className="ad-chart-grid"><Panel title="Una comunidad que crece" subtitle={`Cuentas actuales por fecha de registro · ${period} días UTC`}><Chart points={chartPoints} field="registered" title="Usuarios registrados acumulados" example={false} /></Panel><Panel title="De la cancha a Tenka" subtitle="Totales únicos de la plataforma" className="ad-community"><div className="ad-orbit"><Icon name="trophy" size={34} /><strong>{number(t.players)}</strong><span>perfiles de jugadores</span></div><div className="ad-community-stats"><div><strong>{number(t.teams)}</strong><span>Equipos</span></div><div><strong>{number(t.divisions)}</strong><span>Divisiones</span></div><div><strong>{number(t.locations)}</strong><span>Ubicaciones</span></div></div></Panel></div>
      <Panel title="Pulso de la plataforma" subtitle="Colas persistidas al momento de la consulta" action={<button className="ad-text-button" onClick={() => navigate('system')}>Ver sistema <Icon name="arrow" size={16} /></button>}><div className="ad-service-list">{data.queues.map(q => <div key={q.name}><span className={`ad-service-dot ${q.failed ? 'amber' : ''}`} /><b>{q.name}</b><span>{number(q.pending)} pendientes · {number(q.failed)} fallidos</span></div>)}</div></Panel>
    </>}
    {section === 'users' && <><div className="ad-metrics ad-metrics-three"><Metric label="Usuarios" value={number(t.users)} foot="Cuentas existentes" icon="users" /><Metric label="Organizadores" value={number(t.organizers)} foot="Rol de liga" icon="trophy" accent="purple" /><Metric label="Capitanes" value={number(t.captains)} foot="Rol de capitán" icon="users" accent="green" /></div><Panel title="Directorio de usuarios" subtitle="Selecciona un nombre para consultar su ficha."><RemoteTable<UserRecord> directory="users" title="Usuarios" columns={['Usuario', 'Rol', 'Registro', 'Ligas propias', 'Equipos propios']} categories={Object.entries(roles).map(([value, label]) => ({ value, label }))} accessLost={accessLost} cells={u => [person(u), <Badge>{roles[u.role] || u.role}</Badge>, date(u.createdAt), number(u.leagues), number(u.teams)]} /></Panel></>}
    {section === 'leagues' && <><div className="ad-metrics ad-metrics-three"><Metric label="Ligas" value={number(t.leagues)} foot="Todas las ligas existentes" icon="trophy" /><Metric label="Equipos" value={number(t.teams)} foot="Equipos únicos de la plataforma" icon="users" accent="purple" /><Metric label="Divisiones" value={number(t.divisions)} foot="Todos los estados incluidos" icon="layers" accent="green" /></div><Panel title="Directorio de ligas" subtitle="El estado pertenece a cada división. El filtro incluye ligas con al menos una división en ese estado."><RemoteTable<LeagueRecord> directory="leagues" title="Ligas" columns={['Liga', 'Organizador', 'Estados de divisiones', 'Divisiones', 'Equipos únicos', 'Cobertura']} categories={['BORRADOR', 'ABIERTA', 'EN_CURSO', 'FINALIZADA', 'CANCELADA'].map(value => ({ value, label: ({ BORRADOR: 'Borrador', ABIERTA: 'Abierta', EN_CURSO: 'En curso', FINALIZADA: 'Finalizada', CANCELADA: 'Cancelada' })[value]! }))} accessLost={accessLost} cells={l => [<button className="ad-person" onClick={() => setDetail({ kind: 'league', value: l })}><span className="ad-avatar ad-avatar-league"><Icon name="trophy" size={18} /></span><span><b>{l.name}</b><small>{l.city}</small></span></button>, l.ownerName, l.states.length ? l.states.join(' · ') : 'Sin divisiones', l.divisions, l.teams, <Badge tone={l.plan === 'Plan 1' ? 'purple' : 'neutral'}>{l.plan}</Badge>]} /></Panel></>}
    {section === 'usage' && <><div className="ad-metrics ad-metrics-three"><Metric label="Nuevos registros" value={number(newUsers)} foot={`Últimos ${period} días UTC · cuentas existentes`} icon="users" /><Metric label="Partidos creados" value={number(points.reduce((sum, p) => sum + p.matches, 0))} foot={`Últimos ${period} días UTC · no fecha de juego`} icon="trophy" accent="purple" /><Metric label="Actividad y retención" value="Sin medición" foot="DAU, WAU y MAU no instrumentados" icon="pulse" accent="amber" /></div>
      <Panel title="Plataformas de los usuarios" subtitle="Usuarios únicos sobre todas las cuentas existentes · histórico detectado, independiente del período de las gráficas.">
        {data.platforms ? <><div className="ad-bars ad-platform-bars">{platformRows.map(p => {
          const percentage = t.users ? p.value / t.users * 100 : 0;
          return <div key={p.label}><span>{p.label}</span><div aria-hidden="true"><i style={{ width: `${percentage}%` }} /></div><b>{number(p.value)} · {new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(percentage)}%</b></div>;
        })}</div><p className="ad-explainer">Cada cuenta aparece en una sola categoría. Una cuenta detectada en Android e iOS figura en «Ambas plataformas». Los usuarios se detectan al abrir una versión compatible de la app con sesión iniciada; hasta entonces figuran en «Sin detectar». No son instalaciones ni usuarios activos.</p></> : <p className="ad-explainer">La medición de plataformas todavía no está disponible en este backend.</p>}
      </Panel><Panel title="Partidos que llegan a Tenka" subtitle="Partidos existentes agrupados por fecha de creación, incluyendo programados."><Chart points={chartPoints} field="matches" title="Partidos creados por día" example={false} color="#a78bfa" /></Panel><p className="ad-explainer">Las sesiones de autenticación no son una medición de uso. El backend todavía no guarda eventos de actividad para calcular usuarios activos o retención. Los registros eliminados no se reconstruyen en estas gráficas.</p></>}
    {section === 'billing' && <><div className="ad-metrics ad-metrics-three"><Metric label="Plan 1 vigente" value={number(t.paid)} foot="Organizadores con cobertura verificada" icon="card" /><Metric label="Organizadores sin Plan 1" value={number(t.organizers - t.paid)} foot="Sin cobertura pagada efectiva" icon="users" accent="purple" /><Metric label="Ingresos / MRR" value="Sin importe" foot="La cobertura no contiene precios de transacciones" icon="chart" accent="amber" /></div><Panel title="Planes y vigencia" subtitle={`Ambiente ${data.environment === 'PRODUCTION' ? 'producción' : 'pruebas'}. Fechas de vigencia verificadas; no representan un próximo cobro garantizado.`}><RemoteTable<SubscriptionRecord> directory="subscriptions" title="Suscripciones" columns={['Cuenta', 'Plan efectivo', 'Estado', 'Vigente hasta', 'Última verificación']} categories={['Gratis', 'Plan 1'].map(value => ({ value, label: value }))} accessLost={accessLost} cells={s => [<span><b>{s.name}</b><br /><small>{s.email}</small></span>, <Badge tone={s.plan === 'Plan 1' ? 'purple' : 'neutral'}>{s.plan}</Badge>, s.status, s.activeUntil ? date(s.activeUntil) : 'Sin cobertura pagada', s.verifiedAt ? date(s.verifiedAt) : 'Sin verificación']} /></Panel></>}
    {section === 'system' && <><div className="ad-metrics ad-metrics-three"><Metric label="API y base de datos" value="Consulta exitosa" foot="Comprobado al cargar este corte" icon="pulse" accent="green" /><Metric label="Trabajos pendientes" value={number(pending)} foot="Incluye trabajos en procesamiento" icon="layers" /><Metric label="Requieren revisión" value={number(failed)} foot="Trabajos en estado DEAD" icon="pulse" accent="amber" /></div><Panel title="Colas de trabajo" subtitle="Solo consulta. No se reintentan ni modifican trabajos desde este panel."><DataTable title="Colas" columns={['Cola', 'Pendientes / procesando', 'Fallidos', 'Estado']} example={false} rows={data.queues.map(q => ({ id: q.name, search: q.name, category: '', cells: [q.name, q.pending, q.failed, <Badge tone={q.failed ? 'amber' : 'green'}>{q.failed ? 'Revisar' : 'Sin fallos registrados'}</Badge>] }))} /></Panel><p className="ad-explainer">Esta vista no realiza sondeos externos de OneSignal, Cloudinary o RevenueCat ni representa un monitor de disponibilidad continua.</p></>}
    {section === 'catalogs' && <Panel title="Catálogos de la aplicación" subtitle="Los códigos de estados y formatos son identidades estables de la lógica de negocio."><DataTable title="Catálogos" columns={['Nombre', 'Grupo', 'Código', 'Descripción']} example={false} categories={['Categorías', 'Modalidades', 'Estados', 'Formatos']} rows={data.catalogs.map(c => ({ id: c.id, search: `${c.name} ${c.code}`, category: c.group, cells: [c.name, <Badge>{c.group}</Badge>, c.code ? <code>{c.code}</code> : null, c.description] }))} /></Panel>}
    <footer className="ad-footer"><span>Tenka Console · El juego completo.</span><span><Icon name="lock" size={13} /> Solo lectura · Datos reales</span></footer>
    </main></div><RecordDetail detail={detail} close={() => setDetail(null)} />
  </div>;
}
