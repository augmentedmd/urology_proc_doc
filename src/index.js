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
  const fieldId = anchor.fieldId ? String(anchor.fieldId).trim().slice(0, 80) : "";
  if (!fieldId) throw new Error("Sticky notes must be tied to a form field (fieldId required)");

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
      fieldId,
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

function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function notesToCsv(notes) {
  const headers = [
    "id",
    "createdAt",
    "updatedAt",
    "author",
    "procedureCode",
    "procedureName",
    "section",
    "fieldId",
    "fieldLabel",
    "comment",
    "xPct",
    "yPct",
    "pane",
    "clientId",
  ];
  const rows = [headers.join(",")];
  for (const n of notes) {
    const a = n.anchor || {};
    rows.push(
      [
        n.id,
        n.createdAt,
        n.updatedAt,
        n.author,
        a.procedureCode,
        a.procedureName,
        a.section,
        a.fieldId,
        a.fieldLabel,
        n.text,
        a.xPct,
        a.yPct,
        a.pane,
        n.clientId,
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return rows.join("\n") + "\n";
}

function parseCsv(text) {
  const rows = [];
  let i = 0;
  let field = "";
  let row = [];
  let inQuotes = false;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    if (row.length === 1 && row[0] === "" && rows.length === 0) {
      row = [];
      return;
    }
    rows.push(row);
    row = [];
  };
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === ",") {
      pushField();
      i++;
      continue;
    }
    if (c === "\n") {
      pushField();
      pushRow();
      i++;
      continue;
    }
    if (c === "\r") {
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field.length || row.length) {
    pushField();
    pushRow();
  }
  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ""));
}

function rowToNote(headers, cells) {
  const get = (name) => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? String(cells[idx] ?? "").trim() : "";
  };
  const fieldId = get("fieldId");
  const comment = get("comment") || get("text");
  if (!fieldId || !comment) return null;
  const xRaw = get("xPct");
  const yRaw = get("yPct");
  const xPct = xRaw === "" ? 0.5 : Number(xRaw);
  const yPct = yRaw === "" ? 0.5 : Number(yRaw);
  const id = get("id") || crypto.randomUUID();
  const now = new Date().toISOString();
  return {
    id,
    text: comment.slice(0, 4000),
    author: (get("author") || "Anonymous").slice(0, 120),
    createdAt: get("createdAt") || now,
    updatedAt: get("updatedAt") || now,
    clientId: get("clientId") || null,
    anchor: {
      pane: get("pane") || "center",
      procedureCode: get("procedureCode") || null,
      procedureName: get("procedureName") || null,
      fieldId: fieldId.slice(0, 80),
      fieldLabel: get("fieldLabel") || null,
      section: get("section") || null,
      xPct: Number.isFinite(xPct) ? Math.min(1, Math.max(0, xPct)) : 0.5,
      yPct: Number.isFinite(yPct) ? Math.min(1, Math.max(0, yPct)) : 0.5,
    },
  };
}

async function importCsv(env, bodyText, { replace }) {
  const rows = parseCsv(bodyText);
  if (!rows.length) throw new Error("CSV is empty");
  const headers = rows[0].map((h) => String(h).trim());
  if (!headers.includes("fieldId") || !(headers.includes("comment") || headers.includes("text"))) {
    throw new Error("CSV must include fieldId and comment columns");
  }
  const notes = [];
  for (const cells of rows.slice(1)) {
    const note = rowToNote(headers, cells);
    if (note) notes.push(note);
  }
  if (!notes.length) throw new Error("No valid sticky rows found (need fieldId + comment)");

  if (replace) {
    const existing = await listNotes(env);
    for (const n of existing) {
      await env.NOTES.delete(NOTE_PREFIX + n.id);
    }
  }

  for (const note of notes) {
    await env.NOTES.put(NOTE_PREFIX + note.id, JSON.stringify(note));
  }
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

  if (path === "/api/notes.csv" && (request.method === "GET" || request.method === "HEAD")) {
    const notes = request.method === "HEAD" ? [] : await listNotes(env);
    const csv = request.method === "HEAD" ? "" : notesToCsv(notes);
    return new Response(csv, {
      status: 200,
      headers: {
        ...CORS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="urology-proc-doc-sticky-notes.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  if (path === "/api/notes/import" && request.method === "POST") {
    const contentType = request.headers.get("content-type") || "";
    let bodyText = "";
    let replace = url.searchParams.get("replace") === "1";
    try {
      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        const file = form.get("file") || form.get("csv");
        if (!file) return bad("Upload a CSV file as 'file'");
        bodyText = await file.text();
        if (form.get("replace") === "1" || form.get("replace") === "true") replace = true;
      } else {
        bodyText = await request.text();
      }
    } catch {
      return bad("Could not read CSV body");
    }
    try {
      const notes = await importCsv(env, bodyText, { replace });
      return json({ ok: true, imported: notes.length, replace, notes }, 200);
    } catch (err) {
      return bad(err.message || "Import failed");
    }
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
