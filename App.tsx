import React, { useState } from 'react';
import logoFull from './logo.png';
import logoIcon from './logo-icon.png';

type Status = 'pending' | 'fixed';
type Report = { token: string; type: string; loc: string; desc: string; status: Status; time: string };
type Tab = 'home' | 'report' | 'track' | 'rewards' | 'dash';
type Reward = { cost: number; title: string; where: string; icon: string };
const REWARDS: Reward[] = [
    { cost: 50, title: 'Oru Chaya FREE', where: 'Attingal ile local chaya kada', icon: 'cup' },
    { cost: 100, title: 'Oru Porotta + Beef FREE', where: 'Partner hotel, Attingal', icon: 'food' },
    { cost: 200, title: 'Movie Ticket Discount', where: 'Partner theatre', icon: 'ticket' },
];

const START: Report[] = [
    { token: 'ATR-128', type: 'Road Kuzhy', loc: 'Kacheri Jn, Attingal', desc: 'Valiya kuzhy, bike pokan pattunnilla', status: 'pending', time: '10 min munpu' },
    { token: 'ATR-127', type: 'Street Light', loc: 'Attingal Bus Stand', desc: '2 divasam aayi light illa, rathri pediyaanu', status: 'pending', time: '1 hr munpu' },
    { token: 'ATR-126', type: 'Waste Koon', loc: 'Moonnumukku', desc: 'Waste 3 divasam aayi korathe illa', status: 'fixed', time: '2 hr munpu' },
    { token: 'ATR-125', type: 'Vellam Leak', loc: 'Govt Polytechnic College, Attingal', desc: 'Pipe pottippoyi, vellam waste aakunnu', status: 'fixed', time: '5 hr munpu' },
];
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak'];
const LOCS = ['Kacheri Jn, Attingal', 'Attingal Bus Stand', 'Govt Polytechnic College, Attingal', 'Moonnumukku', 'Alamcode', 'Chirayinkeezhu Road'];

