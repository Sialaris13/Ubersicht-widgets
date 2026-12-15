import config from './config.json'
export const command = '/usr/bin/perl stonewall-sitewatch.widget/collect.pl'
export const refreshFrequency = Math.max(30, Number(config.refreshSeconds) || 30) * 1000
const inventory = config.sites || [{id:'stonewall-infrastructure',name:'Stonewall Infrastructure',url:config.url}]
const slowMs = Math.max(1, Number(config.slowThresholdMs) || 1500)
export const initialState = { sites: {}, error: null }
const compatible = (record, url) => record && record.url === url
// Migrates old boolean history on a compatible hot reload. Never invents old timing.
const oldRecords = previous => {
  if (previous.sites) return previous.sites
  const d = previous.data
  if (!d || !d.url) return {}
  const match = inventory.find(s => s.url === d.url)
  return match ? {[match.id]: {url:d.url, data:d, lastSuccess:previous.lastSuccess || null,
    history:(previous.history || []).slice(-30).map(ok => ok ? 'ok' : 'failed')}} : {}
}
export const updateState = (event, previous = initialState) => {
  const old = oldRecords(previous)
  const sites = {}
  inventory.forEach(s => {
    sites[s.id] = compatible(old[s.id],s.url) ? {...old[s.id], data:null} : {url:s.url,data:null,history:[],lastSuccess:null}
  })
  try {
    if (event.error) throw new Error(String(event.error))
    const payload = JSON.parse(event.output)
    if (!Array.isArray(payload.sites)) throw new Error('Invalid collector result')
    const seen = new Set()
    payload.sites.forEach(d => {
      const spec = inventory.find(s => s.id === d.id && s.url === d.url)
      if (!spec || seen.has(d.id)) return
      seen.add(d.id)
      const record = sites[d.id]
      if (!Number.isFinite(d.completedTime) || !(typeof d.ok === 'boolean' || d.ok === null)) return
      const status = d.ok === null ? 'unavailable' : !d.ok ? 'failed' : d.elapsedMs >= slowMs ? 'degraded' : 'ok'
      sites[d.id] = {...record, data:{...d,status},
        history:[...record.history,status].slice(-30),
        lastSuccess:d.ok ? d.completedTime : record.lastSuccess}
    })
    return {sites,error:null}
  } catch (e) {
    // Retain the history and last success, but gray the current readings.
    return {sites,error:e.message}
  }
}
const stamp = t => t ? new Date(t*1000).toLocaleTimeString() : '—'
const Row = ({label, children}) => <div className="row"><span>{label}</span><strong>{children}</strong></div>
export const render = (state) => {
  const records = oldRecords(state)
  const current = inventory.map(s => compatible(records[s.id],s.url) ? records[s.id] : null)
  const operational = current.filter(r => r && r.data && r.data.ok === true).length
  const unavailable = current.filter(r => !r || !r.data || r.data.ok === null).length
  const degraded = current.some(r => r && r.data && r.data.status === 'degraded')
  const aggregate = unavailable ? 'unavailable' : operational === inventory.length && !degraded ? 'ok' : operational ? 'degraded' : 'failed'
  return <div>
    <header>STONEWALL <b>SITEWATCH</b><small>v0.2.0</small></header>
    <div className={`aggregate ${aggregate}`}>{operational} / {inventory.length} SITES OPERATIONAL{unavailable ? ` · ${unavailable} PENDING / UNAVAILABLE` : degraded ? ' · SLOW RESPONSE' : ''}</div>
    {state.error && <div className="message unavailable">Collector: {state.error}</div>}
    {inventory.map((s,i) => {
      const record = current[i]
      const d = record && record.data
      const history = record ? record.history : []
      const status = d ? d.status || (d.ok ? 'ok' : 'failed') : 'unavailable'
      const label = status === 'ok' ? 'HTTPS OK' : status === 'degraded' ? 'HTTPS OK · SLOW' : status === 'failed' ? 'CHECK FAILED' : 'PENDING / UNAVAILABLE'
      return <section key={s.id}>
        <div className="site-title">{s.name}</div>
        <div className="host">{s.url}</div>
        <div className={`status ${status}`}>● {label}</div>
        <div className="metrics">HTTP <strong>{d && d.http != null ? d.http : '—'}</strong><span>TIME <strong>{d && d.elapsedMs != null ? `${d.elapsedMs} ms` : '—'}</strong></span><span>REDIR <strong>{d && d.redirects != null ? d.redirects : '—'}</strong></span></div>
        <Row label="LAST CHECK">{stamp(d && d.completedTime)}</Row>
        <Row label="LAST SUCCESS">{stamp(record && record.lastSuccess)}</Row>
        {d && d.error && <div className={`message ${status}`}>{d.error}</div>}
        {d && d.effectiveUrl && d.effectiveUrl !== s.url && <div className="detail">Final: {d.effectiveUrl}</div>}
        <div className="history">{history.length ? history.map((h,j) => <span key={j} className={h} title={`Check ${j+1}: ${h}`}/>) : <span className="unavailable" title="No checks yet"/>}</div>
        <div className="detail">{history.filter(h=>h==='failed').length} failed / {history.length} recent · oldest → newest</div>
      </section>
    })}
    <footer>Active HTTPS GET / site · every {refreshFrequency/1000}s<br/>Local perspective · TLS verification on · history this session</footer>
  </div>
}
export const className = `
  left: ${Number(config.left)||0}px;
  top: ${Number(config.top)||0}px;
  width: ${Math.max(280,Number(config.width)||344)}px;
  box-sizing: border-box; padding: 15px 16px 12px;
  background: rgba(13,19,24,.82); color: #d5e1e5;
  border: 1px solid rgba(167,204,215,.20); border-radius: 10px;
  backdrop-filter: blur(14px); box-shadow: 0 8px 28px rgba(0,0,0,.22);
  font: 11px/1.6 Menlo, Monaco, monospace;
  header { letter-spacing: 1.4px; font-size: 12px; color: #9fb4bc; }
  header b, .ok { color: #8fdbc7; }
  small { float: right; font-size: 9px; letter-spacing: 0; opacity: .6; }
  .aggregate { margin: 8px 0 5px; font-size: 10px; }
  section { padding: 7px 0; }
  section + section { border-top: 1px solid rgba(167,204,215,.16); }
  .site-title { color: #d5e1e5; }
  .host { color: #82949c; font-size: 9px; overflow-wrap: anywhere; }
  .status { margin: 3px 0; font-size: 10px; letter-spacing: .5px; }
  .degraded { color: #efb486; }
  .failed { color: #f08080; }
  .unavailable { color: #82949c; }
  .metrics { display: flex; justify-content: space-between; color: #81959e; font-size: 10px; margin-bottom: 3px; }
  .metrics strong { color: #d5e1e5; }
  .row { display: flex; justify-content: space-between; gap: 12px; margin: 1px 0; }
  .row > span { color: #81959e; font-size: 10px; }
  strong { font-weight: 400; text-align: right; }
  .history { display: flex; gap: 3px; margin: 5px 0 3px; }
  .history span { flex: 1; min-width: 0; height: 7px; border-radius: 2px; }
  .history .ok { background: #8fdbc7; }
  .history .degraded { background: #efb486; }
  .history .failed { background: #f08080; }
  .history .unavailable { background: #67757c; }
  .detail, footer { color: #82949c; font-size: 9px; overflow-wrap: anywhere; }
  .message { font-size: 10px; overflow-wrap: anywhere; }
  footer { margin-top: 5px; }
`
