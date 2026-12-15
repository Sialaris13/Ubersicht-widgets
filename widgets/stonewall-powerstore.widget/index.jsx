import config from './config.json'
export const command = '/usr/bin/perl stonewall-powerstore.widget/collect.pl'
export const refreshFrequency = Math.max(30,Number(config.refreshSeconds)||30)*1000
export const initialState = {data:null,error:null}
export const updateState = event => {
  try {
    if(event.error) throw new Error(String(event.error))
    const data=JSON.parse(event.output)
    if(!data.battery || !Array.isArray(data.volumes) || !Number.isFinite(data.completedTime)) throw new Error('Invalid collector output')
    return {data,error:null}
  } catch(e) {return {data:null,error:e.message}}
}
const free = n => n == null ? '—' : `${(n/1073741824).toFixed(1)} GiB free`
export const render = ({data:d,error}) => <div className="frame">
  <header>STONEWALL <b>POWER + STORAGE</b><small>v0.1.0</small></header>
  <div className="body" tabIndex={0} aria-label="Power and storage readings">
    {!d ? <div className="warning">{error || 'Waiting for first sample…'}</div> : <div>
      <div className="power"><strong>{d.battery.percent == null ? '—' : `${d.battery.percent}%`}</strong><span>{d.battery.source || 'Power source unavailable'}</span><span>{d.battery.present === 0 ? 'No internal battery' : d.battery.state || 'Battery unavailable'}{d.battery.cycles != null ? ` · ${d.battery.cycles} cycles` : ''}</span></div>
      {d.volumes.map((v,i) => <div className="storage" key={i}><div><span>{v.label}</span><strong>{v.metrics ? free(v.metrics.availableBytes) : 'Unavailable / disconnected'}</strong></div>{v.metrics && <div className="bar" role="meter" aria-label={`${v.label} used capacity`} aria-valuenow={v.metrics.usedPercent} aria-valuemin={0} aria-valuemax={100}><span className={v.metrics.usedPercent>=95?'critical':v.metrics.usedPercent>=85?'warning':'normal'} style={{width:`${v.metrics.usedPercent}%`}}/></div>}</div>)}
      <footer>Passive · {refreshFrequency/1000}s · {new Date(d.completedTime*1000).toLocaleTimeString()}</footer>
    </div>}
  </div>
</div>
const gap = Math.max(0,Number(config.bottomMargin)||12)
const top = `min(${Math.max(0,Number(config.top)||0)}px, max(0px, calc(100vh - ${120+gap}px)))`
export const className = `
  left: ${Number(config.left)||0}px; top: ${top}; width: ${Math.max(280,Number(config.width)||344)}px;
  max-height: max(0px, calc(100vh - ${top} - ${gap}px));
  box-sizing: border-box; padding: 12px 16px 10px; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  background: rgba(13,19,24,.82); color: #d5e1e5;
  border: 1px solid rgba(167,204,215,.20); border-radius: 10px;
  backdrop-filter: blur(14px); box-shadow: 0 8px 28px rgba(0,0,0,.22);
  font: 11px/1.6 Menlo, Monaco, monospace;
  .frame { display: flex; flex-direction: column; min-height: 0; }
  header { flex-shrink: 0; letter-spacing: .7px; font-size: 11px; color: #9fb4bc; }
  header b { color: #8fdbc7; }
  small { float: right; font-size: 8px; letter-spacing: 0; opacity: .6; }
  .body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
  .body:focus-visible { outline: 1px solid #8fdbc7; outline-offset: -1px; }
  strong { font-weight: 400; }
  .power { display: grid; grid-template-columns: 50px 1fr; margin-top: 7px; }
  .power strong { grid-row: span 2; color: #8fdbc7; font-size: 18px; align-self: center; }
  .power span { font-size: 10px; }
  .power span:last-child { color: #82949c; font-size: 9px; }
  .storage { margin-top: 6px; }
  .storage > div:first-child { display: flex; justify-content: space-between; gap: 8px; font-size: 10px; }
  .storage span { overflow-wrap: anywhere; }
  .bar { background: #ffffff12; height: 4px; border-radius: 2px; margin-top: 3px; overflow: hidden; }
  .bar span { display: block; height: 100%; }
  .bar .normal { background: #8fdbc7; } .bar .warning { background: #efb486; } .bar .critical { background: #f08080; }
  .warning { color: #efb486; font-size: 10px; overflow-wrap: anywhere; }
  footer { color: #82949c; font-size: 9px; margin-top: 6px; }
`