function Icon({ name, size = 22 }: { name: string; size?: number }) {
    const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
    switch (name) {
        case 'Road Kuzhy': return <svg {...p}><path d="M3 18h18" /><path d="M5 18c0-3 3-5 7-5s7 2 7 5" /><path d="M8 9l1.5-4M12 9V4M16 9l-1.5-4" /></svg>;
        case 'Street Light': return <svg {...p}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></svg>;
        case 'Waste Koon': return <svg {...p}><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
        case 'Vellam Leak': return <svg {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></svg>;
        case 'home': return <svg {...p}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
        case 'report': return <svg {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
        case 'track': return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
        case 'dash': return <svg {...p}><path d="M3 21h18M5 21V9l7-5 7 5v12" /><path d="M9 21v-6h6v6" /></svg>;
        case 'check': return <svg {...p}><path d="M5 12.5l4.5 4.5L19 7" /></svg>;
        case 'clock': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
        case 'pin': return <svg {...p}><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>;
        case 'star': return <svg {...p}><path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z" /></svg>;
        case 'upload': return <svg {...p}><path d="M12 16V5M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></svg>;
        case 'arrow': return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
        case 'coin': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.7 2.5 1.7-1 1.4-2.5 1.8-2.5.8-2.5 1.8 1 1.7 2.5 1.7 2.5-.6 2.5-1.6" /></svg>;
        case 'rewards': return <svg {...p}><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M3 13h18M12 9v12" /><path d="M12 9c-2 0-4-1-4-3s3-2.5 4 0c1-2.5 4-2 4 0s-2 3-4 3z" /></svg>;
        case 'cup': return <svg {...p}><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M17 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3" /></svg>;
        case 'food': return <svg {...p}><path d="M4 13h16a8 8 0 0 1-16 0z" /><path d="M3 13h18M9 5c1 1 1 2 0 3M14 5c1 1 1 2 0 3" /></svg>;
        case 'ticket': return <svg {...p}><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 6v12" strokeDasharray="2 2.5" /></svg>;
        case 'tree': return <svg {...p}><path d="M12 21v-6" /><path d="M12 15c-4 0-6-2.5-6-5.5 0-2 1.2-3.5 3-4 .5-2 2-3 3-3s2.5 1 3 3c1.8.5 3 2 3 4 0 3-2 5.5-6 5.5z" /></svg>;
        case 'bolt': return <svg {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>;
        default: return null;
    }
}

function Item({ r, detail }: { r: Report; detail?: boolean }) {
    const fixed = r.status === 'fixed';
    return <div className={`poura-item ${fixed ? 'is-fixed' : 'is-pending'}`}>
        <div className="poura-item-ic"><Icon name={r.type} /></div>
        <div className="poura-item-body">
            <div className="poura-item-top"><b>{r.type}</b><span className="poura-token">{r.token}</span></div>
            <div className="poura-item-meta"><Icon name="pin" size={13} />{r.loc}<span className="poura-dot" />{r.time}</div>
            <div className="poura-item-desc">{r.desc}</div>
            <span className={`poura-tag ${fixed ? 'done' : 'wait'}`}>
                <Icon name={fixed ? 'check' : 'clock'} size={12} />
                {fixed ? (detail ? 'FIXED - Work Kazhinju' : 'FIXED') : (detail ? 'PENDING - Municipality Kandittu Undu' : 'PENDING')}
            </span>
            {detail && <div className="poura-steps">
                <div className="poura-step on"><i />Reported</div>
                <div className="poura-step on"><i />Municipality Kandu</div>
                <div className={`poura-step ${fixed ? 'on' : ''}`}><i />Fixed</div>
            </div>}
        </div>
    </div>;
}

const STEPS: [string, string, string][] = [
    ['01', 'Photo edukku', 'Road il kuzhy, light, waste, vellam leak. Ethu problem aayalum oru photo mathi.'],
    ['02', 'Report cheyya', 'Type select cheyya, location kodukku, submit. 10 second mathi, token number kittum.'],
    ['03', 'Municipality fix cheyyum', 'Dashboard il complaint kaanum. Status live aayi track cheyyam, report cheythal POURA Coins kittum.'],
];

export function App() {
    const [tab, setTab] = useState<Tab>('home');
    const [reports, setReports] = useState<Report[]>(START);
    const [points, setPoints] = useState(120);
    const [myReports, setMyReports] = useState(7);
    const [code, setCode] = useState('');
    const [counter, setCounter] = useState(129);
    const [type, setType] = useState(TYPES[0]);
    const [loc, setLoc] = useState(LOCS[0]);
    const [desc, setDesc] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [tracked, setTracked] = useState<Report | null | undefined>(undefined);
    const [toast, setToast] = useState('');

    const added = counter - 129;
    const fixedExtra = reports.filter((r) => r.status === 'fixed').length - 2;
    const total = 128 + added;
    const fixed = 84 + fixedExtra;
    const pending = total - fixed;
    const rate = Math.round((fixed / total) * 100);

    const go = (t: Tab) => { setTab(t); setToast(''); window.scrollTo(0, 0); };

    function submit() {
        const t = 'ATR-' + counter;
        setReports([{ token: t, type, loc, desc: desc || 'Photo il kaanunna problem', status: 'pending', time: 'Ippo thanne' }, ...reports]);
        setCounter(counter + 1);
        setPoints(points + 10);
        setMyReports(myReports + 1);
        setToken(t);
        setToast(myReports + 1 >= 10 && (myReports + 1) % 10 === 0 ? `Success! Token: ${t} | +10 Coins | Oru Maram nadum!` : `Success! Token: ${t} | +10 Coins!`);
        setDesc('');
    }
    function track() {
        const v = query.trim().toUpperCase();
        setTracked(reports.find((r) => r.token === v) ?? null);
    }
    function markFixed() {
        const p = reports.find((r) => r.status === 'pending');
        if (!p) { setToast('Pending complaint onnum illa.'); return; }
import logoFull from './6-logo.png';
import logoIcon from './5-logo-icon.png';

type Status = 'pending' | 'fixed';
type Report = { token: string; type: string; loc: string; desc: string; status: Status; time: string };
type Tab = 'home' | 'report' | 'track' | 'rewards' | 'dash';
type Reward = { cost: number; title: string; where: string; icon: string };
const REWARDS: Reward[] = [
    { cost: 50, title: 'Oru Chaya FREE', where: 'Attingal ile local chaya kada', icon: 'cup' },
    { cost: 100, title: 'Oru Porotta + Beef FREE', where: 'Partner hotel, Attingal', icon: 'food' },
    { cost: 200, title: 'Movie Ticket Discount', where: 'Partner theatre', icon: 'ticket' },
];

const START: Report[] = [
    { token: 'ATR-128', type: 'Road Kuzhy', loc: 'Kacheri Jn, Attingal', desc: 'Valiya kuzhy, bike pokan pattunnilla', status: 'pending', time: '10 min munpu' },
    { token: 'ATR-127', type: 'Street Light', loc: 'Attingal Bus Stand', desc: '2 divasam aayi light illa, rathri pediyaanu', status: 'pending', time: '1 hr munpu' },
    { token: 'ATR-126', type: 'Waste Koon', loc: 'Moonnumukku', desc: 'Waste 3 divasam aayi korathe illa', status: 'fixed', time: '2 hr munpu' },
    { token: 'ATR-125', type: 'Vellam Leak', loc: 'Govt Polytechnic College, Attingal', desc: 'Pipe pottippoyi, vellam waste aakunnu', status: 'fixed', time: '5 hr munpu' },
];
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak'];
const LOCS = ['Kacheri Jn, Attingal', 'Attingal Bus Stand', 'Govt Polytechnic College, Attingal', 'Moonnumukku', 'Alamcode', 'Chirayinkeezhu Road'];

function Icon({ name, size = 22 }: { name: string; size?: number }) {
    const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
    switch (name) {
        case 'Road Kuzhy': return <svg {...p}><path d="M3 18h18" /><path d="M5 18c0-3 3-5 7-5s7 2 7 5" /><path d="M8 9l1.5-4M12 9V4M16 9l-1.5-4" /></svg>;
        case 'Street Light': return <svg {...p}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></svg>;
        case 'Waste Koon': return <svg {...p}><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
        case 'Vellam Leak': return <svg {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></svg>;
        case 'home': return <svg {...p}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
        case 'report': return <svg {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
        case 'track': return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
        case 'dash': return <svg {...p}><path d="M3 21h18M5 21V9l7-5 7 5v12" /><path d="M9 21v-6h6v6" /></svg>;
        case 'check': return <svg {...p}><path d="M5 12.5l4.5 4.5L19 7" /></svg>;
        case 'clock': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
        case 'pin': return <svg {...p}><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>;
        case 'star': return <svg {...p}><path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z" /></svg>;
        case 'upload': return <svg {...p}><path d="M12 16V5M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></svg>;
        case 'arrow': return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
        case 'coin': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.7 2.5 1.7-1 1.4-2.5 1.8-2.5.8-2.5 1.8 1 1.7 2.5 1.7 2.5-.6 2.5-1.6" /></svg>;
        case 'rewards': return <svg {...p}><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M3 13h18M12 9v12" /><path d="M12 9c-2 0-4-1-4-3s3-2.5 4 0c1-2.5 4-2 4 0s-2 3-4 3z" /></svg>;
        case 'cup': return <svg {...p}><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M17 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3" /></svg>;
        case 'food': return <svg {...p}><path d="M4 13h16a8 8 0 0 1-16 0z" /><path d="M3 13h18M9 5c1 1 1 2 0 3M14 5c1 1 1 2 0 3" /></svg>;
        case 'ticket': return <svg {...p}><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 6v12" strokeDasharray="2 2.5" /></svg>;
        case 'tree': return <svg {...p}><path d="M12 21v-6" /><path d="M12 15c-4 0-6-2.5-6-5.5 0-2 1.2-3.5 3-4 .5-2 2-3 3-3s2.5 1 3 3c1.8.5 3 2 3 4 0 3-2 5.5-6 5.5z" /></svg>;
        case 'bolt': return <svg {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>;
        default: return null;
    }
}

function Item({ r, detail }: { r: Report; detail?: boolean }) {
    const fixed = r.status === 'fixed';
    return <div className={`poura-item ${fixed ? 'is-fixed' : 'is-pending'}`}>
        <div className="poura-item-ic"><Icon name={r.type} /></div>
        <div className="poura-item-body">
            <div className="poura-item-top"><b>{r.type}</b><span className="poura-token">{r.token}</span></div>
            <div className="poura-item-meta"><Icon name="pin" size={13} />{r.loc}<span className="poura-dot" />{r.time}</div>
            <div className="poura-item-desc">{r.desc}</div>
            <span className={`poura-tag ${fixed ? 'done' : 'wait'}`}>
                <Icon name={fixed ? 'check' : 'clock'} size={12} />
                {fixed ? (detail ? 'FIXED - Work Kazhinju' : 'FIXED') : (detail ? 'PENDING - Municipality Kandittu Undu' : 'PENDING')}
            </span>
            {detail && <div className="poura-steps">
                <div className="poura-step on"><i />Reported</div>
                <div className="poura-step on"><i />Municipality Kandu</div>
                <div className={`poura-step ${fixed ? 'on' : ''}`}><i />Fixed</div>
            </div>}
        </div>
    </div>;
}

const STEPS: [string, string, string][] = [
    ['01', 'Photo edukku', 'Road il kuzhy, light, waste, vellam leak. Ethu problem aayalum oru photo mathi.'],
    ['02', 'Report cheyya', 'Type select cheyya, location kodukku, submit. 10 second mathi, token number kittum.'],
    ['03', 'Municipality fix cheyyum', 'Dashboard il complaint kaanum. Status live aayi track cheyyam, report cheythal POURA Coins kittum.'],
];

export function App() {
    const [tab, setTab] = useState<Tab>('home');
    const [reports, setReports] = useState<Report[]>(START);
    const [points, setPoints] = useState(120);
    const [myReports, setMyReports] = useState(7);
    const [code, setCode] = useState('');
    const [counter, setCounter] = useState(129);
    const [type, setType] = useState(TYPES[0]);
    const [loc, setLoc] = useState(LOCS[0]);
    const [desc, setDesc] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [tracked, setTracked] = useState<Report | null | undefined>(undefined);
    const [toast, setToast] = useState('');

    const added = counter - 129;
    const fixedExtra = reports.filter((r) => r.status === 'fixed').length - 2;
    const total = 128 + added;
    const fixed = 84 + fixedExtra;
    const pending = total - fixed;
    const rate = Math.round((fixed / total) * 100);

    const go = (t: Tab) => { setTab(t); setToast(''); window.scrollTo(0, 0); };

    function submit() {
        const t = 'ATR-' + counter;
        setReports([{ token: t, type, loc, desc: desc || 'Photo il kaanunna problem', status: 'pending', time: 'Ippo thanne' }, ...reports]);
        setCounter(counter + 1);
        setPoints(points + 10);
        setMyReports(myReports + 1);
        setToken(t);
        setToast(myReports + 1 >= 10 && (myReports + 1) % 10 === 0 ? `Success! Token: ${t} | +10 Coins | Oru Maram nadum!` : `Success! Token: ${t} | +10 Coins!`);
        setDesc('');
    }
    function track() {
        const v = query.trim().toUpperCase();
        setTracked(reports.find((r) => r.token === v) ?? null);
    }
    function markFixed() {
        const p = reports.find((r) => r.status === 'pending');
        if (!p) { setToast('Pending complaint onnum illa.'); return; }
        setReports(reports.map((r) => (r === p ? { ...r, status: 'fixed' } : r)));
        setPoints(points + 50);
        setToast(`${p.token} Fixed Aakki! Citizen nu +50 Coins kitti.`);
        if (tracked && tracked.token === p.token) setTracked({ ...p, status: 'fixed' });
    }
    function redeem(r: Reward) {
        if (points < r.cost) return;
        const c = 'POURA-' + (4200 + Math.floor(Math.random() * 800));
        setPoints(points - r.cost);
        setCode(`${r.title} - Code ${c}. Kadayil ee code kaanikku (demo).`);
    }
    function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
        const f = e.target.files?.[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => setPhoto(String(rd.result));
        rd.readAsDataURL(f);
    }

    const list = reports.map((r) => <Item key={r.token} r={r} />);
    const tabs: [Tab, string][] = [['home', 'Home'], ['report', 'Report'], ['track', 'Track'], ['rewards', 'Rewards'], ['dash', 'Dashboard']];

    return <div className="poura">
        <header className="poura-top">
            <div className="poura-top-in">
                <div className="poura-brand" onClick={() => go('home')}>
                    <span className="poura-logo"><img src={logoIcon} alt="POURA logo" /></span>
                    <span><b>POURA</b><small>Attingal Municipality</small></span>
                </div>
                <nav className="poura-nav" role="tablist">
                    {tabs.map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => go(t)}><Icon name={t} size={18} /><span>{l}</span></button>)}
                </nav>
                <div className="poura-pts" onClick={() => go('rewards')}><Icon name="coin" size={16} />{points}<small>coins</small></div>
            </div>
        </header>

        {tab === 'home' && <section className="poura-hero">
            <div className="poura-hero-in">
                <div className="poura-herologo"><img src={logoFull} alt="POURA - Ninte Naadu, Ninte App" /></div>
                <span className="poura-live"><i />LIVE • ATTINGAL</span>
                <h1>Ninte Naadu,<br />Ninte App.</h1>
                <p className="poura-lead">Oru Photo, Oru Click - Ninte Naadu Shariyakum. Road il kuzhy, kettu poya street light, waste koon, pottiya pipe. Report cheyya, Municipality direct aayi kanum.</p>
                <div className="poura-cta">
                    <button type="button" className="poura-btn primary" onClick={() => go('report')}><Icon name="report" size={18} />Ippo Report Cheyya</button>
                    <button type="button" className="poura-btn ghost" onClick={() => go('track')}>Complaint Track Cheyya<Icon name="arrow" size={16} /></button>
                </div>
                <div className="poura-hstats">
                    <div><b>{total}</b><span>Total Reports</span></div>
                    <div><b>{fixed}</b><span>Fixed</span></div>
                    <div><b>{pending}</b><span>Pending</span></div>
                    <div><b>{rate}%</b><span>Fix Rate</span></div>
                </div>
            </div>
        </section>}

        <main className="poura-main">
            {tab === 'home' && <>
                <section className="poura-sec">
                    <h2 className="poura-h">Engane Work Cheyyum</h2>
                    <div className="poura-how">
                        {STEPS.map(([n, t, d]) => <div className="poura-how-c" key={n}><span>{n}</span><b>{t}</b><p>{d}</p></div>)}
                    </div>
                </section>
                <section className="poura-sec">
                    <h2 className="poura-h">Entha Report Cheyyam</h2>
                    <div className="poura-types">
                        {TYPES.map((t) => <button type="button" key={t} className="poura-type-c" onClick={() => { setType(t); go('report'); }}><span className="poura-type-ic"><Icon name={t} size={26} /></span><b>{t}</b></button>)}
                    </div>
                </section>
                <div className="poura-cols">
                    <section className="poura-panel">
                        <h2 className="poura-h">Attingal il Ippo Nadakkunnathu</h2>
                        {list.slice(0, 4)}
                    </section>
                    <section className="poura-panel poura-points">
                        <span className="poura-badge"><Icon name="coin" size={14} />POURA Coins</span>
                        <div className="poura-big">{points}</div>
                        <p>Report cheythal +10 Coins. Fix aayal +50 Coins. Coins kodukku local kadayil free chaya, porotta, movie offer.</p>
                        <div className="poura-bar"><i style={{ width: `${Math.min(100, (points / 200) * 100)}%` }} /></div>
                        <small>{points >= 200 ? 'Ellaa rewards unlock aayi!' : `Adutha reward: ${(REWARDS.find((r) => points < r.cost) as Reward).title} (${(REWARDS.find((r) => points < r.cost) as Reward).cost - points} coins koodi)`}</small>
                        <button type="button" className="poura-btn ghost wide" onClick={() => go('rewards')}>Rewards Kaanu<Icon name="arrow" size={16} /></button>
                    </section>
                </div>
            </>}

            {tab === 'report' && <div className="poura-cols poura-cols-r">
                <section className="poura-panel">
                    <h2 className="poura-h">Puthiya Problem Report Cheyya</h2>
                    <p className="poura-sub">Photo edukku, Type select cheyya, Submit cheyya. 10 Second mathi.</p>
                    <div className="poura-label"><span>1</span>Problem Type Select Cheyya</div>
                    <div className="poura-grid">
                        {TYPES.map((t) => <button key={t} type="button" className={`poura-opt ${type === t ? 'active' : ''}`} onClick={() => setType(t)}><Icon name={t} size={26} /><b>{t}</b></button>)}
                    </div>
                    <label className="poura-label" htmlFor="poura-loc"><span>2</span>Location</label>
                    <select id="poura-loc" className="poura-field" value={loc} onChange={(e) => setLoc(e.target.value)}>
                        {LOCS.map((l) => <option key={l}>{l}</option>)}
                    </select>
                    <div className="poura-label"><span>3</span>Photo</div>
                    <label className="poura-upload">
                        <Icon name="upload" size={26} />
                        <b>Photo Edukku / Upload Cheyya</b>
                        <input type="file" accept="image/*" onChange={onPhoto} />
                        {photo && <img className="show" src={photo} alt="Selected problem" />}
                    </label>
                    <div className="poura-label"><span>4</span>Vivaram</div>
                    <textarea className="poura-field" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Cheriya vivaram... Eg: Kacheri Jn il valiya kuzhy, bike pokan pattunnilla" />
                    <button type="button" className="poura-btn primary wide" onClick={submit}><Icon name="bolt" size={18} />Report Submit Cheyya</button>
                    {toast && <div className="poura-toast" role="status">{toast}</div>}
                    <p className="poura-note">Submit cheythal Municipality nu direct aayi pokum.</p>
                </section>
                <div>
                    {token && <section className="poura-panel poura-success">
                        <span className="poura-okic"><Icon name="check" size={30} /></span>
                        <h2 className="poura-h">Report Success Aayi!</h2>
                        <p>Ninte Token Number</p>
                        <div className="poura-bigtoken">{token}</div>
                        <p>+10 POURA Points kitti!</p>
                        <p className="poura-note">Status track cheyyan Track Tab il poyi Token Number nokku.</p>
                        <button type="button" className="poura-btn primary wide" onClick={() => { setQuery(token); setTracked(undefined); go('track'); }}>Track Cheyya<Icon name="arrow" size={16} /></button>
                    </section>}
                    <section className="poura-panel">
                        <h2 className="poura-h">Recent Reports</h2>
                        {list.slice(0, 3)}
                    </section>
                </div>
            </div>}

            {tab === 'track' && <div className="poura-cols poura-cols-r">
                <section className="poura-panel">
                    <h2 className="poura-h">Ninte Complaint Track Cheyya</h2>
                    <p className="poura-sub">Token Number kodukku, status ippo thanne kaanam.</p>
                    <input className="poura-field" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') track(); }} placeholder="Token Number - Eg: ATR-129" />
                    <button type="button" className="poura-btn primary wide" onClick={track}><Icon name="track" size={18} />Track Cheyya</button>
                    <div className="poura-result">
                        {tracked === null && <p className="poura-err">Token kittiyilla. Eg: ATR-128 try cheyya.</p>}
                        {tracked && <Item r={tracked} detail />}
                    </div>
                </section>
                <section className="poura-panel">
                    <h2 className="poura-h">Ellavarude Reports - LIVE</h2>
                    {list}
                </section>
            </div>}

            {tab === 'rewards' && <>
                <section className="poura-points poura-rhero">
                    <span className="poura-badge"><Icon name="coin" size={14} />Ninte POURA Coins</span>
                    <div className="poura-big">{points}</div>
                    <p>Oro report num 10 Coins. Complaint fix aayal +50 Coins. Coins kodukku Attingal ile kadakalil rewards edukku.</p>
                </section>
                <h2 className="poura-h">Rewards - Coins Kodukku Edukku</h2>
                <div className="poura-rw">
                    {REWARDS.map((r) => <div key={r.cost} className={`poura-rw-c ${points >= r.cost ? 'open' : ''}`}>
                        <span className="poura-type-ic"><Icon name={r.icon} size={26} /></span>
                        <b>{r.title}</b>
                        <small>{r.where}</small>
                        <div className="poura-cost"><Icon name="coin" size={14} />{r.cost} Coins</div>
                        <button type="button" className="poura-btn primary" disabled={points < r.cost} onClick={() => redeem(r)}>{points >= r.cost ? 'Redeem Cheyya' : `${r.cost - points} coins koodi`}</button>
                    </div>)}
                </div>
                {code && <div className="poura-toast" role="status">{code}</div>}
                <p className="poura-note">Partner kadakal sponsor cheyyunna offers aanu. Kadakkarku free advertising, repeat customers. Ellavarkkum win-win. (Demo rewards)</p>
                <section className="poura-tree">
                    <span className="poura-treeic"><Icon name="tree" size={34} /></span>
                    <div>
                        <h2 className="poura-h">Oru Report = Oru Maram</h2>
                        <p>10 report cheythal ninte peril Attingal il oru maram nadum. Ente Maram.</p>
                        <div className="poura-bar big light"><i style={{ width: `${(myReports % 10) * 10}%` }} /></div>
                        <small>{myReports % 10} / 10 reports - {10 - (myReports % 10)} koodi aayal adutha maram. Nattathu: {Math.floor(myReports / 10)}</small>
                    </div>
                </section>
            </>}

            {tab === 'dash' && <>
                <section className="poura-dash">
                    <div className="poura-dash-h">
                        <div>
                            <span className="poura-badge dark"><Icon name="dash" size={14} />Official View - Demo</span>
                            <h2>Municipality Dashboard</h2>
                            <p>Attingal Municipality</p>
                        </div>
                    </div>
                    <div className="poura-kpis">
                        <div><span>Total</span><b>{total}</b></div>
                        <div className="warn"><span>Pending</span><b>{pending}</b></div>
                        <div className="ok"><span>Fixed</span><b>{fixed}</b></div>
                        <div><span>Fix Rate</span><b>{rate}%</b></div>
                    </div>
                    <div className="poura-bar big"><i style={{ width: `${rate}%` }} /></div>
                </section>
                <div className="poura-cols">
                    <section className="poura-panel">
                        <h2 className="poura-h">Urgent - Ippo Cheyyendathu</h2>
                        {list}
                        <button type="button" className="poura-btn warn wide" onClick={markFixed}><Icon name="check" size={18} />First Complaint Fixed Aakku (Demo)</button>
                        {toast && <div className="poura-toast" role="status">{toast}</div>}
                    </section>
                    <section className="poura-panel">
                        <h2 className="poura-h">Top Citizens - POURA Heroes</h2>
                        {[['1', 'Anu - GPTC Attingal', '340'], ['2', 'Adithyan - Kacheri Jn', '280'], ['3', 'Meera - Moonnumukku', '210']].map(([n, name, p]) =>
                            <div className="poura-leader" key={n}><span className={`poura-rank r${n}`}>{n}</span><span>{name}</span><b>{p} coins</b></div>)}
                    </section>
                </div>
            </>}
        </main>

        <footer className="poura-foot">POURA • Made for Attingal • Govt Polytechnic College Attingal • Startup Competition 2026</footer>
    </div>;
}
