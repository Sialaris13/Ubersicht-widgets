const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const mods=process.env.UEBERSICHT_MODULES||'/Applications/Übersicht.app/Contents/Resources/node_modules';
const babel=require(path.join(mods,'@babel/core')),React=require(path.join(mods,'react')),server=require(path.join(mods,'react-dom/server'));
const root=path.resolve(__dirname,'../widgets');
let count=0;const eq=(a,b)=>{assert.deepEqual(a,b);count++};
function load(name) {
 const folder=path.join(root,name+'.widget');const config=JSON.parse(fs.readFileSync(path.join(folder,'config.json'),'utf8'));
 const code=babel.transformSync(fs.readFileSync(path.join(folder,'index.jsx'),'utf8'),{babelrc:false,configFile:false,presets:[require(path.join(mods,'@babel/preset-react'))],plugins:[require(path.join(mods,'@babel/plugin-transform-modules-commonjs'))]}).code;
 const m={exports:{}};new Function('require','module','exports','React',code)(p=>p==='./config.json'?config:p==='uebersicht'?{run:()=>{throw Error('No speed test during unit tests')}}:require(p),m,m.exports,React);
 return m.exports;
}
const names=['stonewall-netmon','stonewall-sitewatch','stonewall-speedcheck','stonewall-macwatch','stonewall-powerstore'];
const loaded=Object.fromEntries(names.map(n=>{const w=load(n);eq(typeof w.render,'function');return [n,w]}));
const mac=loaded['stonewall-macwatch'];
for(const height of [240,480,600,720,900,1080,1440,2160]) {
 const p=mac.panelPosition(955,height);eq(p.top>=0,true);eq(p.maxHeight>=0,true);eq(p.top+p.maxHeight<=height-12,true);
}
eq(mac.panelPosition(955,1440).top,955);eq(mac.panelPosition(955,720).top,528);
eq(mac.className.includes('overflow-y: auto'),true);eq(mac.className.includes('100vh'),true);
const apps=Array.from({length:30},(_,i)=>({name:`Example app ${i+1}`,rx:0,tx:0,processes:1}));
const macData={system:{cpuBusy:null,ramUsed:null,memoryPressure:null},apps,completedTime:1};
const html=w=>server.renderToStaticMarkup(React.createElement(w.render,{data:macData}));
eq(html(mac).includes('Example app 30'),true);eq(html(mac).includes('scrollable readings'),true);
const power=loaded['stonewall-powerstore'];
let data={battery:{source:'AC Power',present:0,percent:null},volumes:[{label:'Missing drive',metrics:null}],completedTime:1};
const ph=d=>server.renderToStaticMarkup(React.createElement(power.render,{data:d}));
eq(ph(data).includes('No internal battery'),true);eq(ph(data).includes('Unavailable / disconnected'),true);
eq(ph(data).includes('NaN'),false);eq(power.updateState({output:'{}'}).data,null);
data={battery:{source:'Battery Power',present:1,percent:42,state:'discharging',cycles:11},volumes:[{label:'Example',metrics:{availableBytes:10737418240,usedPercent:90}}],completedTime:1};
eq(ph(data).includes('10.0 GiB free'),true);eq(ph(data).includes('11 cycles'),true);
eq(ph(data).includes('aria-valuenow="90"'),true);
const net=loaded['stonewall-netmon'];
const sample=(t,rx,tx,iface='en0')=>({sampleTime:t,counters:{rx,tx},interface:iface,gateway:'192.0.2.1'});
const netStep=(d,p)=>net.updateState({output:JSON.stringify(d)},p);
let ns=netStep(sample(1,100,200),net.initialState); eq(ns.rates,null);
ns=netStep(sample(16,1600,3200),ns);eq(ns.rates,{rx:100,tx:200});
eq(netStep(sample(31,10,20),ns).rates,null);eq(netStep(sample(31,2000,4000,'en7'),ns).rates,null);
eq(netStep(sample(200,2000,4000),ns).rates,null);
const site=loaded['stonewall-sitewatch'];
const siteCfg=JSON.parse(fs.readFileSync(path.join(root,'stonewall-sitewatch.widget/config.json'),'utf8'));
const sr=(i,ok,t)=>({...siteCfg.sites[i],ok,completedTime:t,elapsedMs:50,http:ok?200:null});
const siteStep=(sites,p)=>site.updateState({output:JSON.stringify({sites})},p);
let ss=siteStep([sr(0,true,1),sr(1,false,1)],site.initialState);
eq(ss.sites[siteCfg.sites[0].id].history,['ok']);eq(ss.sites[siteCfg.sites[1].id].history,['failed']);
ss=siteStep([sr(0,false,2),sr(1,true,2)],ss);
eq(ss.sites[siteCfg.sites[0].id].lastSuccess,1);eq(ss.sites[siteCfg.sites[1].id].lastSuccess,2);
for(let i=3;i<35;i++)ss=siteStep([sr(0,true,i),sr(1,false,i)],ss);
eq(ss.sites[siteCfg.sites[0].id].history.length,30);eq(ss.sites[siteCfg.sites[1].id].history.length,30);
eq(site.updateState({error:'collector error'},ss).sites[siteCfg.sites[0].id].lastSuccess,34);
console.log(`${count} JSX/state/viewport assertions passed; all five widgets compiled`);
// Optional headless layout fixture. All figures are explicitly synthetic or absent.
if(process.env.LAYOUT_FIXTURE) {
 const Stylis=require(path.join(mods,'@emotion/stylis')).default; const stylis=new Stylis();
 const css=stylis('.mac',`position:absolute;${mac.className}`)+stylis('.power',`position:absolute;${power.className}`);
 const fixture=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14202b;color:white}.label{font:12px monospace}${css}</style><p class="label">Synthetic layout test · not live measurements</p><div id="mac" class="mac">${html(mac)}</div><script>const el=document.querySelector('#mac');const r=el.getBoundingClientRect();const b=el.querySelector('.body');document.body.dataset.layout=JSON.stringify({top:r.top,bottom:r.bottom,height:innerHeight,scroll:b.scrollHeight>b.clientHeight,headerVisible:el.querySelector('header').getBoundingClientRect().bottom<=r.bottom});</script>`;
 fs.writeFileSync(process.env.LAYOUT_FIXTURE,fixture);
}
