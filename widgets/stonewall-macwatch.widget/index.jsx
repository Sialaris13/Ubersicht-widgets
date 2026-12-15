import config from './config.json'
export const command = '/usr/bin/perl stonewall-macwatch.widget/collect.pl'
export const refreshFrequency = Math.max(5,Number(config.refreshSeconds)||5)*1000
export const initialState = {data:null,error:null}
export const updateState = event => {
  try {
    if (event.error) throw new Error(String(event.error))
    const d=JSON.parse(event.output)
    if (!d.system || !Number.isFinite(d.completedTime) || !(d.apps === null || Array.isArray(d.apps))) throw new Error('Invalid collector result')
    return {data:d,error:null}
  } catch (e) {return {data:null,error:e.message}}
}
const rate = n => n == null ? '—' : n >= 1048576 ? `${(n/1048576).toFixed(1)} MiB/s` : `${(n/1024).toFixed(1)} KiB/s`
const val = x => x == null ? '—' : x
const Row = ({label,children}) => <div className="row"><span>{label}</span><strong>{children}</strong></div>
export const render = ({data:d,error}) => {
  const s=d && d.system
  return <div className="frame">
    <header>STONEWALL <b>MACWATCH</b><small>v0.1.2</small></header>
    <div className="body" tabIndex={0} aria-label="MACWATCH scrollable readings">
    {!d ? <div className="warning">{error || 'Waiting for first sample…'}</div> : <div>
      <div className="summary"><div><label>CPU BUSY</label><strong>{s.cpuBusy == null ? '—' : `${s.cpuBusy.toFixed(1)}%`}</strong></div><div><label>RAM USED</label><strong>{val(s.ramUsed)}</strong></div><div><label>PRESSURE</label><strong className={s.memoryPressure || 'unknown'}>{val(s.memoryPressure)}</strong></div></div>
      <Row label="SWAP USED">{val(s.swapUsed)}</Row>
      <div className="section-title">TOP {config.maxApps || 10} NETWORK APPS <span>↓ IN / ↑ OUT</span></div>
      <div className="apps heading"><span>APPLICATION / SERVICE</span><span>↓ DOWN</span><span>↑ UP</span></div>
      {d.apps === null ? <div className="warning">{d.networkError || 'Per-app traffic unavailable'}</div> : !d.apps.length ? <div className="quiet">No traffic observed in this sample</div> : d.apps.map(a => <div className="apps" key={a.name}><span title={`${a.name} · ${a.processes} process(es)`}>{(config.labels || {})[a.name] || a.name}</span><strong>{rate(a.rx)}</strong><strong>{rate(a.tx)}</strong></div>)}
      {d.processError && <div className="warning">{d.processError}</div>}
      {s.cpuLeader && <div className="detail leader">CPU process leader: {s.cpuLeader.name} · {s.cpuLeader.cpu.toFixed(1)}% avg</div>}
      <footer>Passive · ~1s traffic sample / {refreshFrequency/1000}s refresh<br/>Reported external TCP/UDP · helpers grouped when identifiable<br/>Sample {new Date(d.completedTime*1000).toLocaleTimeString()}</footer>
    </div>}
    </div>
  </div>
}
// CSS viewport units update on display/zoom changes without sampling the screen.
export const panelPosition = (top, height, margin = 12, minimum = 180) => {
  const gap = Math.min(Math.max(0,margin),Math.max(0,height))
  const resolvedTop = Math.max(0,Math.min(Math.max(0,top),height-gap-minimum))
  return {top:resolvedTop,maxHeight:Math.max(0,height-gap-resolvedTop)}
}
const bottomGap = Math.max(0,Number(config.bottomMargin) || 12)
const preferredTop = Math.max(0,Number(config.top)||0)
const safeTop = `min(${preferredTop}px, max(0px, calc(100vh - ${180+bottomGap}px)))`
export const className = `
  left: ${Number(config.left)||0}px; top: ${safeTop};
  max-height: max(0px, calc(100vh - ${safeTop} - ${bottomGap}px));
  min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  width: ${Math.max(280,Number(config.width)||344)}px;
  box-sizing: border-box; padding: 15px 16px 12px;
  background: rgba(13,19,24,.82); color: #d5e1e5;
  border: 1px solid rgba(167,204,215,.20); border-radius: 10px;
  backdrop-filter: blur(14px); box-shadow: 0 8px 28px rgba(0,0,0,.22);
  font: 11px/1.6 Menlo, Monaco, monospace;
  .frame { display: flex; flex-direction: column; min-height: 0; }
  .frame > header { flex-shrink: 0; }
  .body { overflow-y: auto; min-height: 0; overscroll-behavior: contain; scrollbar-width: thin; }
  .body:focus-visible { outline: 1px solid #8fdbc7; outline-offset: -1px; }
  header { letter-spacing: 1.4px; font-size: 12px; color: #9fb4bc; }
  header b, .normal { color: #8fdbc7; }
  small { float: right; font-size: 9px; letter-spacing: 0; opacity: .6; }
  .summary { display: flex; justify-content: space-between; margin: 10px 0 6px; gap: 8px; }
  .summary div:last-child { text-align: right; }
  label { display: block; color: #81959e; font-size: 9px; }
  .summary strong { font-size: 14px; }
  .row { display: flex; justify-content: space-between; }
  .row > span { color: #81959e; font-size: 10px; }
  strong { font-weight: 400; }
  .section-title { margin-top: 8px; padding-top: 7px; border-top: 1px solid #ffffff12; font-size: 10px; color: #a6bbc3; }
  .section-title span { float: right; color: #82949c; }
  .apps { display: grid; grid-template-columns: minmax(0,1fr) 78px 78px; gap: 5px; margin: 3px 0; font-size: 10px; }
  .apps > :first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .apps > :not(:first-child) { text-align: right; }
  .heading { font-size: 9px; color: #81959e; }
  .apps strong { color: #a9e1d3; }
  .warning { color: #efb486; font-size: 10px; overflow-wrap: anywhere; }
  .critical { color: #f08080; } .unknown, .quiet { color: #82949c; }
  .detail, footer { color: #82949c; font-size: 9px; overflow-wrap: anywhere; }
  .leader { margin-top: 7px; }
  footer { margin-top: 8px; }
`
