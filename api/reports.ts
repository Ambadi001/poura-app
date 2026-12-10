import { put, list, head, del } from '@vercel/blob';
import { createHmac, timingSafeEqual } from 'crypto';

// Reports API for the citizen app and the two dashboards.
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
//
// Access: a citizen files a report or asks for a provider without signing in, and
// that is the only thing an anonymous caller can do. Every read, and every change to
// an existing record, needs a session token that this function minted for an
// allow-listed dashboard email. The token is signed with the deployment's secret, so
// a caller cannot make one up, and it carries its scope: a Municipality session only
// ever sees civic complaints, a Services session only ever sees provider jobs. The
// check happens here, on the server; the browser is not trusted to hide anything.

const PREFIX = 'poura/d/';
const LEGACY_DOC = 'poura/reports.json'; // pre-snapshot storage, migrated on first read
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak', 'Other'];
// Two separate gates, two separate scopes. Adding someone to one list never gives
// them the other side.
const MUNI_ADMINS = ['ambadis7797@gmail.com']; // Municipality Dashboard (civic complaints)
// Services owner list. ambadis7797 is a temporary fallback: it comes off once he
// confirms he can sign in with ambadis7891.
const SERVICE_ADMINS = ['ambadis7891@gmail.com', 'ambadis7797@gmail.com'];
const SESSION_HOURS = 12;
const MAX_PHOTO_CHARS = 1500000;
const MAX_REPORTS = 400;
const KEEP_VERSIONS = 6;
const START_SEQ = 128;

// The signing key. POURA_AUTH_SECRET is optional; the Blob token is always present in
// this deployment, so a session can never be minted or checked without a secret.
const SECRET = process.env.POURA_AUTH_SECRET || process.env.BLOB_READ_WRITE_TOKEN || '';

type Scope = 'muni' | 'svc';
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
    // Set when a complaint is marked fixed, so the dashboard can report a real average
    // resolution time. Older fixed rows have no value and are left out of that average.
    fixedAt?: string;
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

// ---- sessions -------------------------------------------------------------

function sign(body: string): string {
    return createHmac('sha256', SECRET).update(body).digest('base64url');
}

// A session token: base64url(payload).hmac. The payload names the scope, the email it
// was minted for, and when it stops working.
function mint(scope: Scope, email: string): string {
    const body = Buffer.from(
        JSON.stringify({ s: scope, e: email, x: Date.now() + SESSION_HOURS * 3600 * 1000 }),
        'utf8'
    ).toString('base64url');
    return body + '.' + sign(body);
}

function verify(raw: string): { scope: Scope; email: string } | null {
    if (!SECRET || typeof raw !== 'string') return null;
    const cut = raw.lastIndexOf('.');
    if (cut <= 0) return null;
    const body = raw.slice(0, cut);
    const got = raw.slice(cut + 1);
    const want = sign(body);
    if (got.length !== want.length) return null;
    if (!timingSafeEqual(Buffer.from(got), Buffer.from(want))) return null;
    try {
        const j = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        if (!j || (j.s !== 'muni' && j.s !== 'svc')) return null;
        if (typeof j.x !== 'number' || j.x < Date.now()) return null;
        const email = String(j.e || '').trim().toLowerCase();
        // The allow-list is re-checked on every request, so removing someone from it
        // takes effect immediately instead of when their token happens to expire.
        const list = j.s === 'muni' ? MUNI_ADMINS : SERVICE_ADMINS;
        if (list.indexOf(email) < 0) return null;
        return { scope: j.s, email };
    } catch {
        return null;
    }
}

function sessionOf(req: any): { scope: Scope; email: string } | null {
    const h = req && req.headers ? req.headers.authorization || req.headers.Authorization || '' : '';
    const m = /^Bearer\s+(.+)$/i.exec(String(h).trim());
    return m ? verify(m[1].trim()) : null;
}

