import { put, list, head, del } from '@vercel/blob';

// Reports API for the citizen app and the Municipality Dashboard.
//
// Storage shape: every change writes a NEW immutable snapshot at poura/d/<seq>.json,
// and the highest seq is the current state. A read finds the newest snapshot with
// list() (a live API call, never a cached response) and fetches that snapshot.
// Because a snapshot never changes, the CDN cache can never hand back an old
// report list: a report sent from one phone is on the dashboard of any other
// phone on the next read, not a minute later.
//
// Writes cannot overwrite each other: put() refuses to replace an existing
// path, so two submissions in the same second get different sequence numbers
// instead of one silently replacing the other.

const PREFIX = 'poura/d/';
const LEGACY_DOC = 'poura/reports.json'; // pre-snapshot storage, migrated on first read
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak', 'Other'];
const ADMINS = ['ambadis7797@gmail.com'];
const MAX_PHOTO_CHARS = 1500000;
const MAX_REPORTS = 400;
const KEEP_VERSIONS = 6;
const START_SEQ = 128;

type Status = 'pending' | 'fixed';
type SvcStatus = 'new' | 'assigned' | 'completed';
type Rec = {
    token: string;
    type: string;
    loc: string;
    desc: string;
    status: Status;
    time: string;
    at: string;
    photo?: string;
};
type SvcRec = {
    token: string;
    provider: string;
    trade: string;
    note: string;
    loc: string;
    when: string;
    status: SvcStatus;
    time: string;
    at: string;
};
// Provider subscriptions (demo billing): provider key -> the day the paid month runs out.
type Subs = Record<string, string>;
type Doc = { seq: number; reports: Rec[]; requests: SvcRec[]; subs: Subs };

const snapPath = (seq: number) => PREFIX + seq + '.json';

function istStamp(d: Date = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    }).formatToParts(d);
    const g = (t: string) => (parts.find((p) => p.type === t) || {}).value || '';
    return `${Number(g('day'))} ${g('month')}, ${Number(g('hour'))}:${g('minute')} ${g('dayPeriod').toUpperCase()}`;
}

async function fetchBlob(url: string): Promise<string> {
    const u = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now();
    const r = await fetch(u, {
        headers: { authorization: 'Bearer ' + (process.env.BLOB_READ_WRITE_TOKEN || '') },
        cache: 'no-store',
    });
    if (!r.ok) throw new Error('blob read ' + r.status);
    return r.text();
}

function parseDoc(text: string): Doc {
    try {
        const j = JSON.parse(text);
        return {
            seq: typeof j.seq === 'number' ? j.seq : START_SEQ,
            reports: Array.isArray(j.reports) ? j.reports : [],
            requests: Array.isArray(j.requests) ? j.requests : [],
            subs: j.subs && typeof j.subs === 'object' && !Array.isArray(j.subs) ? j.subs : {},
        };
    } catch {
        return { seq: START_SEQ, reports: [], requests: [], subs: {} };
    }
}

// The newest snapshot, plus the paths of the older ones so they can be tidied up.
async function readDoc(): Promise<{ doc: Doc; older: string[] }> {
    const found: { seq: number; pathname: string; url: string }[] = [];
    let cursor: string | undefined = undefined;
    for (let page = 0; page < 5; page++) {
        const res: any = await list({ prefix: PREFIX, limit: 1000, cursor });
        for (const b of res.blobs || []) {
            const m = /^poura\/d\/(\d+)\.json$/.exec(b.pathname || '');
            if (m) found.push({ seq: Number(m[1]), pathname: b.pathname, url: b.url });
        }
        if (!res.hasMore || !res.cursor) break;
        cursor = res.cursor;
    }
    if (!found.length) {
        const legacy = await readLegacy();
        if (legacy) {
            try {
                await writeSnapshot(legacy);
            } catch {
                /* another request migrated it first */
            }
            return { doc: legacy, older: [] };
        }
        return { doc: { seq: START_SEQ, reports: [], requests: [], subs: {} }, older: [] };
    }
    found.sort((a, b) => b.seq - a.seq);
    const newest = found[0];
    const doc = parseDoc(await fetchBlob(newest.url));
    if (!doc.seq) doc.seq = newest.seq;
    return { doc, older: found.slice(KEEP_VERSIONS).map((b) => b.pathname) };
}

