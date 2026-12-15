import { run } from 'uebersicht'
import config from './config.json'
export const refreshFrequency = false
export const initialState = { busy:false, result:null, error:null }
let inFlight = false
export const updateState = (event, previous = initialState) => {
  if (event.type === 'START') return {...previous,busy:true,error:null}
  if (event.type === 'FAIL') return {...previous,busy:false,error:String(event.error)}
  if (event.type === 'RESULT') {
    const d=event.data
    if (!d || d.ok !== true || !Number.isFinite(d.downloadMbps) || !Number.isFinite(d.uploadMbps) ||
        d.downloadMbps <= 0 || d.uploadMbps <= 0 || !Number.isFinite(d.completedTime)) {
      return {...previous,busy:false,error:d && d.error ? d.error : 'No usable speed-test result'}
    }
    return {busy:false,result:d,error:null}
  }
  return previous
}
export const startTest = (dispatch) => {
  if (inFlight) return Promise.resolve()
  inFlight=true
  dispatch({type:'START'})
  return run('/usr/bin/perl stonewall-speedcheck.widget/collect.pl')
    .then(output => dispatch({type:'RESULT',data:JSON.parse(output)}))
    .catch(error => dispatch({type:'FAIL',error:String(error)}))
    .then(() => {inFlight=false}, () => {inFlight=false})
}
const stamp = t => t ? new Date(t*1000).toLocaleString() : 'not tested this session'
const number = (x,suffix) => x == null ? '—' : `${x.toFixed(1)} ${suffix}`
export const render = ({busy,result:r,error},dispatch) => <div>
  <header>STONEWALL <b>SPEEDCHECK</b><small>v0.1.0</small></header>
  <div className="capacity"><div><label>DOWNLOAD</label><strong>{r ? number(r.downloadMbps,'Mbps') : '—'}</strong></div><div><label>UPLOAD</label><strong>{r ? number(r.uploadMbps,'Mbps') : '—'}</strong></div></div>
  <div className="row"><span>RESPONSIVENESS</span><strong>{r ? number(r.responsiveness,'RPM') : '—'}</strong></div>
  <div className="row"><span>IDLE LATENCY</span><strong>{r ? number(r.idleMs,'ms') : '—'}</strong></div>
  <div className="row"><span>INTERFACE</span><strong>{r && r.interface ? r.interface : '—'}</strong></div>
  <div className="detail">Last success: {stamp(r && r.completedTime)}</div>
  {error && <div className="warning">{error}{r ? ' · previous successful result retained' : ''}</div>}
  <button disabled={busy} onClick={() => startTest(dispatch)}>{busy ? 'TESTING… UP TO 70s' : 'RUN SPEED TEST'}</button>
  <footer>On demand · Apple networkQuality · uses bandwidth<br/>May affect gaming/calls · last result stays visible</footer>
</div>
export const className = `
  left: ${Number(config.left)||0}px; top: ${Number(config.top)||0}px;
  width: ${Math.max(280,Number(config.width)||344)}px;
  box-sizing: border-box; padding: 15px 16px 12px;
  background: rgba(13,19,24,.82); color: #d5e1e5;
  border: 1px solid rgba(167,204,215,.20); border-radius: 10px;
  backdrop-filter: blur(14px); box-shadow: 0 8px 28px rgba(0,0,0,.22);
  font: 11px/1.6 Menlo, Monaco, monospace;
  header { letter-spacing: 1.2px; font-size: 12px; color: #9fb4bc; }
  header b { color: #8fdbc7; }
  small { float: right; font-size: 9px; letter-spacing: 0; opacity: .6; }
  .capacity { display: flex; justify-content: space-between; gap: 10px; margin: 10px 0 7px; }
  .capacity div:last-child { text-align: right; }
  label { display: block; color: #81959e; font-size: 9px; }
  .capacity strong { color: #8fdbc7; font-size: 16px; }
  .row { display: flex; justify-content: space-between; gap: 10px; }
  .row > span { color: #81959e; font-size: 10px; }
  strong { font-weight: 400; }
  .detail, footer { color: #82949c; font-size: 9px; overflow-wrap: anywhere; }
  .detail { margin-top: 3px; }
  .warning { color: #efb486; font-size: 10px; overflow-wrap: anywhere; }
  button { font: inherit; font-size: 10px; letter-spacing: .7px; width: 100%; cursor: pointer; margin-top: 8px; padding: 5px; color: #8fdbc7; background: #8fdbc710; border: 1px solid #8fdbc740; border-radius: 4px; }
  button:disabled { cursor: default; color: #82949c; border-color: #82949c40; }
  footer { margin-top: 7px; }
`
