/**
 * Urology Proc Doc — Workers entry
 * Serves static Epic mock via ASSETS; persists sticky feedback in KV.
 */

const NOTE_PREFIX = "note:";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { ...CORS, "Cache-Control": "no-store" },
  });
}

function bad(message, status = 400) {
  return json({ error: message }, status);
}

function isNote(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    typeof value.text === "string" &&
    value.anchor &&
    typeof value.anchor === "object"
  );
}

function normalizeNote(input, existing) {
  const now = new Date().toISOString();
  const id = existing?.id || crypto.randomUUID();
  const text = String(input.text ?? "").trim();
  if (!text) throw new Error("Comment text is required");
  if (text.length > 4000) throw new Error("Comment text is too long");

  const author = String(input.author ?? existing?.author ?? "").trim().slice(0, 120);
  const anchor = input.anchor || existing?.anchor || {};
  const xPct = Number(anchor.xPct);
  const yPct = Number(anchor.yPct);
  if (!Number.isFinite(xPct) || !Number.isFinite(yPct)) {
    throw new Error("Anchor position (xPct, yPct) is required");
  }

  return {
    id,
    text,
    author: author || "Anonymous",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    clientId: String(input.clientId || existing?.clientId || "").slice(0, 80) || null,
    anchor: {
      pane: String(anchor.pane || "center").slice(0, 40),
      procedureCode: anchor.procedureCode ? String(anchor.procedureCode).slice(0, 40) : null,
      procedureName: anchor.procedureName ? String(anchor.procedureName).slice(0, 120) : null,
      fieldId: anchor.fieldId ? String(anchor.fieldId).slice(0, 80) : null,
      fieldLabel: anchor.fieldLabel ? String(anchor.fieldLabel).slice(0, 160) : null,
      section: anchor.section ? String(anchor.section).slice(0, 160) : null,
      xPct: Math.min(1, Math.max(0, xPct)),
      yPct: Math.min(1, Math.max(0, yPct)),
    },
  };
}

async function listNotes(env) {
  const listed = await env.NOTES.list({ prefix: NOTE_PREFIX, limit: 1000 });
  const notes = [];
  for (const key of listed.keys) {
    const note = await env.NOTES.get(key.name, { type: "json" });
    if (isNote(note)) notes.push(note);
  }
  notes.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return notes;
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (path === "/api/health") {
    return json({ ok: true, service: "urology-proc-doc" });
  }

  if (path === "/api/notes" && request.method === "GET") {
    return json({ notes: await listNotes(env) });
  }

  if (path === "/api/notes" && request.method === "POST") {
    let body;
    try {
      body = await request.json();
    } catch {
      return bad("Invalid JSON body");
    }
    try {
      const note = normalizeNote(body, null);
      await env.NOTES.put(NOTE_PREFIX + note.id, JSON.stringify(note));
      return json({ note }, 201);
    } catch (err) {
      return bad(err.message || "Could not create note");
    }
  }

  const match = path.match(/^\/api\/notes\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const key = NOTE_PREFIX + id;
    const existing = await env.NOTES.get(key, { type: "json" });

    if (request.method === "GET") {
      if (!isNote(existing)) return bad("Note not found", 404);
      return json({ note: existing });
    }

    if (request.method === "PUT") {
      if (!isNote(existing)) return bad("Note not found", 404);
      let body;
      try {
        body = await request.json();
      } catch {
        return bad("Invalid JSON body");
      }
      try {
        const note = normalizeNote({ ...existing, ...body, anchor: body.anchor || existing.anchor }, existing);
        await env.NOTES.put(key, JSON.stringify(note));
        return json({ note });
      } catch (err) {
        return bad(err.message || "Could not update note");
      }
    }

    if (request.method === "DELETE") {
      if (!isNote(existing)) return bad("Note not found", 404);
      await env.NOTES.delete(key);
      return json({ ok: true, id });
    }
  }

  return bad("Not found", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (err) {
        console.error(JSON.stringify({ level: "error", msg: String(err?.message || err) }));
        return bad("Internal error", 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
