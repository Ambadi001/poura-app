import { put, head } from '@vercel/blob';

// POURA reports API.
// One shared JSON document in a private Vercel Blob store is the source of truth
// for the citizen app and the Municipality Dashboard. Every write is guarded with
// the document ETag so two submissions at the same time do not overwrite each other.

const DOC = 'poura/reports.json';
const TYPES = ['Road Kuzhy', 'Street Light', 'Waste Koon', 'Vellam Leak'];
const MAX_PHOTO_CHARS = 1500000;
const MAX_REPORTS = 400;

type Status = 'pending' | 'fixed';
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
type Doc = { seq: number; reports: Rec[] };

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

async function readDoc(): Promise<{ doc: Doc; etag?: string }> {
    let meta: any = null;
    try {
        meta = await head(DOC);
    } catch {
        return { doc: { seq: 128, reports: [] } };
    }
    if (!meta || !meta.url) return { doc: { seq: 128, reports: [] } };
    // Bust the edge cache on every read: a report must show up on the dashboard
    // seconds after it was sent, not a minute later.
    const url = meta.url + (meta.url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now();
    const r = await fetch(url, {
        headers: { authorization: 'Bearer ' + (process.env.BLOB_READ_WRITE_TOKEN || '') },
        cache: 'no-store',
    });
    if (!r.ok) throw new Error('blob read ' + r.status);
    const text = await r.text();
    let doc: Doc = { seq: 128, reports: [] };
    try {
        const j = JSON.parse(text);
        doc = {
            seq: typeof j.seq === 'number' ? j.seq : 128,
            reports: Array.isArray(j.reports) ? j.reports : [],
        };
    } catch {
        /* unreadable document: start clean */
    }
    const etag = meta.etag ? String(meta.etag) : undefined;
    return { doc, etag };
}

async function writeDoc(doc: Doc, etag?: string): Promise<void> {
    const opts: any = {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
    };
    if (etag) opts.ifMatch = etag;
    await put(DOC, JSON.stringify(doc), opts);
}

export default async function handler(req: any, res: any) {
    res.setHeader('cache-control', 'no-store, max-age=0');
    try {
        if (req.method === 'GET') {
            const { doc } = await readDoc();
            return res.status(200).json({ ok: true, reports: doc.reports, seq: doc.seq });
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
            for (let attempt = 0; attempt < 4; attempt++) {
                const { doc, etag } = await readDoc();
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
                    await writeDoc({ seq, reports: [rec].concat(doc.reports).slice(0, MAX_REPORTS) }, etag);
                    return res.status(200).json({ ok: true, report: rec });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 120 + attempt * 250));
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
            for (let attempt = 0; attempt < 4; attempt++) {
                const { doc, etag } = await readDoc();
                const i = doc.reports.findIndex((r) => r.token === token);
                if (i < 0) return res.status(404).json({ ok: false, error: 'not_found' });
                const reports = doc.reports.slice();
                reports[i] = { ...reports[i], status };
                try {
                    await writeDoc({ seq: doc.seq, reports }, etag);
                    return res.status(200).json({ ok: true, report: reports[i] });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 150 + attempt * 250));
                }
            }
            throw last;
        }

        // Temporary maintenance path, removed in the next commit.
        if (req.method === 'DELETE') {
            const q = req.query || {};
            const token = String(q.token || '');
            let last: any = null;
            for (let attempt = 0; attempt < 4; attempt++) {
                const { doc, etag } = await readDoc();
                const reports = token ? doc.reports.filter((r) => r.token !== token) : [];
                try {
                    await writeDoc({ seq: doc.seq, reports }, etag);
                    return res.status(200).json({ ok: true, left: reports.length });
                } catch (e) {
                    last = e;
                    await new Promise((r) => setTimeout(r, 150 + attempt * 200));
                }
            }
            throw last;
        }

        res.setHeader('allow', 'GET, POST, PATCH');
        return res.status(405).json({ ok: false, error: 'method' });
    } catch (e: any) {
        return res.status(500).json({
            ok: false,
            error: 'store',
            message: String(e && e.message ? e.message : e).slice(0, 300),
        });
    }
}
