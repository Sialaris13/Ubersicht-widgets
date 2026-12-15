import config from './config.json'

export const command = '/usr/bin/perl stonewall-netmon.widget/collect.pl'
export const refreshFrequency = Math.max(15, Number(config.refreshSeconds) || 15) * 1000
export const initialState = { data: null, rates: null, error: null }
export const updateState = (event, previous = initialState) => {
  try {
    if (event.error) throw new Error(String(event.error))
    const data = JSON.parse(event.output)
    if (data.error) throw new Error(data.error)
    const old = previous.data
    const dt = old ? data.sampleTime - old.sampleTime : 0
    let rates = null
    if (old && data.interface === old.interface && data.gateway === old.gateway &&
        dt > 0 && dt < 90 && data.counters && old.counters) {
      const rx = data.counters.rx - old.counters.rx
      const tx = data.counters.tx - old.counters.tx
      if (rx >= 0 && tx >= 0) rates = { rx: rx / dt, tx: tx / dt }
    }
    return { data, rates, error: null }
  } catch (e) { return { data: null, rates: null, error: e.message } }
}
const value = x => x == null || x === '' ? 'unavailable' : x
const rate = x => x == null ? '—' : x >= 1048576 ? `${(x/1048576).toFixed(2)} MiB/s` : `${(x/1024).toFixed(1)} KiB/s`
const probe = p => !p || p.loss == null ? 'unavailable' : `${p.ms == null ? '—' : p.ms.toFixed(1) + ' ms'} · ${p.loss}% loss`
const Row = ({label, children}) => <div className="row"><span>{label}</span><strong>{children}</strong></div>
export const render = ({data: d, rates, error}) => (
  <div>
    <header>STONEWALL <b>NETMON</b><small>v0.1.0</small></header>
    {error ? <p className="warning">{error}</p> : !d ? <p>Waiting for first sample…</p> : <div>
      <div className="route">{d.interface ? `${d.interface} / ${value(d.hardware)}` : 'NO IPv4 DEFAULT ROUTE'}</div>
      <Row label="LINK">{value(d.link)}</Row>
      {(d.links || []).map(l => <Row key={l.interface} label={`${l.name} / ${l.interface}`}>{l.status}</Row>)}
      <Row label="IPv4">{value(d.ipv4)}</Row>
      <Row label="GATEWAY">{value(d.gateway)}</Row>
      <Row label="DNS CONFIG">{d.dns && d.dns.length ? d.dns.join(', ') : 'unavailable'}</Row>
      <div className="traffic"><span>↓ {rate(rates && rates.rx)}</span><span>↑ {rate(rates && rates.tx)}</span></div>
      <Row label="GW ICMP">{d.probes ? probe(d.gatewayProbe) : 'disabled'}</Row>
      <Row label="NET ICMP">{d.probes ? probe(d.internetProbe) : 'disabled'}</Row>
      <Row label="DNS LOOKUP">{!d.probes ? 'disabled' : !d.dnsProbe ? 'unavailable' : d.dnsProbe.ok ? `resolved · ${d.dnsProbe.elapsedMs} ms` : 'failed / timed out'}</Row>
      <footer>
        {d.probes ? `Active: 2 pings/target + system DNS lookup per refresh` : 'Passive mode · active probes disabled'}<br/>
        {d.probes && `NET ${d.internetTarget} · DNS ${d.dnsProbe ? d.dnsProbe.name : 'unavailable'}`}<br/>
        Sample {new Date(d.completedTime * 1000).toLocaleTimeString()} · loss: last 2 packets
      </footer>
    </div>}
  </div>
)
export const className = `
  left: ${Number(config.left) || 0}px;
  top: ${Number(config.top) || 0}px;
  width: ${Math.max(260, Number(config.width) || 310)}px;
  box-sizing: border-box;
  padding: 15px 16px 12px;
  color: #d5e1e5;
  background: rgba(13, 19, 24, .82);
  border: 1px solid rgba(167, 204, 215, .20);
  border-radius: 10px;
  backdrop-filter: blur(14px);
  font: 11px/1.6 Menlo, Monaco, monospace;
  box-shadow: 0 8px 28px rgba(0,0,0,.22);
  header { letter-spacing: 1.7px; font-size: 12px; color: #9fb4bc; }
  header b { color: #8fdbc7; }
  small { float: right; font-size: 9px; letter-spacing: 0; opacity: .6; }
  .route { margin: 10px 0 8px; color: #8fdbc7; overflow-wrap: anywhere; }
  .row { display: flex; justify-content: space-between; gap: 12px; margin: 3px 0; }
  .row > span { color: #81959e; flex-shrink: 0; font-size: 10px; }
  strong { font-weight: 400; text-align: right; overflow-wrap: anywhere; min-width: 0; }
  .traffic { display: flex; justify-content: space-between; padding: 9px 0; margin: 9px 0; border-top: 1px solid #ffffff12; border-bottom: 1px solid #ffffff12; color: #a9e1d3; font-size: 13px; }
  footer { margin-top: 11px; color: #82949c; font-size: 9px; line-height: 1.6; overflow-wrap: anywhere; }
  .warning { color: #e5b980; overflow-wrap: anywhere; }
`
