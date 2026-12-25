import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';

// Load .env from project root
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) {
      const k = t.slice(0, eq).trim();
      const v = t.slice(eq + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const PORT = Number(process.env.MONGO_BRIDGE_PORT || 27018);
const URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || 'albero_christmas';
const DEFAULT_UNLOCK_ISO = process.env.UNLOCK_ISO || '2026-12-25T22:00:00+05:30';

if (!URI) {
  console.error('[MongoBridge] Missing MONGODB_URI in .env');
  process.exit(1);
}

const client = new MongoClient(URI, { serverSelectionTimeoutMS: 10000 });
let db, treesCol, giftsCol, logsCol;

function slugify(name) {
  const base = String(name || 'tree')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'tree';
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base}-${suffix}`;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 512 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

async function start() {
  await client.connect();
  db = client.db(DB_NAME);
  treesCol = db.collection('trees');
  giftsCol = db.collection('gifts');
  logsCol = db.collection('request_logs');
  await treesCol.createIndex({ slug: 1 }, { unique: true });
  await giftsCol.createIndex({ treeSlug: 1, createdAt: 1 });
  await logsCol.createIndex({ createdAt: -1 });
  await logsCol.createIndex({ ip: 1, createdAt: -1 });
  console.log(`[MongoBridge] Connected to MongoDB Atlas database "${DB_NAME}"`);

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
      const p = url.pathname;

      if (req.method === 'GET' && p === '/health') {
        await db.command({ ping: 1 });
        const treeCount = await treesCol.countDocuments();
        const giftCount = await giftsCol.countDocuments();
        return sendJson(res, 200, { ok: true, db: DB_NAME, treeCount, giftCount });
      }

      if (req.method === 'GET' && p === '/trees') {
        const trees = await treesCol.find({}).sort({ createdAt: -1 }).toArray();
        const giftCounts = await giftsCol.aggregate([
          { $group: { _id: '$treeSlug', count: { $sum: 1 } } }
        ]).toArray();
        const countMap = new Map(giftCounts.map(g => [g._id, g.count]));
        const enriched = trees.map((t) => ({
          slug: t.slug,
          ownerName: t.ownerName,
          title: t.title,
          theme: t.theme,
          topper: t.topper,
          welcomeMessage: t.welcomeMessage || '',
          unlockIso: t.unlockIso || DEFAULT_UNLOCK_ISO,
          giftCount: countMap.get(t.slug) || 0,
          createdAt: t.createdAt
        }));
        return sendJson(res, 200, { ok: true, trees: enriched });
      }

      if (req.method === 'POST' && p === '/logs') {
        const body = await readJson(req);
        await logsCol.insertOne({
          ip: String(body.ip || 'unknown').trim().slice(0, 64),
          method: String(body.method || 'GET').trim().slice(0, 12),
          path: String(body.path || '/').trim().slice(0, 200),
          action: String(body.action || 'query').trim().slice(0, 48),
          slug: String(body.slug || '').trim().slice(0, 64),
          userAgent: String(body.userAgent || '').trim().slice(0, 240),
          createdAt: new Date().toISOString()
        });
        return sendJson(res, 201, { ok: true });
      }

      if (req.method === 'POST' && p === '/trees') {
        const body = await readJson(req);
        const ownerName = String(body.ownerName || '').trim().slice(0, 48);
        const title = String(body.title || '').trim().slice(0, 72) || (ownerName ? `${ownerName}'s Christmas Tree` : 'My Christmas Tree');
        if (!ownerName) return sendJson(res, 400, { ok: false, error: 'Owner name is required' });

        const clientIp = String(body.clientIp || 'unknown').trim().slice(0, 64);
        const userAgent = String(body.userAgent || '').trim().slice(0, 240);
        const nowIso = new Date().toISOString();

        const doc = {
          slug: slugify(ownerName),
          ownerName,
          title,
          theme: ['emerald', 'frosted', 'midnight'].includes(body.theme) ? body.theme : 'emerald',
          topper: ['star', 'angel', 'bow'].includes(body.topper) ? body.topper : 'star',
          welcomeMessage: String(body.welcomeMessage || '').trim().slice(0, 180),
          unlockIso: DEFAULT_UNLOCK_ISO,
          creatorIp: clientIp,
          creatorUserAgent: userAgent,
          createdAt: nowIso
        };
        await treesCol.insertOne(doc);
        await logsCol.insertOne({
          ip: clientIp,
          method: 'POST',
          path: '/api/trees',
          action: 'create_tree',
          slug: doc.slug,
          ownerName: doc.ownerName,
          treeTitle: doc.title,
          theme: doc.theme,
          topper: doc.topper,
          welcomeMessage: doc.welcomeMessage,
          userAgent,
          createdAt: nowIso
        });
        const { creatorIp, creatorUserAgent, ...publicTree } = doc;
        return sendJson(res, 201, { ok: true, tree: { ...publicTree, giftCount: 0 } });
      }

      const treeMatch = /^\/trees\/([a-z0-9-]+)$/.exec(p);
      if (req.method === 'GET' && treeMatch) {
        const slug = treeMatch[1];
        const tree = await treesCol.findOne({ slug });
        if (!tree) return sendJson(res, 404, { ok: false, error: 'Tree not found' });
        const gifts = await giftsCol.find({ treeSlug: slug }).sort({ createdAt: 1 }).toArray();
        return sendJson(res, 200, {
          ok: true,
          tree: {
            slug: tree.slug,
            ownerName: tree.ownerName,
            title: tree.title,
            theme: tree.theme,
            topper: tree.topper,
            welcomeMessage: tree.welcomeMessage || '',
            unlockIso: tree.unlockIso || DEFAULT_UNLOCK_ISO,
            giftCount: gifts.length,
            createdAt: tree.createdAt
          },
          gifts: gifts.map(g => ({
            id: String(g._id),
            senderName: g.senderName,
            message: g.message,
            color: g.color,
            ornament: g.ornament,
            createdAt: g.createdAt
          }))
        });
      }

      const giftMatch = /^\/trees\/([a-z0-9-]+)\/gifts$/.exec(p);
      if (req.method === 'POST' && giftMatch) {
        const slug = giftMatch[1];
        const tree = await treesCol.findOne({ slug });
        if (!tree) return sendJson(res, 404, { ok: false, error: 'Tree not found' });

        const body = await readJson(req);
        const senderName = String(body.senderName || '').trim().slice(0, 48);
        const message = String(body.message || '').trim().slice(0, 400);
        if (!senderName || !message) {
          return sendJson(res, 400, { ok: false, error: 'Your name and gift message are required' });
        }

        const clientIp = String(body.clientIp || 'unknown').trim().slice(0, 64);
        const userAgent = String(body.userAgent || '').trim().slice(0, 240);
        const nowIso = new Date().toISOString();

        const giftDoc = {
          treeSlug: slug,
          senderName,
          message,
          color: ['ruby', 'gold', 'emerald', 'frost', 'violet', 'rose'].includes(body.color) ? body.color : 'ruby',
          ornament: ['box', 'bauble', 'star', 'heart'].includes(body.ornament) ? body.ornament : 'box',
          senderIp: clientIp,
          senderUserAgent: userAgent,
          createdAt: nowIso
        };
        const ins = await giftsCol.insertOne(giftDoc);
        await logsCol.insertOne({
          ip: clientIp,
          method: 'POST',
          path: `/api/trees/${slug}/gifts`,
          action: 'add_gift',
          slug,
          treeTitle: tree.title || '',
          giftId: String(ins.insertedId),
          senderName: giftDoc.senderName,
          message: giftDoc.message,
          color: giftDoc.color,
          ornament: giftDoc.ornament,
          userAgent,
          createdAt: nowIso
        });
        const giftCount = await giftsCol.countDocuments({ treeSlug: slug });
        const { senderIp, senderUserAgent, ...publicGift } = giftDoc;
        return sendJson(res, 201, {
          ok: true,
          gift: { id: String(ins.insertedId), ...publicGift },
          giftCount
        });
      }

      return sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      console.error('[MongoBridge] Request error:', err);
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[MongoBridge] Listening on http://127.0.0.1:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[MongoBridge] Failed to connect to MongoDB Atlas:', err.message);
  process.exit(1);
});
