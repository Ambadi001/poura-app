import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import logoIcon from './5-logo-icon.png';

// The brand lives in exactly two lines: change them to rename the app everywhere.
// POURA is the product name; the tagline sits under it.
const BRAND = 'POURA';
const BRAND_TAG = 'Ente Naadu, Ente App';

type Status = 'pending' | 'fixed';
type Report = { token: string; type: string; loc: string; desc: string; status: Status; time: string; photo?: string; at?: string; fixedAt?: string };
type Tab = 'home' | 'report' | 'track' | 'rewards' | 'services' | 'svcdash' | 'dash';
type Reward = { cost: number; title: string; where: string; icon: string };
type SvcStatus = 'new' | 'assigned' | 'completed';
type SvcReq = { token: string; provider: string; trade: string; note: string; loc: string; when: string; status: SvcStatus; time: string; at?: string };
const REWARDS: Reward[] = [
    { cost: 50, title: 'Oru Chaya FREE', where: 'Attingal ile local chaya kada', icon: 'cup' },
    { cost: 100, title: 'Oru Porotta + Beef FREE', where: 'Partner hotel, Attingal', icon: 'food' },
    { cost: 200, title: 'Movie Ticket Discount', where: 'Partner theatre', icon: 'ticket' },
];

type Provider = { name: string; trade: string; area: string; phone: string; hours: string };
// Subscription (demo): 14 days free, then Rs 199 a month for unlimited jobs.
const SUB_TRIAL_DAYS = 14;
const SUB_PRICE = 199;
const SUB_PERIOD_DAYS = 30;
// POURA has no real UPI id yet, so this handle is a placeholder and not a payee.
// It must never be swapped for a real one: the payment sheet below is demo only.
const DEMO_UPI = 'poura-demo@demoupi';
const WHEN_OPTS = ['Ippo thanne', 'Inn vaikittu', 'Naale ravile', 'Naale vaikittu'];
const PROVIDERS: Provider[] = [
    { name: 'Manu', trade: 'Plumber', area: 'Attingal', phone: '00000 00001', hours: '8 AM - 7 PM' },
    { name: 'Rajesh', trade: 'Electrician', area: 'Kacheri Jn', phone: '00000 00002', hours: '8 AM - 8 PM' },
    { name: 'Suresh', trade: 'Carpenter', area: 'Moonnumukku', phone: '00000 00003', hours: '9 AM - 6 PM' },
    { name: 'Biju', trade: 'Mason', area: 'Alamcode', phone: '00000 00004', hours: '8 AM - 5 PM' },
    { name: 'Anil', trade: 'Painter', area: 'Chirayinkeezhu Road', phone: '00000 00005', hours: '8 AM - 6 PM' },
    { name: 'Shaji', trade: 'AC and Fridge Repair', area: 'Attingal Bus Stand', phone: '00000 00006', hours: '9 AM - 7 PM' },
    { name: 'Vinod', trade: 'Auto Mechanic', area: 'Kacheri Jn', phone: '00000 00007', hours: '8 AM - 7 PM' },
    { name: 'Lekha', trade: 'Home Nurse', area: 'Attingal', phone: '00000 00008', hours: '24 hours' },
];

const EMERGENCY = [
    { name: 'Police', phone: '112', note: 'All emergencies (ERSS)' },
    { name: 'Ambulance', phone: '108', note: 'Medical emergency' },
    { name: 'Fire', phone: '101', note: 'Fire and rescue' },
    { name: 'Women Helpline', phone: '1091', note: 'Women in distress' },
];

const START: Report[] = [
    { token: 'ATR-128', type: 'Road Kuzhy', loc: 'Kacheri Jn, Attingal', desc: 'Valiya kuzhy, bike pokan pattunnilla', status: 'pending', time: '10 min munpu' },
    { token: 'ATR-127', type: 'Street Light', loc: 'Attingal Bus Stand', desc: '2 divasam aayi light illa, rathri pediyaanu', status: 'pending', time: '1 hr munpu' },
    { token: 'ATR-126', type: 'Waste Koon', loc: 'Moonnumukku', desc: 'Waste 3 divasam aayi korathe illa', status: 'fixed', time: '2 hr munpu' },
    { token: 'ATR-125', type: 'Vellam Leak', loc: 'Govt Polytechnic College, Attingal', desc: 'Pipe pottippoyi, vellam waste aakunnu', status: 'fixed', time: '5 hr munpu' },
];
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak', 'Other'];
const LOCS = ['Kacheri Jn, Attingal', 'Attingal Bus Stand', 'Govt Polytechnic College, Attingal', 'Moonnumukku', 'Alamcode', 'Chirayinkeezhu Road'];