// ---- storage --------------------------------------------------------------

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
        const session = sessionOf(req);
        const body = req.body || {};

        // Sign in. The only public way to get a session, and only for an allow-listed
        // email. A session is per dashboard, never both.
        if (req.method === 'POST' && body.kind === 'login') {
            const scope: Scope | '' = body.scope === 'muni' ? 'muni' : body.scope === 'svc' ? 'svc' : '';
            const who = String(body.email || '').trim().toLowerCase();
            if (!scope) return res.status(400).json({ ok: false, error: 'scope' });
            if (!SECRET) return res.status(503).json({ ok: false, error: 'auth_not_configured' });
            const list = scope === 'muni' ? MUNI_ADMINS : SERVICE_ADMINS;
            if (list.indexOf(who) < 0) return res.status(403).json({ ok: false, error: 'not_allowed' });
            return res.status(200).json({ ok: true, scope, email: who, token: mint(scope, who) });
        }

        // Reads: signed in, and only your own side of the store.
        if (req.method === 'GET') {
            if (!session) return res.status(401).json({ ok: false, error: 'auth' });
            const { doc, older } = await readDoc();
            await tidy(older);
            if (session.scope === 'muni') {
                return res.status(200).json({ ok: true, scope: 'muni', reports: doc.reports, seq: doc.seq });
            }
            return res.status(200).json({
                ok: true,
                scope: 'svc',
                requests: doc.requests,
                subs: doc.subs || {},
                seq: doc.seq,
            });
        }

        // A citizen asking for a provider. Open on purpose: this is how the Services
        // tab works with no login. It creates one request and reads nothing back.
        if (req.method === 'POST' && body.kind === 'service') {
            const provider = String(body.provider || '').slice(0, 80);
            const trade = String(body.trade || '').slice(0, 60);
            const note = String(body.note || '').slice(0, 400);
            const loc = String(body.loc || '').slice(0, 120);
            const when = String(body.when || 'Ippo thanne').slice(0, 60);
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

        // A citizen filing a report. Open on purpose: this is how the citizen form works
        // with no login. It creates one report and returns that report, nothing else.
        if (req.method === 'POST') {
            const type = String(body.type || '');
            const loc = String(body.loc || '').slice(0, 120);
            const desc = String(body.desc || '').slice(0, 600);
            const photo = typeof body.photo === 'string' && body.photo.slice(0, 11) === 'data:image/' ? body.photo : '';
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

        // ---- everything below changes an existing record: Services session ----

        // Provider subscription (demo billing). until = 'YYYY-MM-DD', or '' to clear it.
        if ((req.method === 'PATCH' || req.method === 'PUT') && body.kind === 'sub') {
            if (!session) return res.status(401).json({ ok: false, error: 'auth' });
            if (session.scope !== 'svc') return res.status(403).json({ ok: false, error: 'wrong_scope' });
            const provider = String(body.provider || '').slice(0, 80);
            const until = String(body.until || '');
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

        if ((req.method === 'PATCH' || req.method === 'PUT') && body.kind === 'service') {
            if (!session) return res.status(401).json({ ok: false, error: 'auth' });
            if (session.scope !== 'svc') return res.status(403).json({ ok: false, error: 'wrong_scope' });
            const token = String(body.token || '');
            const st = String(body.status || '');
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

        // Marking a complaint fixed (or back to pending), and correcting what a complaint
        // says. Municipality session only.
        if (req.method === 'PATCH' || req.method === 'PUT') {
            if (!session) return res.status(401).json({ ok: false, error: 'auth' });
            if (session.scope !== 'muni') return res.status(403).json({ ok: false, error: 'wrong_scope' });
            const token = String(body.token || '');
            const status: Status = body.status === 'fixed' ? 'fixed' : 'pending';
            const wantsStatus = body.status === 'fixed' || body.status === 'pending';
            const wantsEdit = typeof body.type === 'string' || typeof body.desc === 'string' || typeof body.photo === 'string';
            if (!token) return res.status(400).json({ ok: false, error: 'token' });
            if (!wantsStatus && !wantsEdit) return res.status(400).json({ ok: false, error: 'status' });

            let last: any = null;
            for (let attempt = 0; attempt < 5; attempt++) {
                const { doc, older } = await readDoc();
                const i = doc.reports.findIndex((r) => r.token === token);
                if (i < 0) return res.status(404).json({ ok: false, error: 'not_found' });
                const reports = doc.reports.slice();
                let next: Rec = { ...reports[i] };
                if (wantsStatus) {
                    next = status === 'fixed'
                        ? { ...next, status, fixedAt: new Date().toISOString() }
                        : { ...next, status, fixedAt: undefined };
                }
                if (typeof body.type === 'string') {
                    const t = String(body.type).slice(0, 40);
                    if (TYPES.indexOf(t) < 0) return res.status(400).json({ ok: false, error: 'type' });
                    next.type = t;
                }
                if (typeof body.desc === 'string') next.desc = String(body.desc).slice(0, 300);
                if (typeof body.photo === 'string') next.photo = String(body.photo).slice(0, MAX_PHOTO_CHARS);
                // Data repair only: a corrected row can restore the fix time it already had.
                if (body.fixedAt === null) next.fixedAt = undefined;
                else if (typeof body.fixedAt === 'string' && !isNaN(new Date(body.fixedAt).getTime())) next.fixedAt = String(body.fixedAt).slice(0, 40);
                reports[i] = next;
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

        // Staff only: drop a report that is spam or a test row. The session decides which
        // side of the store the delete can reach.
        if (req.method === 'DELETE') {
            if (!session) return res.status(401).json({ ok: false, error: 'auth' });
            const token = String(body.token || '');
            // A DELETE body is not always parsed, so the kind may arrive as ?kind=service.
            const svc = String((req.query && req.query.kind) || body.kind || '') === 'service';
            if (session.scope !== (svc ? 'svc' : 'muni')) return res.status(403).json({ ok: false, error: 'wrong_scope' });
            if (!token) return res.status(400).json({ ok: false, error: 'token' });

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