// The single-document store this API used before snapshots. Read once, then migrated.
async function readLegacy(): Promise<Doc | null> {
    try {
        const meta: any = await head(LEGACY_DOC);
        if (!meta || !meta.url) return null;
        return parseDoc(await fetchBlob(meta.url));
    } catch {
        return null;
    }
}

async function writeSnapshot(doc: Doc): Promise<void> {
    await put(snapPath(doc.seq), JSON.stringify(doc), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false, // a taken sequence number is a conflict, not an overwrite
        contentType: 'application/json',
        // A snapshot never changes, so it can be cached for as long as anyone likes.
        cacheControlMaxAge: 31536000,
    });
}

async function tidy(older: string[]): Promise<void> {
    if (!older.length) return;
    try {
        await del(older);
    } catch {
        /* housekeeping only */
    }
}

export default async function handler(req: any, res: any) {
    res.setHeader('cache-control', 'no-store, max-age=0');
    try {
        if (req.method === 'GET') {
            const { doc, older } = await readDoc();
            await tidy(older);
            return res.status(200).json({ ok: true, reports: doc.reports, requests: doc.requests, subs: doc.subs || {}, seq: doc.seq });
        }

        if (req.method === 'POST' && (req.body || {}).kind === 'service') {
            const b = req.body || {};
            const provider = String(b.provider || '').slice(0, 80);
            const trade = String(b.trade || '').slice(0, 60);
            const note = String(b.note || '').slice(0, 400);
            const loc = String(b.loc || '').slice(0, 120);
            const when = String(b.when || 'Ippo thanne').slice(0, 60);
            if (!provider) return res.status(400).json({ ok: false, error: 'provider' });
            if (!note) return res.status(400).json({ ok: false, error: 'note' });
            if (!loc) return res.status(400).json({ ok: false, error: 'loc' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const seq = doc.seq + 1;
                const rec: SvcRec = {
                    token: 'SRV-' + seq,
                    provider,
                    trade,
                    note,
                    loc,
                    when,
                    status: 'new',
                    time: istStamp(),
                    at: new Date().toISOString(),
                };
                try {
                    await writeSnapshot({ ...doc, seq, requests: [rec].concat(doc.requests).slice(0, MAX_REPORTS) });
                    await tidy(older);
                    return res.status(200).json({ ok: true, request: rec });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 80 + attempt * 180));
                }
            }
            throw last;
        }

        if (req.method === 'POST') {
            const b = req.body || {};
            const type = String(b.type || '');
            const loc = String(b.loc || '').slice(0, 120);
            const desc = String(b.desc || '').slice(0, 600);
            const photo = typeof b.photo === 'string' && b.photo.slice(0, 11) === 'data:image/' ? b.photo : '';
            if (TYPES.indexOf(type) < 0) return res.status(400).json({ ok: false, error: 'type' });
            if (!loc) return res.status(400).json({ ok: false, error: 'loc' });
            if (photo.length > MAX_PHOTO_CHARS) return res.status(413).json({ ok: false, error: 'photo_too_big' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const seq = doc.seq + 1;
                const rec: Rec = {
                    token: 'ATR-' + seq,
                    type,
                    loc,
                    desc,
                    status: 'pending',
                    time: istStamp(),
                    at: new Date().toISOString(),
                };
                if (photo) rec.photo = photo;
                try {
                    await writeSnapshot({ ...doc, seq, reports: [rec].concat(doc.reports).slice(0, MAX_REPORTS) });
                    await tidy(older);
                    return res.status(200).json({ ok: true, report: rec });
                } catch (e) {
                    last = e; // someone else took this number: read again and retry
                    await new Promise((r) => setTimeout(r, 80 + attempt * 180));
                }
            }
            throw last;
        }

        // Provider subscription (demo billing). until = 'YYYY-MM-DD', or '' to clear it.
        if ((req.method === 'PATCH' || req.method === 'PUT') && (req.body || {}).kind === 'sub') {
            const b = req.body || {};
            const provider = String(b.provider || '').slice(0, 80);
            const until = String(b.until || '');
            if (!provider) return res.status(400).json({ ok: false, error: 'provider' });
            if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return res.status(400).json({ ok: false, error: 'until' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const subs: Subs = { ...(doc.subs || {}) };
                if (until) subs[provider] = until;
                else delete subs[provider];
                try {
                    await writeSnapshot({ ...doc, seq: doc.seq + 1, subs });
                    await tidy(older);
                    return res.status(200).json({ ok: true, subs });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 100 + attempt * 180));
                }
            }
            throw last;
        }

        if ((req.method === 'PATCH' || req.method === 'PUT') && (req.body || {}).kind === 'service') {
            const b = req.body || {};
            const token = String(b.token || '');
            const st = String(b.status || '');
            if (!token) return res.status(400).json({ ok: false, error: 'token' });
            if (['new', 'assigned', 'completed'].indexOf(st) < 0) return res.status(400).json({ ok: false, error: 'status' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const i = doc.requests.findIndex((r) => r.token === token);
                if (i < 0) return res.status(404).json({ ok: false, error: 'not_found' });
                const requests = doc.requests.slice();
                requests[i] = { ...requests[i], status: st as SvcStatus };
                try {
                    await writeSnapshot({ ...doc, seq: doc.seq + 1, requests });
                    await tidy(older);
                    return res.status(200).json({ ok: true, request: requests[i] });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 100 + attempt * 180));
                }
            }
            throw last;
        }

        if (req.method === 'PATCH' || req.method === 'PUT') {
            const b = req.body || {};
            const token = String(b.token || '');
            const status: Status = b.status === 'fixed' ? 'fixed' : 'pending';
            if (!token) return res.status(400).json({ ok: false, error: 'token' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const i = doc.reports.findIndex((r) => r.token === token);
                if (i < 0) return res.status(404).json({ ok: false, error: 'not_found' });
                const reports = doc.reports.slice();
                reports[i] = { ...reports[i], status };
                try {
                    await writeSnapshot({ ...doc, seq: doc.seq + 1, reports });
                    await tidy(older);
                    return res.status(200).json({ ok: true, report: reports[i] });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 100 + attempt * 180));
                }
            }
            throw last;
        }

        // Staff only: drop a report that is spam or a test row.
        if (req.method === 'DELETE') {
            const b = req.body || {};
            const token = String(b.token || '');
            const who = String(b.admin || '').trim().toLowerCase();
            // A DELETE body is not always parsed, so the kind may arrive as ?kind=service.
            const svc = String((req.query && req.query.kind) || b.kind || '') === 'service';
            if (!token) return res.status(400).json({ ok: false, error: 'token' });
            if (ADMINS.indexOf(who) < 0) return res.status(403).json({ ok: false, error: 'not_admin' });

            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const reports = svc ? doc.reports : doc.reports.filter((r) => r.token !== token);
                const requests = svc ? doc.requests.filter((r) => r.token !== token) : doc.requests;
                const hit = svc ? requests.length !== doc.requests.length : reports.length !== doc.reports.length;
                if (!hit) return res.status(404).json({ ok: false, error: 'not_found' });
                try {
                    await writeSnapshot({ ...doc, seq: doc.seq + 1, reports, requests });
                    await tidy(older);
                    return res.status(200).json({ ok: true, removed: token });
                } catch (e) {
                    if (attempt === 4) throw e;
                    await new Promise((r) => setTimeout(r, 100 + attempt * 180));
                }
            }
        }

        res.setHeader('allow', 'GET, POST, PATCH, DELETE');
        return res.status(405).json({ ok: false, error: 'method' });
    } catch (e: any) {
        return res.status(500).json({
            ok: false,
            error: 'store',
            message: String(e && e.message ? e.message : e).slice(0, 300),
        });
    }
}