// The report list lives on the server (see api/reports.ts), so a report sent from one
// phone shows up on the Municipality Dashboard on any device. The browser keeps a copy
// only so the app still shows the last known list when the network is down.
const CACHE = 'poura-cache-v1';
const COINS = 'poura-coins-v2';
type Cached = { reports?: Report[] };
type Coins = { points?: number; myReports?: number };
const num = (t: string) => Number(t.replace(/\D/g, '')) || 0;
function readJSON<T>(key: string): T | null {
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function writeJSON(key: string, value: unknown) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked or full */ }
}
function readCache(): Report[] {
    const c = readJSON<Cached>(CACHE);
    return c && Array.isArray(c.reports) ? c.reports.filter((r) => r && typeof r.token === 'string') : [];
}
function writeCache(reports: Report[]) { writeJSON(CACHE, { reports }); }
const CACHE_REQ = 'poura-cache-req-v1';
function readReqCache(): SvcReq[] {
    const c = readJSON<{ requests?: SvcReq[] }>(CACHE_REQ);
    return c && Array.isArray(c.requests) ? c.requests.filter((r) => r && typeof r.token === 'string') : [];
}
function writeReqCache(requests: SvcReq[]) { writeJSON(CACHE_REQ, { requests }); }
// Provider subscriptions: provider key -> the day the paid month runs out ("2025-12-22").
type Subs = Record<string, string>;
const CACHE_SUBS = 'poura-cache-subs-v1';
function readSubsCache(): Subs {
    const c = readJSON<Subs>(CACHE_SUBS);
    if (!c || typeof c !== 'object' || Array.isArray(c)) return {};
    const out: Subs = {};
    Object.keys(c).forEach((k) => { if (typeof c[k] === 'string' && c[k]) out[k] = c[k]; });
    return out;
}
function writeSubsCache(subs: Subs) { writeJSON(CACHE_SUBS, subs); }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dayMonth(d: Date) { return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }
function jobsWord(n: number) { return `${n} job${n === 1 ? '' : 's'}`; }
function isoDay(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
// The demo complaints always stay in the list, newest first, without duplicates.
function withDemo(mine: Report[]): Report[] {
    const have = new Set(mine.map((r) => r.token));
    return [...mine, ...START.filter((r) => !have.has(r.token))].sort((a, b) => num(b.token) - num(a.token));
}
function clock(): string {
    const d = new Date();
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    const h = d.getHours();
    return `${d.getDate()} ${mon}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

// Photo relevance check. A real image model (CLIP) runs in the browser, so there is no
// API key and no paid service. It is deliberately biased to accept: a photo is only
// rejected when the model is clearly more confident that it is a selfie, a screenshot or
// document, or an indoor scene. If the model cannot load, the photo is accepted.
const CIVIC_LABELS = [
    'a photo of a pothole on a road',
    'a damaged road with cracks and holes',
    'standing water or a flooded street',
    'a pile of garbage on a street',
    'an overflowing drain or an open manhole',
    'a broken or damaged street light',
    'damaged public property or a broken bench',
    'waste dumped beside a road',
];
const OFF_LABELS = [
    'a selfie of a person',
    'a close up photo of a persons face',
    'a screenshot of a phone screen',
    'a screenshot of a text document',
    'a page of a document with text',
    'an indoor room inside a house',
    'food on a plate',
];
type Verdict = 'idle' | 'busy' | 'ok' | 'off' | 'unknown';
let checker: Promise<any> | null = null;
function loadChecker(): Promise<any> {
    if (!checker) {
        checker = (async () => {
            const mod: any = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
            mod.env.allowLocalModels = false;
            return await mod.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32');
        })();
    }
    return checker;
}
async function photoVerdict(dataUrl: string): Promise<Verdict> {
    try {
        const clf = await loadChecker();
        const out: Array<{ label: string; score: number }> = await clf(dataUrl, [...CIVIC_LABELS, ...OFF_LABELS]);
        let civic = 0;
        let off = 0;
        for (const o of out) {
            if (CIVIC_LABELS.indexOf(o.label) >= 0) civic = Math.max(civic, o.score);
            else off = Math.max(off, o.score);
        }
        return off > civic && off >= 0.35 ? 'off' : 'ok';
    } catch {
        return 'unknown';
    }
}

// The same photo model, asked a second question: which of the five problem types is this?
// It only ever suggests. If the model is slow, offline or unsure, it returns null and the
// form stays exactly as it was, with nothing picked.
const TYPE_PROMPTS: Record<string, string> = {
    'Road Kuzhy': 'a pothole or a broken road surface with cracks and holes',
    'Street Light': 'a broken street light or a dark street lamp post',
    'Waste Koon': 'a pile of garbage or waste dumped on the street',
    'Vellam Leak': 'a water pipe leak, standing water or a flooded road',
    'Other': 'a damaged bench, sign board or other broken public property',
};
async function photoType(dataUrl: string): Promise<string | null> {
    try {
        const clf = await loadChecker();
        const labels = TYPES.map((t) => TYPE_PROMPTS[t]);
        const out: Array<{ label: string; score: number }> = await clf(dataUrl, labels);
        const sorted = out.slice().sort((a, b) => b.score - a.score);
        const top = sorted[0];
        if (!top || top.score < 0.33) return null;
        const i = labels.indexOf(top.label);
        return i >= 0 ? TYPES[i] : null;
    } catch {
        return null;
    }
}

function Icon({ name, size = 22 }: { name: string; size?: number }) {
    const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
    switch (name) {
        case 'Road Kuzhy': return <svg {...p}><path d="M3 18h18" /><path d="M5 18c0-3 3-5 7-5s7 2 7 5" /><path d="M8 9l1.5-4M12 9V4M16 9l-1.5-4" /></svg>;
        case 'Street Light': return <svg {...p}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></svg>;
        case 'Waste Koon': return <svg {...p}><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
        case 'Vellam Leak': return <svg {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></svg>;
        case 'Other': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>;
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
        case 'services': return <svg {...p}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.3-.7-.7-2.3z" /></svg>;
        case 'phone': return <svg {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>;
        case 'bolt': return <svg {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>;
        default: return null;
    }
}

function Item({ r, detail, onFix, dupes }: { r: Report; detail?: boolean; onFix?: (r: Report) => void; dupes?: number }) {
    const fixed = r.status === 'fixed';
    return <div className={`poura-item ${fixed ? 'is-fixed' : 'is-pending'}`}>
        <div className="poura-item-ic"><Icon name={r.type} /></div>
        <div className="poura-item-body">
            <div className="poura-item-top"><b>{r.type}</b><span className="poura-token">{r.token}</span></div>
            <div className="poura-item-meta"><Icon name="pin" size={13} />{r.loc}<span className="poura-dot" />{r.time}</div>
            <div className="poura-item-desc">{r.desc}</div>
            {!fixed && dupes && dupes > 1 ? <div style={{ fontSize: 12, fontWeight: 700, color: '#b45309', marginTop: 3 }}>{dupes} per also report cheythittundu</div> : null}
            {r.photo && <img src={r.photo} alt={`Photo - ${r.type}`} style={{ display: 'block', width: '100%', maxWidth: 240, marginTop: 7, borderRadius: 10, border: '1px solid #e5eaf2' }} />}
            <span className={`poura-tag ${fixed ? 'done' : 'wait'}`}>
                <Icon name={fixed ? 'check' : 'clock'} size={12} />
                {fixed ? (detail ? 'FIXED - Work Kazhinju' : 'FIXED') : (detail ? 'PENDING - Municipality Kandittu Undu' : 'PENDING')}
            </span>
            {onFix && !fixed && <button type="button" onClick={() => onFix(r)} style={{ marginTop: 8, minHeight: 32, padding: '5px 14px', borderRadius: 999, border: 0, background: 'linear-gradient(96deg,#0f766e,#0ea5e9)', color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}>Fix Aakku</button>}
            {detail && <div className="poura-steps">
                <div className="poura-step on"><i />Reported</div>
                <div className="poura-step on"><i />Municipality Kandu</div>
                <div className={`poura-step ${fixed ? 'on' : ''}`}><i />Fixed</div>
            </div>}
        </div>
    </div>;
}

// The one brand lockup. Header, hero and footer all render this component;
// only the scale changes, so the app presents a single brand treatment.
function Brand({ tone = 'light', size = 'sm', sub }: { tone?: 'light' | 'dark'; size?: 'sm' | 'lg'; sub?: string }) {
    return <span className={`poura-brandmark ${size === 'lg' ? 'lg' : 'sm'} ${tone === 'dark' ? 'on-dark' : ''}`}>
        <span className="poura-brandmark-ic"><img src={logoIcon} alt="" /></span>
        <span className="poura-brandmark-tx"><b>{BRAND}</b><small>{sub || BRAND_TAG}</small></span>
    </span>;
}

const STEPS: [string, string, string][] = [
    ['01', 'Photo edukku', 'Road il kuzhy, light, waste, vellam leak. Ethu problem aayalum oru photo mathi.'],
    ['02', 'Report cheyya', 'Type select cheyya, location kodukku, submit. 10 second mathi, token number kittum.'],
    ['03', 'Municipality fix cheyyum', 'Dashboard il complaint kaanum. Status live aayi track cheyyam, report cheythal POURA Coins kittum.'],
];

// Two separate gates, two separate lists, and the server is the one that enforces them.
// The allow-lists live in api/reports.ts. This file only shows the login box and keeps
// the token the server hands back; every read and every change is checked there, so a
// browser that hides a tab does not hide the data.
type Session = { email: string; token: string };
const MUNI_KEY = 'poura-muni-admin';
const SVC_KEY = 'poura-svc-admin';
function readSession(key: string): Session | null {
    try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const s = JSON.parse(raw) as Session;
        return s && typeof s.token === 'string' && s.token && typeof s.email === 'string' ? s : null;
    } catch { return null; }
}
function writeSession(key: string, s: Session | null) {
    try { if (s) sessionStorage.setItem(key, JSON.stringify(s)); else sessionStorage.removeItem(key); } catch { /* storage blocked */ }
}
// Reports that came in before this list, so the totals keep the app's history.
const HIST_TOTAL = 124;
const HIST_FIXED = 82;

// ---------- Municipality dashboard extras: map and impact (demo) ----------
// Both panels only read the complaints the dashboard already holds. Nothing here
// writes anything, and if the map library or its tiles never arrive the panel falls
// back to a drawn diagram of the town, so it can never sit on stage as an empty box.

const TYPE_COLOR: Record<string, string> = {
    'Road Kuzhy': '#dc2626',
    'Street Light': '#f59e0b',
    'Waste Koon': '#10b981',
    'Vellam Leak': '#0ea5e9',
    'Other': '#7c3aed',
};
const TOWN: [number, number] = [8.6982, 76.8137];
// Approximate spots for the place names this app already uses. Kacheri Jn, the bus stand,
// the polytechnic, Alamcode and Chirayinkeezhu Road come from a geocoder; Moonnumukku is
// hand-placed because the geocoder only knows a far-away namesake. Demo map only.
const SPOTS: Record<string, [number, number]> = {
    'Kacheri Jn, Attingal': [8.6985, 76.8136],
    'Attingal Bus Stand': [8.6943, 76.8191],
    'Govt Polytechnic College, Attingal': [8.6888, 76.8283],
    'Moonnumukku': [8.7045, 76.8205],
    'Alamcode': [8.6873, 76.8087],
    'Chirayinkeezhu Road': [8.6966, 76.8129],
};

// A place name we do not know still gets a spot near the town instead of being dropped.
function spotFor(loc: string): [number, number] {
    const key = String(loc || '').trim();
    if (SPOTS[key]) return SPOTS[key];
    const lower = key.toLowerCase();
    const near = Object.keys(SPOTS).find((k) => lower && (k.toLowerCase().indexOf(lower) >= 0 || lower.indexOf(k.toLowerCase()) >= 0));
    if (near) return SPOTS[near];
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 9973;
    return [TOWN[0] + ((h % 17) - 8) * 0.0011, TOWN[1] + ((Math.floor(h / 17) % 17) - 8) * 0.0011];
}

// One pin per place and type, with a count when several complaints share a spot.
type Pin = { loc: string; type: string; lat: number; lon: number; n: number; vx?: number; vy?: number };
function pinsFrom(reports: Report[]): Pin[] {
    const out: Pin[] = [];
    reports.forEach((r) => {
        const spot = spotFor(r.loc);
        const hit = out.find((p) => p.loc === r.loc && p.type === r.type);
        if (hit) hit.n += 1;
        else out.push({ loc: r.loc, type: r.type, lat: spot[0], lon: spot[1], n: 1 });
    });
    // One place can carry more than one kind of complaint (Kacheri Jn has three). Those pins
    // would sit exactly on top of each other and hide each other on stage, so fan them out on
    // a small ring around the spot. 0.0026 degrees is about 290 m, roughly 29 px at zoom 14.
    const bySpot: Record<string, Pin[]> = {};
    out.forEach((p) => {
        const key = p.lat.toFixed(4) + ',' + p.lon.toFixed(4);
        (bySpot[key] = bySpot[key] || []).push(p);
    });
    Object.keys(bySpot).forEach((key) => {
        const list = bySpot[key];
        if (list.length < 2) return;
        list.forEach((p, i) => {
            const a = (Math.PI * 2 * i) / list.length - Math.PI / 2;
            p.lat += Math.sin(a) * 0.0026;
            p.lon += Math.cos(a) * 0.0026;
            // The drawn view uses its own 100-unit box: 0.04 degrees of longitude across it,
            // so the same ring is about 6.5 units there.
            p.vx = Math.cos(a) * 6.5;
            p.vy = Math.sin(a) * 6.5;
        });
    });
    return out;
}

function esc(s: unknown): string {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

// The fallback the panel shows until real tiles have painted: the town as a drawn diagram.
function DotMap({ pins }: { pins: Pin[] }) {
    const latMin = 8.678;
    const latMax = 8.714;
    const lonMin = 76.798;
    const lonMax = 76.838;
    const px = (lon: number) => ((lon - lonMin) / (lonMax - lonMin)) * 100;
    const py = (lat: number) => 100 - ((lat - latMin) / (latMax - latMin)) * 100;
    return <svg viewBox="0 0 100 100" style={{ width: '100%', height: 300, display: 'block', background: '#eef2f7' }} role="img" aria-label="Attingal complaint map, drawn diagram of the town">
        <path d="M0 64 L100 52" stroke="#cbd5e1" strokeWidth="1.8" />
        <path d="M40 0 L46 100" stroke="#cbd5e1" strokeWidth="1.8" />
        <path d="M0 22 L100 32" stroke="#dde5ee" strokeWidth="1.2" />
        <path d="M0 86 L100 78" stroke="#dde5ee" strokeWidth="1.2" />
        <text x="50" y="97" textAnchor="middle" fontSize="3.2" fill="#94a3b8" fontWeight="700">ATTINGAL - DRAWN VIEW (MAP TILES UNAVAILABLE)</text>
        {pins.map((p) => <g key={p.loc + '|' + p.type}>
            <circle cx={px(p.lon) + (p.vx || 0)} cy={py(p.lat) + (p.vy || 0)} r={p.n > 1 ? 3.7 : 2.9} fill={TYPE_COLOR[p.type] || '#7c3aed'} stroke="#fff" strokeWidth="0.9" />
            {p.n > 1 && <text x={px(p.lon) + (p.vx || 0)} y={py(p.lat) + (p.vy || 0) + 1.3} textAnchor="middle" fontSize="3" fill="#fff" fontWeight="800">{p.n}</text>}
        </g>)}
    </svg>;
}

function MuniMap({ reports }: { reports: Report[] }) {
    const pins = useMemo(() => pinsFrom(reports), [reports]);
    const [mode, setMode] = useState<'dots' | 'map'>('dots');
    const box = useRef<HTMLDivElement | null>(null);
    const map = useRef<any>(null);
    const layer = useRef<any>(null);

    useEffect(() => {
        let dead = false;
        const build = () => {
            const L = (window as any).L;
            if (dead || !L || !box.current || map.current) return;
            try {
                const m = L.map(box.current, { zoomControl: false, scrollWheelZoom: false });
                m.setView(TOWN, 14);
                const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' });
                let shown = false;
                tiles.on('load', () => { if (!dead && !shown) { shown = true; setMode('map'); } });
                tiles.on('tileerror', () => { /* stay on the drawn diagram */ });
                tiles.addTo(m);
                map.current = m;
                layer.current = L.layerGroup().addTo(m);
            } catch {
                setMode('dots');
            }
        };
        const w = window as any;
        if (w.L) build();
        else {
            const css = document.createElement('link');
            css.rel = 'stylesheet';
            css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
            document.head.appendChild(css);
            const js = document.createElement('script');
            js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
            js.async = true;
            js.onload = () => { if (!dead) build(); };
            document.head.appendChild(js);
        }
        return () => { dead = true; };
    }, []);

    useEffect(() => {
        const L = (window as any).L;
        const m = map.current;
        const g = layer.current;
        if (!L || !m || !g) return;
        g.clearLayers();
        pins.forEach((p) => {
            const size = p.n > 1 ? 28 : 22;
            const icon = L.divIcon({
                className: '',
                html: '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + (TYPE_COLOR[p.type] || '#7c3aed') + ';color:#fff;display:flex;align-items:center;justify-content:center;font:800 12px system-ui;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,.35)">' + (p.n > 1 ? p.n : '') + '</div>',
                iconSize: [size, size],
                iconAnchor: [size / 2, size / 2],
            });
            L.marker([p.lat, p.lon], { icon, title: p.loc })
                .addTo(g)
                .bindPopup('<b>' + esc(p.type) + '</b><br/>' + esc(p.loc) + (p.n > 1 ? '<br/>' + p.n + ' complaints' : ''));
        });
        if (mode === 'map') setTimeout(() => { try { m.invalidateSize(); } catch { /* ignore */ } }, 60);
    }, [pins, mode]);

    return <div style={{ position: 'relative', height: 300, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)' }}>
        <div ref={box} style={{ position: 'absolute', inset: 0, zIndex: 1 }} />
        {mode !== 'map' && <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}><DotMap pins={pins} /></div>}
    </div>;
}

// Numbers here are counted from the complaints on this dashboard. Anything that cannot be
// counted honestly says so in words instead of showing a made-up figure.
// Average fix time in words a person would say out loud: minutes under an hour,
// hours after that, days after a day. Never "0.0 h" for a fix that took seconds.
function fixTime(hours: number): string {
    const mins = hours * 60;
    if (mins < 1) return 'under 1 min';
    if (mins < 60) return Math.round(mins) + ' min';
    if (hours < 24) {
        const h = Math.round(hours * 10) / 10;
        return (Number.isInteger(h) ? h.toFixed(0) : h.toFixed(1)) + ' h';
    }
    const d = Math.round((hours / 24) * 10) / 10;
    return (Number.isInteger(d) ? d.toFixed(0) : d.toFixed(1)) + (d === 1 ? ' day' : ' days');
}

function MuniImpact({ reports }: { reports: Report[] }) {
    const byType = TYPES.map((t) => ({ t, n: reports.filter((r) => r.type === t).length }));
    const most = Math.max(1, ...byType.map((b) => b.n));
    const when = (r: Report) => (typeof r.at === 'string' ? new Date(r.at).getTime() : NaN);
    const dated = reports.filter((r) => !isNaN(when(r)));
    const day = 86400000;
    const now = Date.now();
    const thisWeek = dated.filter((r) => now - when(r) <= 7 * day).length;
    const lastWeek = dated.filter((r) => { const age = now - when(r); return age > 7 * day && age <= 14 * day; }).length;
    const timed = dated.filter((r) => r.status === 'fixed' && typeof r.fixedAt === 'string' && !isNaN(new Date(r.fixedAt as string).getTime()));
    const avgH = timed.length
        ? timed.reduce((a, r) => a + (new Date(r.fixedAt as string).getTime() - when(r)), 0) / timed.length / 3600000
        : null;
    const diff = thisWeek - lastWeek;

    return <div>
        <div style={{ display: 'grid', gap: 6 }}>
            {byType.map((b) => <div key={b.t} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 92, fontSize: 11.5, fontWeight: 700, color: '#475569' }}>{b.t}</span>
                <span style={{ flex: 1, height: 9, borderRadius: 999, background: '#eef2f7', overflow: 'hidden' }}>
                    <i style={{ display: 'block', height: '100%', width: `${(b.n / most) * 100}%`, background: TYPE_COLOR[b.t], borderRadius: 999 }} />
                </span>
                <b style={{ fontSize: 12.5, color: '#0b1220', minWidth: 16, textAlign: 'right' }}>{b.n}</b>
            </div>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 12, padding: '8px 10px' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>Filed this week</span>
                <b style={{ display: 'block', fontSize: 20, color: '#0b1220' }}>{thisWeek}</b>
                <small style={{ fontSize: 11, color: '#64748b' }}>last week {lastWeek}{diff === 0 ? '' : diff > 0 ? ` (+${diff})` : ` (${diff})`}</small>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 12, padding: '8px 10px' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>Average time to fix</span>
                <b style={{ display: 'block', fontSize: 20, color: '#0b1220' }}>{avgH === null ? 'Not measured yet' : fixTime(avgH)}</b>
                <small style={{ fontSize: 11, color: '#64748b' }}>
                    {avgH === null
                        ? 'POURA only starts timing a fix when it is marked fixed, so there is no honest average to show yet.'
                        : `from ${timed.length} fixed complaint${timed.length === 1 ? '' : 's'}`}
                </small>
            </div>
        </div>
        <p className="poura-note" style={{ marginTop: 10, marginBottom: 0 }}>
            Counted from the complaints on this dashboard. Week and time figures use only the ones that carry a stored date.
        </p>
    </div>;
}

export function App() {
    // Municipality session and services session are separate: one login never opens the other.
    const [muniSess, setMuniSess] = useState<Session | null>(() => readSession(MUNI_KEY));
    const muniAdmin = !!muniSess;
    const [muniEmail, setMuniEmail] = useState('');
    const [muniErr, setMuniErr] = useState('');
    async function muniLogin() {
        const who = muniEmail.trim().toLowerCase();
        setMuniErr('');
        try {
            const r = await fetch('/api/reports', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ kind: 'login', scope: 'muni', email: who }),
            });
            const j = await r.json().catch(() => null);
            if (r.ok && j && typeof j.token === 'string') {
                const s: Session = { email: who, token: j.token };
                setMuniSess(s); writeSession(MUNI_KEY, s); setMuniEmail(''); setSync('loading');
                pull('muni', s);
                return;
            }
            setMuniErr(r.status === 403 ? 'Ee email ku municipality access illa.' : 'Server connect cheyyan pattunnilla. Onnu kazhinju try cheyya.');
        } catch {
            setMuniErr('Server connect cheyyan pattunnilla. Onnu kazhinju try cheyya.');
        }
    }
    function muniLogout() {
        writeSession(MUNI_KEY, null);
        setMuniSess(null); setTab('home');
    }
    const [svcSess, setSvcSess] = useState<Session | null>(() => readSession(SVC_KEY));
    const svcAdmin = !!svcSess;
    const [svcEmail, setSvcEmail] = useState('');
    const [svcErr, setSvcErr] = useState('');
    async function svcLogin() {
        const who = svcEmail.trim().toLowerCase();
        setSvcErr('');
        try {
            const r = await fetch('/api/reports', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ kind: 'login', scope: 'svc', email: who }),
            });
            const j = await r.json().catch(() => null);
            if (r.ok && j && typeof j.token === 'string') {
                const s: Session = { email: who, token: j.token };
                setSvcSess(s); writeSession(SVC_KEY, s); setSvcEmail(''); setSync('loading');
                pull('svc', s);
                return;
            }
            setSvcErr(r.status === 403 ? 'Ee email ku services access illa.' : 'Server connect cheyyan pattunnilla. Onnu kazhinju try cheyya.');
        } catch {
            setSvcErr('Server connect cheyyan pattunnilla. Onnu kazhinju try cheyya.');
        }
    }
    function svcLogout() {
        writeSession(SVC_KEY, null);
        setSvcSess(null); setTab('services');
    }
    const [tab, setTab] = useState<Tab>('home');
    const [reports, setReports] = useState<Report[]>(() => withDemo(readCache()));
    const [requests, setRequests] = useState<SvcReq[]>(() => readReqCache());
    const [subs, setSubs] = useState<Subs>(() => readSubsCache());
    const [payFor, setPayFor] = useState('');
    const [points, setPoints] = useState<number>(() => { const c = readJSON<Coins>(COINS); return c && typeof c.points === 'number' ? c.points : 0; });
    const [myReports, setMyReports] = useState<number>(() => { const c = readJSON<Coins>(COINS); return c && typeof c.myReports === 'number' ? c.myReports : 0; });
    const [code, setCode] = useState('');
    const [sync, setSync] = useState<'loading' | 'live' | 'cached'>('loading');
    const [syncedAt, setSyncedAt] = useState('');

    useEffect(() => { writeJSON(COINS, { points, myReports }); }, [points, myReports]);

    // Pull this dashboard's side of the store. The server decides what a session may see,
    // so a Municipality session never receives provider jobs and a Services session never
    // receives civic complaints. If it fails we keep showing the last known list.
    const pull = useCallback(async (role: 'muni' | 'svc', sess: Session | null) => {
        if (!sess) { setSync('cached'); return false; }
        try {
            const r = await fetch('/api/reports', { cache: 'no-store', headers: { authorization: 'Bearer ' + sess.token } });
            if (r.status === 401 || r.status === 403) {
                // The session expired or was revoked: drop it and show the login again.
                if (role === 'muni') { writeSession(MUNI_KEY, null); setMuniSess(null); }
                else { writeSession(SVC_KEY, null); setSvcSess(null); }
                setSync('cached');
                return false;
            }
            if (!r.ok) throw new Error('http ' + r.status);
            const j = await r.json();
            if (role === 'muni') {
                const list: Report[] = Array.isArray(j.reports) ? j.reports.filter((x: Report) => x && typeof x.token === 'string') : [];
                // Keep anything submitted here that the server has not echoed back yet.
                const seen = new Set(list.map((x) => x.token));
                const mine = localRef.current.filter((x) => !seen.has(x.token));
                localRef.current = mine;
                setReports(withDemo([...list, ...mine]));
                writeCache([...list, ...mine]);
            } else {
                const reqs: SvcReq[] = Array.isArray(j.requests) ? j.requests.filter((x: SvcReq) => x && typeof x.token === 'string') : [];
                setRequests(reqs);
                writeReqCache(reqs);
                const sv = j.subs && typeof j.subs === 'object' && !Array.isArray(j.subs) ? (j.subs as Subs) : {};
                const clean: Subs = {};
                Object.keys(sv).forEach((k) => { if (typeof sv[k] === 'string' && sv[k]) clean[k] = sv[k]; });
                setSubs(clean);
                writeSubsCache(clean);
            }
            setSync('live');
            setSyncedAt(clock());
            return true;
        } catch {
            setSync('cached');
            return false;
        }
    }, []);

    // The citizen side never reads the store: it shows the report it just filed (kept on
    // this phone) plus the demo rows. Only a signed-in dashboard pulls anything.
    useEffect(() => {
        if (muniSess) pull('muni', muniSess);
        else if (svcSess) pull('svc', svcSess);
    }, []);

    // Warm the photo checker up as soon as the Report tab opens.
    useEffect(() => { if (tab === 'report') loadChecker().catch(() => { /* offline: accept */ }); }, [tab]);

    // Staff open the Dashboard on other phones, so refresh it while it is open.
    useEffect(() => {
        const role: 'muni' | 'svc' | null = tab === 'dash' && muniAdmin ? 'muni' : tab === 'svcdash' && svcAdmin ? 'svc' : null;
        if (!role) return;
        const sess = role === 'muni' ? muniSess : svcSess;
        pull(role, sess);
        const id = window.setInterval(() => { pull(role, sess); }, 12000);
        return () => window.clearInterval(id);
    }, [tab, muniAdmin, svcAdmin, muniSess, svcSess, pull]);
    const [type, setType] = useState(TYPES[0]);
    const [loc, setLoc] = useState(LOCS[0]);
    const [desc, setDesc] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [autoType, setAutoType] = useState<string | null>(null);
    const [check, setCheck] = useState<Verdict>('idle');
    const localRef = useRef<Report[]>([]);
    const [token, setToken] = useState<string | null>(null);
    const [dupe, setDupe] = useState(0);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<'all' | 'pending' | 'fixed'>('all');
    const [svcFilter, setSvcFilter] = useState<'all' | 'open' | 'done'>('all');
    const [tracked, setTracked] = useState<Report | null | undefined>(undefined);
    const [toast, setToast] = useState('');

    const total = HIST_TOTAL + reports.length;
    const fixed = HIST_FIXED + reports.filter((r) => r.status === 'fixed').length;
    const pending = total - fixed;
    const rate = total ? Math.round((fixed / total) * 100) : 0;
    const svcDone = requests.filter((r) => r.status === 'completed');
    const svcOpen = requests.filter((r) => r.status !== 'completed').length;
    // Each provider: real job counts, plus where their subscription stands.
    // The trial starts on the day of their first job, which is the day POURA started sending them work.
    const providerStats = PROVIDERS.map((p) => {
        const key = p.name + ' - ' + p.trade;
        const mine = requests.filter((r) => r.provider === key);
        const done = mine.filter((r) => r.status === 'completed').length;
        const firstAt = mine.reduce((acc: number, r) => { const t = r.at ? new Date(r.at).getTime() : 0; return t && (!acc || t < acc) ? t : acc; }, 0);
        const now = Date.now();
        const trialEnds = (firstAt || now) + SUB_TRIAL_DAYS * 86400000;
        const paidTill = subs[key] ? new Date(subs[key] + 'T23:59:59').getTime() : 0;
        const state: 'trial' | 'active' | 'due' = paidTill > now ? 'active' : trialEnds > now ? 'trial' : 'due';
        return {
            key,
            received: mine.length,
            done,
            open: mine.length - done,
            state,
            daysLeft: Math.max(0, Math.ceil((trialEnds - now) / 86400000)),
            paidTill: paidTill ? new Date(paidTill) : null,
        };
    }).filter((x) => x.received > 0).sort((a, b) => b.open - a.open || b.received - a.received);
    const trialCount = providerStats.filter((p) => p.state === 'trial').length;
    const activeCount = providerStats.filter((p) => p.state === 'active').length;
    const mrr = activeCount * SUB_PRICE;

    const go = (t: Tab) => { setTab(t); setToast(''); window.scrollTo(0, 0); };

    async function submit() {
        if (check === 'busy') { setToast('Photo check nadakkunnu, onnu kazhiyatte.'); return; }
        if (photo && check === 'idle') {
            const v = await photoVerdict(photo);
            setCheck(v);
            if (v === 'off') { setToast('Ee photo civic problem aayi thonunnilla. Vere photo try cheyya.'); return; }
        }
        if (photo && check === 'off') { setToast('Ee photo civic problem aayi thonunnilla. Vere photo try cheyya.'); return; }
        const text = desc || 'Photo il kaanunna problem';
        let rec: Report | null = null;
        let sent = true;
        try {
            const r = await fetch('/api/reports', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ type, loc, desc: text, photo: photo || undefined }),
            });
            const j = await r.json().catch(() => null);
            if (r.ok && j && j.report) rec = j.report as Report; else sent = false;
        } catch { sent = false; }
        if (!rec) {
            const local = readCache().filter((x) => !START.some((d) => d.token === x.token));
            const nums = local.map((x) => num(x.token));
            const nextN = Math.max(128, ...nums) + 1;
            rec = { token: 'ATR-' + nextN, type, loc, desc: text, status: 'pending', time: clock(), photo: photo || undefined };
            writeCache([rec, ...local]);
        }
        const made = rec;
        localRef.current = [made, ...localRef.current];
        setReports((prev) => withDemo([made, ...prev.filter((x) => x.token !== made.token)]));
        setPoints(points + 10);
        setMyReports(myReports + 1);
        setToken(made.token);
        setDupe(withDemo([made, ...reports]).filter((x) => x.type === made.type && x.loc === made.loc && x.status === 'pending').length);
        const n = myReports + 1;
        setToast(sent
            ? (n >= 10 && n % 10 === 0 ? `Success! Token: ${made.token} | +10 Coins | Oru Maram nadum!` : `Success! Token: ${made.token} | +10 Coins!`)
            : `Token: ${made.token} | Server ilekku pokunnilla, ithu ee phone il mathram save aayi.`);
        setDesc('');
        setPhoto(null);
        setAutoType(null);
        setCheck('idle');
    }
    function track() {
        const v = query.trim().toUpperCase();
        setTracked(reports.find((r) => r.token === v) ?? null);
    }
    // Mark one complaint fixed from its own row. The row is the only place this can be
    // pressed, and it disappears the moment the row is fixed, so a complaint can never be
    // counted twice.
    async function fixReport(r: Report) {
        if (r.status !== 'pending') return;
        const isDemoRow = START.some((d) => d.token === r.token);
        setReports((prev) => prev.map((x) => (x.token === r.token ? { ...x, status: 'fixed' as Status, fixedAt: new Date().toISOString() } : x)));
        writeCache(readCache().map((x) => (x.token === r.token ? { ...x, status: 'fixed' as Status, fixedAt: new Date().toISOString() } : x)));
        if (tracked && tracked.token === r.token) setTracked({ ...tracked, status: 'fixed' });
        setToast(`${r.token} Fixed aakki.`);
        if (isDemoRow) return; // demo rows live on this phone only
        try {
            const res = await fetch('/api/reports', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (muniSess ? muniSess.token : '') },
                body: JSON.stringify({ token: r.token, status: 'fixed' }),
            });
            if (!res.ok) throw new Error('fail');
        } catch {
            setToast(`${r.token} ee phone il mathram fixed aayi. Server ilekku pokunnilla.`);
        }
    }
    const [svcProvider, setSvcProvider] = useState<Provider | null>(null);
    const [svcNote, setSvcNote] = useState('');
    const [svcLoc, setSvcLoc] = useState(LOCS[0]);
    const [svcWhen, setSvcWhen] = useState(WHEN_OPTS[0]);
    const [svcRef, setSvcRef] = useState('');
    const [svcBusy, setSvcBusy] = useState(false);

    async function sendService() {
        if (!svcProvider || svcBusy) return;
        if (!svcNote.trim()) { setToast('Problem onnu ezhuthu, appo request provider ku pokum.'); return; }
        setSvcBusy(true);
        try {
            const r = await fetch('/api/reports', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    kind: 'service',
                    provider: svcProvider.name + ' - ' + svcProvider.trade,
                    trade: svcProvider.trade,
                    note: svcNote.trim(),
                    loc: svcLoc,
                    when: svcWhen,
                }),
            });
            const j = await r.json().catch(() => null);
            if (!r.ok || !j || !j.request) throw new Error('fail');
            const rec = j.request as SvcReq;
            setRequests((prev) => [rec, ...prev.filter((x) => x.token !== rec.token)]);
            writeReqCache([rec, ...readReqCache().filter((x) => x.token !== rec.token)]);
            setSvcRef(rec.token);
            setSvcNote('');
            setToast(`Request poyi! Reference ${rec.token}.`);
        } catch {
            setToast('Server ilekku pokunnilla. Onnu kazhinju try cheyya.');
        } finally {
            setSvcBusy(false);
        }
    }

    async function moveService(r: SvcReq) {
        if (r.status === 'completed') return;
        const next: SvcStatus = r.status === 'new' ? 'assigned' : 'completed';
        setRequests((prev) => prev.map((x) => (x.token === r.token ? { ...x, status: next } : x)));
        writeReqCache(readReqCache().map((x) => (x.token === r.token ? { ...x, status: next } : x)));
        try {
            await fetch('/api/reports', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (svcSess ? svcSess.token : '') },
                body: JSON.stringify({ kind: 'service', token: r.token, status: next }),
            });
        } catch {
            /* stays moved on this phone only */
        }
    }

    // Demo billing: marks the month paid here and on the server so the row reads Active.
    // No money moves and no real UPI id is involved.
    async function markPaid(key: string) {
        const until = isoDay(new Date(Date.now() + SUB_PERIOD_DAYS * 86400000));
        setSubs((prev) => { const next = { ...prev, [key]: until }; writeSubsCache(next); return next; });
        setPayFor('');
        setToast(`Demo payment: ${key} active till ${dayMonth(new Date(until + 'T12:00:00'))}. Rs ${SUB_PRICE} month, unlimited jobs.`);
        try {
            await fetch('/api/reports', {
                method: 'PATCH',
                headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (svcSess ? svcSess.token : '') },
                body: JSON.stringify({ kind: 'sub', provider: key, until }),
            });
        } catch {
            /* stays marked on this phone only */
        }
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
        rd.onload = () => {
            const src = String(rd.result);
            const img = new Image();
            img.onload = () => {
                const s2 = Math.min(1, 900 / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * s2);
                c.height = Math.round(img.height * s2);
                const ctx = c.getContext('2d');
                if (!ctx) {
                    setPhoto(src); setCheck('busy');
                    photoVerdict(src).then(setCheck);
                    photoType(src).then((t) => { if (t) { setAutoType(t); setType(t); } });
                    return;
                }
                ctx.drawImage(img, 0, 0, c.width, c.height);
                let small = src;
                try { small = c.toDataURL('image/jpeg', 0.72); } catch { /* keep original */ }
                setPhoto(small);
                setCheck('busy');
                photoVerdict(small).then(setCheck);
                photoType(small).then((t) => { if (t) { setAutoType(t); setType(t); } });
            };
            img.onerror = () => {
                setPhoto(src); setCheck('busy');
                photoVerdict(src).then(setCheck);
                photoType(src).then((t) => { if (t) { setAutoType(t); setType(t); } });
            };
            img.src = src;
        };
        rd.readAsDataURL(f);
    }

    // The public feed shows the real reports. The four built-in demo rows carry no photo,
    // so they stay off it; the dashboard still counts them.
    const list = reports.filter((r) => !START.some((d) => d.token === r.token)).map((r) => <Item key={r.token} r={r} />);
    const spotCount = (r: Report) => reports.filter((x) => x.type === r.type && x.loc === r.loc && x.status === 'pending').length;
    const dashList = reports.filter((r) => filter === 'all' || r.status === filter).map((r) => <Item key={r.token} r={r} onFix={fixReport} dupes={spotCount(r)} />);
    const shownJobs = requests
        .filter((r) => svcFilter === 'all' || (svcFilter === 'open' ? r.status !== 'completed' : r.status === 'completed'))
        .map((r) => <div className="poura-item" key={r.token} style={{ borderLeft: `3px solid ${r.status === 'completed' ? '#10b981' : r.status === 'assigned' ? '#0ea5e9' : '#f59e0b'}` }}>
            <div className="poura-item-ic"><Icon name="services" /></div>
            <div className="poura-item-body">
                <div className="poura-item-top"><b>{r.provider}</b><span className="poura-token">{r.token}</span></div>
                <div className="poura-item-meta"><Icon name="pin" size={13} />{r.loc}<span className="poura-dot" />{r.when} - {r.time}</div>
                <div className="poura-item-desc">{r.note}</div>
                <span className={`poura-tag ${r.status === 'completed' ? 'done' : 'wait'}`}><Icon name={r.status === 'completed' ? 'check' : 'clock'} size={12} />{r.status === 'completed' ? 'COMPLETED' : r.status === 'assigned' ? 'ASSIGNED' : 'NEW'}</span>
                {r.status !== 'completed' && <button type="button" className="poura-btn primary" style={{ display: 'block', marginTop: 9, minHeight: 34, padding: '6px 12px', fontSize: 12.5 }} onClick={() => moveService(r)}>{r.status === 'new' ? 'Assign Cheyya' : 'Complete Aakku'}</button>}
            </div>
        </div>);
    const tabs: [Tab, string][] = [['home', 'Home'], ['report', 'Report'], ['track', 'Track'], ['rewards', 'Rewards'], ['services', 'Services'], ['dash', muniAdmin ? 'Dashboard' : 'Admin']];

    return <div className="poura">
        <header className="poura-top">
            <div className="poura-top-in">
                <div className="poura-brand" onClick={() => go('home')}>
                    <Brand tone="dark" sub="Attingal Municipality" />
                </div>
                <nav className="poura-nav" role="tablist">
                    {tabs.map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t || (t === 'services' && tab === 'svcdash')} className={tab === t || (t === 'services' && tab === 'svcdash') ? 'active' : ''} onClick={() => go(t)}><Icon name={t} size={18} /><span>{l}</span></button>)}
                </nav>
                <div className="poura-pts" onClick={() => go('rewards')}><Icon name="coin" size={16} />{points}<small>coins</small></div>
            </div>
        </header>

        {tab === 'home' && <section className="poura-hero">
            <div className="poura-hero-in">
                <span className="poura-live"><i />LIVE • ATTINGAL</span>
                <h1 className="poura-hero-name">{BRAND_TAG}.</h1>
                <p className="poura-lead">Road il kuzhy, kettu poya street light, waste koon, pottiya pipe. Oru photo edukku, report cheyya - Municipality direct aayi kanum.</p>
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
                    <div className="poura-label"><span>1</span>Select Problem Type</div>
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
                    {photo && check === 'busy' && <p className="poura-note" role="status">Photo check aakunnu...</p>}
                    {photo && check === 'ok' && (autoType && type === autoType
                        ? <p className="poura-note" style={{ color: '#0f766e', fontWeight: 600 }}>Photo il ninnu: {autoType}. Maattan venamenkil type maattoo.</p>
                        : <p className="poura-note" style={{ color: '#0f766e', fontWeight: 600 }}>Photo kollaam</p>)}
                    {check === 'off' && <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, padding: '8px 10px', marginTop: 8 }}>
                        <b style={{ color: '#b91c1c', fontSize: 13 }}>Ee photo upayogikkaan pattilla.</b>
                        <p style={{ color: '#7f1d1d', fontSize: 13, margin: '4px 0 8px' }}>Road, waste, vellam, street light polulla civic problem photo mathram iedu. Vere photo try cheyya.</p>
                        <button type="button" style={{ minHeight: 34, padding: '0 14px', borderRadius: 999, border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', fontWeight: 700, fontSize: 13, cursor: 'pointer' }} onClick={() => { setPhoto(null); setCheck('idle'); setAutoType(null); }}>Vere photo iedu</button>
                    </div>}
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
                        {dupe > 1 && <p className="poura-note" style={{ fontWeight: 700, color: '#b45309' }}>{dupe} per also report cheythittundu.</p>}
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
                    <span className="poura-badge"><Icon name="coin" size={14} />POURA Coins</span>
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

            {tab === 'services' && <>
                <section className="poura-panel" style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between', marginBottom: 14 }}>
                    <div>
                        <h2 className="poura-h" style={{ fontSize: 16, marginBottom: 2 }}>Service Dashboard</h2>
                        <p className="poura-sub" style={{ margin: 0 }}>Provider jobs, fees - municipality complaints alla.</p>
                    </div>
                    <button type="button" className="poura-btn primary" style={{ flex: '0 0 auto', minHeight: 38, padding: '8px 14px', fontSize: 13 }} onClick={() => go('svcdash')}>Open</button>
                </section>
                <section role="region" aria-label="Emergency services" style={{ background: '#fef2f2', border: '2px solid #dc2626', borderRadius: 16, padding: 10, marginBottom: 14 }}>
                    <h2 className="poura-h" style={{ color: '#b91c1c', marginTop: 0, marginBottom: 8, fontSize: 16 }}>Emergency Services</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                        {EMERGENCY.map((e) => <a key={e.phone} href={`tel:${e.phone}`} aria-label={`Call ${e.name} ${e.phone}`} style={{ background: '#dc2626', color: '#fff', textDecoration: 'none', borderRadius: 12, padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}><b style={{ fontSize: 13 }}>{e.name}</b><small style={{ fontSize: 11, opacity: .9 }}>Tap to call</small></span>
                            <b style={{ fontSize: 20 }}>{e.phone}</b>
                        </a>)}
                    </div>
                </section>
                <h2 className="poura-h" style={{ fontSize: 16, marginBottom: 8 }}>Local Services</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 }}>
                    {PROVIDERS.map((p) => <div key={p.phone} style={{ background: '#fff', border: '1px solid #e5eaf2', borderRadius: 12, padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="poura-type-ic" style={{ flex: '0 0 auto', width: 34, height: 34 }}><Icon name="services" size={18} /></span>
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
                            <b style={{ fontSize: 14 }}>{p.name} - {p.trade}</b>
                            <small style={{ fontSize: 11.5, color: '#64748b' }}>{p.area} - {p.hours}</small>
                            <small style={{ fontSize: 12, color: '#b45309', fontWeight: 700 }}>{p.phone} <span style={{ fontSize: 10, fontWeight: 700, color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 999, padding: '1px 6px' }}>demo</span></small>
                        </span>
                        <button type="button" className="poura-btn primary" style={{ flex: '0 0 auto', minHeight: 34, padding: '6px 12px', fontSize: 12.5 }} onClick={() => { setSvcProvider(p); setSvcRef(''); setSvcNote(''); setToast(''); }}>Request Cheyya</button>
                    </div>)}
                </div>
                <p className="poura-note">Attingal il ulla local service providers. Contact details demo data aanu.</p>

                {svcProvider && <section className="poura-panel" style={{ marginTop: 14 }}>
                    <h2 className="poura-h">Service Request</h2>
                    <p className="poura-sub">{svcProvider.name} - {svcProvider.trade} ({svcProvider.phone})</p>
                    <label className="poura-label" htmlFor="svc-note"><span>1</span>Entha problem?</label>
                    <textarea id="svc-note" className="poura-field" rows={3} value={svcNote} onChange={(e) => setSvcNote(e.target.value)} placeholder="Eg: Kitchen il pipe leak, ippo vellam ozhukunnu" />
                    <label className="poura-label" htmlFor="svc-loc"><span>2</span>Location</label>
                    <select id="svc-loc" className="poura-field" value={svcLoc} onChange={(e) => setSvcLoc(e.target.value)}>
                        {LOCS.map((l) => <option key={l}>{l}</option>)}
                    </select>
                    <label className="poura-label" htmlFor="svc-when"><span>3</span>Eppo venam?</label>
                    <select id="svc-when" className="poura-field" value={svcWhen} onChange={(e) => setSvcWhen(e.target.value)}>
                        {WHEN_OPTS.map((w) => <option key={w}>{w}</option>)}
                    </select>
                    <button type="button" className="poura-btn primary wide" onClick={sendService} disabled={svcBusy}>{svcBusy ? 'Pokunnu...' : 'Request Submit Cheyya'}</button>
                    <button type="button" onClick={() => { setSvcProvider(null); setSvcRef(''); }} style={{ marginTop: 8, width: '100%', minHeight: 44, borderRadius: 14, border: '1.5px solid #d7e3ee', background: '#fff', color: '#0f766e', fontWeight: 700, fontSize: 14.5, cursor: 'pointer' }}>Cancel</button>
                    {svcRef && <div role="status" style={{ marginTop: 12, background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 12, padding: '12px' }}>
                        <b style={{ display: 'block', color: '#065f46', fontSize: 14.5 }}>Request poyi! Reference {svcRef}</b>
                        <p style={{ fontSize: 13, color: '#065f46', margin: '5px 0 10px' }}>Request Service Dashboard il varum. Provider inte number ivide thanne und - vilkkaam.</p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ flex: 1, minWidth: 130, fontSize: 13, fontWeight: 700, color: '#0b1220' }}>{svcProvider.name} - {svcProvider.trade}<br /><span style={{ fontSize: 12.5, color: '#b45309' }}>{svcProvider.phone} <span style={{ fontSize: 10, fontWeight: 700, color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 999, padding: '1px 6px' }}>demo</span></span></span>
                            <a href={`tel:${svcProvider.phone.replace(/\s/g, '')}`} style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '8px 16px', borderRadius: 12, background: 'linear-gradient(96deg,#0f766e,#0ea5e9)', color: '#fff', fontWeight: 700, fontSize: 13.5, textDecoration: 'none' }}><Icon name="phone" size={16} />Call Cheyya</a>
                        </div>
                        <small style={{ display: 'block', marginTop: 9, fontSize: 11.5, color: '#047857' }}>Demo number aanu - stage il real aarum vilikkilla.</small>
                    </div>}
                    {!svcRef && <p className="poura-note">Request Service Dashboard il varum. Provider inte number ivide thanne und - vilkkaam.</p>}
                </section>}
            </>}

            {tab === 'svcdash' && !svcAdmin && <section className="poura-panel" style={{ maxWidth: 460, margin: '24px auto' }}>
                <span className="poura-badge dark" style={{ display: 'inline-flex' }}><Icon name="services" size={14} />Services Owner Login</span>
                <h2 className="poura-h" style={{ marginTop: 10 }}>Service Dashboard</h2>
                <p className="poura-sub">Provider jobs only. This is not the municipality login - complaints are in the Municipality Dashboard.</p>
                <input className="poura-field" type="email" value={svcEmail} onChange={(e) => setSvcEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') svcLogin(); }} placeholder="Services owner email" autoComplete="off" />
                {svcErr && <p role="alert" style={{ color: '#b91c1c', marginTop: 8 }}>{svcErr}</p>}
                <button type="button" className="poura-btn primary wide" onClick={svcLogin}><Icon name="services" size={18} />Services Owner Sign in</button>
                <button type="button" onClick={() => go('services')} style={{ marginTop: 8, width: '100%', minHeight: 44, borderRadius: 14, border: '1.5px solid #d7e3ee', background: '#fff', color: '#0f766e', fontWeight: 700, fontSize: 14.5, cursor: 'pointer' }}>Back to Services</button>
            </section>}

            {tab === 'svcdash' && svcAdmin && <>
                <section className="poura-dash">
                    <div className="poura-dash-h">
                        <span className="poura-badge dark"><Icon name="services" size={14} />Service Dashboard - Demo</span>
                        <button type="button" className="poura-signout" onClick={svcLogout}>Sign out of services</button>
                    </div>
                    <h2>Service Dashboard</h2>
                    <p className="poura-dash-sub">Local provider jobs (plumber, electrician, carpenter). Civic complaints are in the Municipality Dashboard.</p>
                    <p className="poura-sync" role="status">
                        {sync === 'live' && `Live - server ninnu ${syncedAt} update aayi.`}
                        {sync === 'loading' && 'Server ninnu jobs load aakunnu...'}
                        {sync === 'cached' && `Server connect cheyyan pattunnilla. Ithu ${syncedAt ? `${syncedAt} ile ` : ''}saved copy aanu.`}
                        <button type="button" className="poura-sync-btn" onClick={() => { pull('svc', svcSess); }}>Refresh</button>
                    </p>
                    <div className="poura-kpis six">
                        <div><span>Requests</span><b>{requests.length}</b></div>
                        <div className="warn"><span>Open</span><b>{svcOpen}</b></div>
                        <div className="ok"><span>Completed</span><b>{svcDone.length}</b></div>
                        <div><span>On trial</span><b>{trialCount}</b></div>
                        <div className="ok"><span>Active subs</span><b>{activeCount}</b></div>
                        <div><span>Monthly (demo)</span><b>Rs {mrr}</b></div>
                    </div>
                    <div className="poura-bar big"><i style={{ width: `${requests.length ? Math.round((svcDone.length / requests.length) * 100) : 0}%` }} /></div>
                </section>
                <div className="poura-cols">
                    <section className="poura-panel">
                        <h2 className="poura-h">Job Requests</h2>
                        <div className="poura-chips" role="tablist" aria-label="Filter jobs">
                            {([['all', 'Total'], ['open', 'Open'], ['done', 'Completed']] as [string, string][]).map(([k, l]) =>
                                <button key={k} type="button" role="tab" aria-selected={svcFilter === k} className={svcFilter === k ? 'on' : ''} onClick={() => setSvcFilter(k as 'all' | 'open' | 'done')}>{l} {k === 'all' ? requests.length : k === 'open' ? svcOpen : svcDone.length}</button>)}
                        </div>
                        {shownJobs.length ? shownJobs : <p className="poura-sub">Ee filter il job illa.</p>}
                        {toast && <div className="poura-toast" role="status">{toast}</div>}
                    </section>
                    <section className="poura-panel">
                        <h2 className="poura-h">Providers</h2>
                        <p className="poura-sub">Demo subscription: {SUB_TRIAL_DAYS} days free, then Rs {SUB_PRICE} a month for unlimited jobs. Job counts are real; the money figures and the UPI id are demo.</p>
                        {providerStats.length ? providerStats.map((p) => <div className="poura-leader" key={p.key} style={{ alignItems: 'flex-start', flexWrap: 'wrap', rowGap: 4 }}>
                            <div style={{ flex: '1 1 100%' }}>
                                <b>{p.key}</b>
                                <span className={`poura-tag ${p.state === 'active' ? 'done' : p.state === 'due' ? 'due' : 'wait'}`} style={{ marginLeft: 8, marginTop: 0 }}>
                                    {p.state === 'active' ? `Active till ${p.paidTill ? dayMonth(p.paidTill) : ''}` : p.state === 'trial' ? `Trial, ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left` : 'Due'}
                                </span>
                                <br /><small style={{ color: '#64748b' }}>{p.received} received - {p.done} completed - {p.open} open</small>
                            </div>
                            {/* The value line never depends on volume: the price does not move with the jobs. */}
                            <small style={{ flex: '1 1 100%', color: '#0f766e' }}>
                                {`${jobsWord(p.received)} received, ${p.done} completed. Rs ${SUB_PRICE} a month, unlimited jobs, no per-job cut.`}
                            </small>
                            {/* Every row can pay: a trial provider can start the plan early, which is the
                                only way to reach the payment sheet inside a 14 day trial. */}
                            <div style={{ flex: '1 1 100%' }}>
                                <button type="button" className="poura-btn primary" style={{ minHeight: 34, padding: '6px 12px', fontSize: 12.5 }} onClick={() => setPayFor(payFor === p.key ? '' : p.key)}>Pay Rs {SUB_PRICE}</button>
                                {payFor === p.key && <div style={{ marginTop: 8, padding: '10px 12px', background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 12 }}>
                                    <b style={{ display: 'block', fontSize: 12.5 }}>Demo payment - Rs {SUB_PRICE} for {p.key.split(' - ')[0]}</b>
                                    <small style={{ color: '#64748b' }}>UPI id: {DEMO_UPI} (placeholder, demo only. No money moves.)</small>
                                    <small style={{ display: 'block', marginTop: 4, color: '#0f766e' }}>
                                        {p.state === 'trial' ? `Trial ${p.daysLeft} days left. Pay now, ${SUB_PERIOD_DAYS} days add aakum.` : p.state === 'due' ? 'Trial kazhinju. Pay cheythal continue aakum.' : `Renewal. Pay cheythal ${SUB_PERIOD_DAYS} days koodi.`}
                                    </small>
                                    <button type="button" className="poura-btn primary" style={{ display: 'block', marginTop: 8, minHeight: 34, padding: '6px 12px', fontSize: 12.5 }} onClick={() => markPaid(p.key)}>Demo: payment aayi</button>
                                </div>}
                            </div>
                        </div>) : <p className="poura-sub">Ithu vare provider job illa.</p>}
                        <div className="poura-leader" style={{ borderTop: '2px solid #e2e8f0' }}><span><b>Monthly (demo)</b></span><b>Rs {mrr}</b></div>
                    </section>
                </div>
            </>}

            {tab === 'dash' && !muniAdmin && <section className="poura-panel" style={{ maxWidth: 460, margin: '24px auto' }}>
                <span className="poura-badge dark" style={{ display: 'inline-flex' }}><Icon name="dash" size={14} />Municipality Login</span>
                <h2 className="poura-h" style={{ marginTop: 10 }}>Municipality Dashboard</h2>
                <p className="poura-sub">Attingal Municipality staff login - civic complaints only. Provider jobs are in the Service Dashboard.</p>
                <input className="poura-field" type="email" value={muniEmail} onChange={(e) => setMuniEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') muniLogin(); }} placeholder="Municipality email" autoComplete="off" />
                {muniErr && <p role="alert" style={{ color: '#b91c1c', marginTop: 8 }}>{muniErr}</p>}
                <button type="button" className="poura-btn primary wide" onClick={muniLogin}><Icon name="dash" size={18} />Municipality Sign in</button>
            </section>}

            {tab === 'dash' && muniAdmin && <>
                <section className="poura-dash">
                    <div className="poura-dash-h">
                        <span className="poura-badge dark"><Icon name="dash" size={14} />Civic Complaints - Demo</span>
                        <button type="button" className="poura-signout" onClick={muniLogout}>Sign out of municipality</button>
                    </div>
                    <h2>Municipality Dashboard</h2>
                    <p className="poura-dash-sub">Attingal Municipality - civic complaints (road, light, waste, water). Service jobs are in the Service Dashboard.</p>
                    <p className="poura-sync" role="status">
                        {sync === 'live' && `Live - server ninnu ${syncedAt} update aayi.`}
                        {sync === 'loading' && 'Server ninnu reports load aakunnu...'}
                        {sync === 'cached' && `Server connect cheyyan pattunnilla. Ithu ${syncedAt ? `${syncedAt} ile ` : ''}saved copy aanu.`}
                        <button type="button" className="poura-sync-btn" onClick={() => { pull('muni', muniSess); }}>Refresh</button>
                    </p>
                    <div className="poura-kpis">
                        <div><span>Total</span><b>{total}</b></div>
                        <div className="warn"><span>Pending</span><b>{pending}</b></div>
                        <div className="ok"><span>Fixed</span><b>{fixed}</b></div>
                        <div><span>Fix Rate</span><b>{rate}%</b></div>
                    </div>
                </section>
                <div className="poura-cols">
                    <section className="poura-panel">
                        <h2 className="poura-h" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            Complaint Map - Attingal
                            <span className="poura-tag wait" style={{ marginTop: 0 }}>DEMO MAP</span>
                        </h2>
                        <p className="poura-sub" style={{ marginTop: -4 }}>Every complaint on this dashboard, placed at its location. Positions are approximate, for the stage demo.</p>
                        <MuniMap reports={reports} />
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
                            {TYPES.map((t) => <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: '#475569' }}>
                                <i style={{ width: 10, height: 10, borderRadius: 999, background: TYPE_COLOR[t], display: 'inline-block' }} />{t}
                            </span>)}
                        </div>
                    </section>
                    <section className="poura-panel">
                        <h2 className="poura-h" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            POURA Impact
                            <span className="poura-tag wait" style={{ marginTop: 0 }}>DEMO</span>
                        </h2>
                        <MuniImpact reports={reports} />
                    </section>
                </div>
                <div className="poura-cols">
                    <section className="poura-panel">
                        <h2 className="poura-h">Complaints</h2>
                        <div className="poura-chips" role="tablist" aria-label="Filter complaints">
                            {([['all', 'Total'], ['pending', 'Pending'], ['fixed', 'Fixed']] as [string, string][]).map(([k, l]) =>
                                <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k as 'all' | 'pending' | 'fixed')}>{l}</button>)}
                        </div>
                        {dashList.length ? dashList : <p className="poura-sub">Ee filter il complaint illa.</p>}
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

        <footer className="poura-foot">
            <Brand />
            <p className="poura-foot-note">Made for Attingal • Govt Polytechnic College Attingal • Startup Competition 2026</p>
            <span className="poura-build">Build {__BUILD__} IST</span>
        </footer>
    </div>;
        }
