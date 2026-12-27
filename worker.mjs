const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
const str = { type: "string", minLength: 1, maxLength: 30000 },
  short = { ...str, maxLength: 2000 },
  title = { ...str, maxLength: 200 };
const page_id = {
  ...title,
  description: "Page UUID, defaults to the configured root when optional.",
};
const source = {
  ...title,
  description: "Data source UUID. Defaults to the configured task source.",
};
const object = { type: "object" },
  paging = {
    cursor: short,
    page_size: { type: "integer", minimum: 1, maximum: 25 },
  };
const blockTypes = [
  "paragraph",
  "heading_1",
  "heading_2",
  "heading_3",
  "bulleted_list_item",
  "numbered_list_item",
  "to_do",
  "quote",
  "toggle",
];
function buildTools(members, schedule) {
  const task = {
    title,
    status: { enum: ["할 일", "진행 중", "검토 중", "완료"], type: "string" },
    assignees: {
      type: "array",
      items: {
        type: "string",
        ...(Object.keys(members).length ? { enum: Object.keys(members) } : {}),
      },
      maxItems: 50,
    },
    start: title,
    end: title,
    phase: title,
    criteria: short,
  };
  const tools = [];
  function tool(
    name,
    description,
    required = {},
    optional = {},
    readOnlyHint = false,
  ) {
    tools.push({
      name,
      description,
      inputSchema: {
        type: "object",
        properties: { ...required, ...optional },
        required: Object.keys(required),
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint,
        destructiveHint: !readOnlyHint,
        openWorldHint: true,
      },
    });
  }
  tool("read_page", "Read project Markdown.", {}, { page_id }, true);
  tool(
    "search_pages",
    "Search titles or scan body text in small batches. Continue with next_cursor even for empty matches.",
    { query: short },
    { ...paging, body: { type: "boolean" } },
    true,
  );
  tool(
    "create_page",
    "Create a Markdown child page.",
    { title, markdown: str },
    { page_id },
  );
  tool("append_text", "Append Markdown.", { markdown: str }, { page_id });
  tool(
    "edit_text",
    "Replace one exact Markdown passage.",
    { old_text: str, new_text: str },
    { page_id },
  );
  tool("rename_page", "Rename a page or row.", { page_id, title });
  tool("move_page", "Move a regular child page beneath another project page.", {
    page_id,
    parent_id: title,
  });
  tool(
    "get_database",
    "Inspect DB and source IDs, or get schema by source_id. Omit both for 작업 일정.",
    {},
    { database_id: title, source_id: source },
    true,
  );
  tool(
    "create_database",
    "Create DB. columns maps names to title, rich_text, number, date, select, multi_select, people, url or checkbox. Default title column 이름.",
    { title },
    { page_id, columns: object },
  );
  tool(
    "update_database",
    "Rename database and/or add new columns using the create_database format to its sole source.",
    { database_id: title },
    { title, columns: object },
  );
  tool(
    "query_database",
    "Query rows using Notion filter and sorts JSON. Omit source_id for the configured task source.",
    {},
    {
      source_id: source,
      filter: object,
      sorts: { type: "array", items: object, maxItems: 10 },
      ...paging,
    },
    true,
  );
  const props = {
    ...object,
    description:
      "Map column names to plain values per schema. Date = {start,end?}, people = configured alias array, multi_select = string array.",
  };
  tool(
    "create_row",
    "Create database row.",
    { properties: props },
    { source_id: source, markdown: str },
  );
  tool("update_row", "Patch given database fields only.", {
    page_id,
    properties: props,
  });
  tool(
    "save_task",
    "Create a task (Korean template) with title or patch existing task by page_id. ISO dates. Empty assignees clears assignment.",
    {},
    { page_id, ...task },
  );
  tool(
    "list_blocks",
    "List children. Use block_id for nested content.",
    {},
    { page_id, block_id: title, ...paging },
    true,
  );
  tool(
    "insert_block",
    "Insert text block at end or after a sibling. Optional block_id = parent.",
    { text: short },
    {
      page_id,
      block_id: title,
      after_id: title,
      kind: { type: "string", enum: blockTypes },
      checked: { type: "boolean" },
    },
  );
  tool(
    "edit_block",
    "Replace plain text of a text block or toggle to_do. Preserve existing text if omitted.",
    { block_id: title },
    { text: short, checked: { type: "boolean" } },
  );
  tool(
    "list_comments",
    "Read unresolved comments on a page or block.",
    {},
    { page_id, block_id: title, ...paging },
    true,
  );
  tool(
    "add_comment",
    "Post a plain page comment.",
    { text: short },
    { page_id },
  );
  tool(
    "attach_image",
    "Attach public HTTPS image URL or upload raw Base64 PNG/JPEG/GIF/WebP up to 1 MiB. Provide one source.",
    {},
    {
      page_id,
      url: short,
      base64: { ...str, maxLength: 1398104 },
      caption: short,
    },
  );
  return {
    tools: schedule ? tools : tools.filter((t) => t.name !== "save_task"),
    task,
  };
}
function check(ok, message) {
  if (!ok) throw Error(message);
}
function id(s) {
  check(
    typeof s === "string" &&
      /^[a-f0-9]{8}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{12}$/i.test(
        s,
      ),
    "Invalid ID",
  );
  return s.replaceAll("-", "").toLowerCase();
}
function validate(v, s) {
  check(
    s.type === "integer"
      ? Number.isInteger(v) && v >= s.minimum && v <= s.maximum
      : s.type === "array"
        ? Array.isArray(v) && v.length <= s.maxItems
        : s.type === "object"
          ? v && typeof v === "object" && !Array.isArray(v)
          : typeof v === s.type,
    "Invalid argument type",
  );
  if (s.type === "string")
    check(v.trim() && v.length <= (s.maxLength ?? 200), "Invalid text length");
  if (s.enum) check(s.enum.includes(v), "Unknown option");
  if (s.items) for (const item of v) validate(item, s.items);
}
const rich = (content) => [{ type: "text", text: { content } }];
const summary = ({ id, url }) => ({ id, url });
function columns(input, create) {
  const out = Object.create(null);
  for (const [key, type] of Object.entries(input ?? {})) {
    check(
      [
        "rich_text",
        "number",
        "select",
        "multi_select",
        "people",
        "date",
        "url",
        "checkbox",
      ].includes(type) ||
        (create && type === "title"),
      "Unsupported column",
    );
    out[key] = { [type]: {} };
  }
  if (create && !Object.values(out).some((x) => x.title)) {
    check(!out["이름"], "Specify title column");
    out["이름"] = { title: {} };
  }
  return out;
}
function properties(schema, input, task, members) {
  check(Object.keys(input).length, "No changes");
  return Object.fromEntries(
    Object.entries(input).map(([key, v]) => {
      const type = schema[key]?.type;
      let value = v;
      if (["title", "rich_text", "select", "status", "url"].includes(type)) {
        validate(v, short);
        if (type === "title" || type === "rich_text") value = rich(v);
        else if (type !== "url") value = { name: v };
      } else if (type === "people") {
        validate(v, task.assignees);
        value = v.map((n) => {
          check(Object.hasOwn(members, n), "Unknown assignee");
          return { id: id(members[n]) };
        });
      } else if (type === "multi_select") {
        validate(v, { type: "array", items: title, maxItems: 50 });
        value = v.map((name) => ({ name }));
      } else if (type === "date") {
        validate(v?.start, title);
        if (v.end) validate(v.end, title);
        value = { start: v.start, end: v.end ?? null };
      } else
        check(
          (type === "number" && Number.isFinite(v)) ||
            (type === "checkbox" && typeof v === "boolean"),
          "Unsupported property " + key,
        );
      return [key, { [type]: value }];
    }),
  );
}
async function call(env, name, a, { tools, task, members, schedule, root }) {
  const schema = tools.find((t) => t.name === name)?.inputSchema;
  check(
    schema && a && typeof a === "object" && !Array.isArray(a),
    "Invalid tool",
  );
  for (const k of schema.required) check(Object.hasOwn(a, k), "Missing " + k);
  for (const [k, v] of Object.entries(a)) {
    check(Object.hasOwn(schema.properties, k), "Unknown field");
    validate(v, schema.properties[k]);
  }
  check(env.NOTION_TOKEN, "Notion connection pending");
  let requests = 0;
  async function api(path, method = "GET", data) {
    check(++requests <= 44, "Use a smaller page_size");
    const headers = {
      Authorization: "Bearer " + env.NOTION_TOKEN,
      "Notion-Version": "2026-03-11",
    };
    let body = data;
    if (!(data instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(data);
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch("https://api.notion.com/v1/" + path, {
        method,
        headers,
        body,
        redirect: "manual",
      });
      if (r.status === 429 && attempt < 2) {
        await r.body?.cancel();
        await new Promise((resolve) =>
          setTimeout(
            resolve,
            Math.max(1, Number(r.headers.get("Retry-After")) || 1) * 1000,
          ),
        );
        continue;
      }
      check(
        r.ok,
        "Notion HTTP " + r.status + (r.status === 429 ? " — retry later" : ""),
      );
      return r.json();
    }
  }
  const cache = new Map();
  async function scoped(resource, target) {
    const key = resource + "/" + id(target);
    if (cache.has(key)) return cache.get(key);
    const record = await api(key);
    await verify(resource, target, record);
    cache.set(key, record);
    return record;
  }
  async function verify(resource, target, record) {
    if (resource === "pages" && id(target) === root) return;
    const p = record.parent;
    if (p?.type === "page_id") {
      if (id(p.page_id) !== root) await scoped("pages", p.page_id);
      return;
    }
    if (p?.type === "block_id") {
      await scoped("blocks", p.block_id);
      return;
    }
    if (
      p?.type === "database_id" ||
      (p?.type === "data_source_id" && p.database_id)
    ) {
      await scoped("databases", p.database_id);
      return;
    }
    if (p?.type === "data_source_id") {
      await scoped("data_sources", p.data_source_id);
      return;
    }
    throw Error("Outside project page tree");
  }
  const target = id(a.page_id ?? root);
  const page = async () => {
    if (target !== root) await scoped("pages", target);
  };
  const pagingArgs = {
    page_size: a.page_size ?? 10,
    ...(a.cursor ? { start_cursor: a.cursor } : {}),
  };
  if (name === "search_pages") {
    pagingArgs.page_size = Math.min(pagingArgs.page_size, a.body ? 4 : 25);
    const data = await api("search", "POST", {
      query: a.body ? undefined : a.query,
      filter: { property: "object", value: "page" },
      ...pagingArgs,
    });
    const pages = [];
    for (const p of data.results) {
      try {
        await verify("pages", p.id, p);
      } catch (e) {
        if (e.message === "Outside project page tree") continue;
        throw e;
      }
      const item = {
        ...summary(p),
        title: Object.values(p.properties)
          .find((x) => x.type === "title")
          ?.title.map((t) => t.plain_text)
          .join(""),
      };
      if (a.body) {
        const m = await api("pages/" + id(p.id) + "/markdown");
        const pos = m.markdown.toLowerCase().indexOf(a.query.toLowerCase());
        if (pos < 0) continue;
        item.snippet = m.markdown.slice(Math.max(0, pos - 60), pos + 140);
      }
      pages.push(item);
    }
    return { pages, more: data.has_more, next_cursor: data.next_cursor };
  }
  if (name === "get_database")
    return a.database_id
      ? scoped("databases", a.database_id)
      : scoped("data_sources", a.source_id ?? schedule);
  if (name === "create_database") {
    await page();
    return api("databases", "POST", {
      parent: { type: "page_id", page_id: target },
      title: rich(a.title),
      initial_data_source: { properties: columns(a.columns, true) },
    });
  }
  if (name === "update_database") {
    const db = await scoped("databases", a.database_id);
    check(a.title || Object.keys(a.columns ?? {}).length, "No changes");
    if (a.columns) {
      check(db.data_sources.length === 1, "Expected one source");
      const ds = await scoped("data_sources", db.data_sources[0].id);
      const added = columns(a.columns, false);
      for (const k of Object.keys(added))
        check(
          !Object.hasOwn(ds.properties, k) &&
            !Object.values(ds.properties).some((p) => p.id === k),
          "Column exists",
        );
      await api("data_sources/" + id(ds.id), "PATCH", { properties: added });
    }
    if (a.title)
      await api("databases/" + id(db.id), "PATCH", { title: rich(a.title) });
    return summary(db);
  }
  if (name === "query_database") {
    const ds = await scoped("data_sources", a.source_id ?? schedule);
    const r = await api("data_sources/" + id(ds.id) + "/query", "POST", {
      ...pagingArgs,
      filter: a.filter,
      sorts: a.sorts,
    });
    return {
      results: r.results.map((p) => ({
        ...summary(p),
        properties: p.properties,
      })),
      next_cursor: r.next_cursor,
      has_more: r.has_more,
    };
  }
  if (["save_task", "create_row", "update_row"].includes(name)) {
    let input = a.properties,
      sourceId = a.page_id ? undefined : id(a.source_id ?? schedule);
    if (a.page_id) {
      const row = await scoped("pages", target);
      sourceId = id(row.parent.data_source_id);
      if (name === "save_task")
        check(sourceId === schedule, "Wrong task database");
    }
    if (name === "save_task") {
      check(a.page_id || a.title, "New task needs title");
      check(!a.end || a.start, "Supply start with end");
      input = {};
      for (const [key, col] of Object.entries({
        title: "할 일",
        assignees: "담당자",
        status: "상태",
        phase: "단계",
        criteria: "완료 기준",
      }))
        if (key in a) input[col] = a[key];
      if (a.start) input["작업 기간"] = { start: a.start, end: a.end };
    }
    const ds = await scoped("data_sources", sourceId);
    const fields = properties(ds.properties, input, task, members);
    if (a.page_id)
      return summary(
        await api("pages/" + target, "PATCH", { properties: fields }),
      );
    return summary(
      await api("pages", "POST", {
        parent: { type: "data_source_id", data_source_id: sourceId },
        properties: fields,
        markdown: a.markdown,
      }),
    );
  }
  if (a.block_id) {
    check(!a.page_id, "Choose block_id or page_id");
    const b = await scoped("blocks", a.block_id);
    check(b.type !== "synced_block", "Use original block");
  }
  await page();
  const block = a.block_id ? id(a.block_id) : target;
  const qs = new URLSearchParams(pagingArgs);
  if (name === "list_comments")
    return api("comments?block_id=" + block + "&" + qs);
  if (name === "add_comment")
    return summary(
      await api("comments", "POST", {
        parent: { page_id: target },
        rich_text: rich(a.text),
      }),
    );
  if (name === "list_blocks") return api("blocks/" + block + "/children?" + qs);
  if (name === "edit_block") {
    const b = await scoped("blocks", block);
    check(
      blockTypes.includes(b.type) && (a.text || a.checked !== undefined),
      "Unsupported block or empty edit",
    );
    check(a.checked === undefined || b.type === "to_do", "Not a checkbox");
    return summary(
      await api("blocks/" + block, "PATCH", {
        [b.type]: {
          rich_text: a.text ? rich(a.text) : undefined,
          checked: a.checked,
        },
      }),
    );
  }
  if (name === "insert_block" || name === "attach_image") {
    let child, position;
    if (a.after_id) {
      const sibling = await scoped("blocks", a.after_id);
      check(id(sibling.parent[sibling.parent.type]) === block, "Wrong sibling");
      position = { type: "after_block", after_block: { id: id(a.after_id) } };
    }
    if (name === "insert_block") {
      const type = a.kind ?? "paragraph";
      check(a.checked === undefined || type === "to_do", "Not a checkbox");
      child = { type, [type]: { rich_text: rich(a.text), checked: a.checked } };
    } else {
      check(!!a.url !== !!a.base64, "Provide one image source");
      let image;
      if (a.url) {
        const u = new URL(a.url);
        check(
          u.protocol === "https:" && !u.username && !u.password,
          "HTTPS only",
        );
        image = { type: "external", external: { url: u.href } };
      } else {
        const bytes = Uint8Array.fromBase64(a.base64);
        const mime =
          bytes[0] === 137
            ? "png"
            : bytes[0] === 255
              ? "jpeg"
              : bytes[0] === 71
                ? "gif"
                : bytes[0] === 82
                  ? "webp"
                  : null;
        check(mime && bytes.length <= 1048576, "Invalid image");
        const filename = "image." + mime;
        const upload = await api("file_uploads", "POST", {
          mode: "single_part",
          filename,
          content_type: "image/" + mime,
        });
        const form = new FormData();
        form.append(
          "file",
          new Blob([bytes], { type: "image/" + mime }),
          filename,
        );
        await api("file_uploads/" + id(upload.id) + "/send", "POST", form);
        image = { type: "file_upload", file_upload: { id: upload.id } };
      }
      child = {
        type: "image",
        image: { ...image, caption: a.caption ? rich(a.caption) : [] },
      };
    }
    const r = await api("blocks/" + block + "/children", "PATCH", {
      children: [child],
      position,
    });
    return summary(r.results[0]);
  }
  if (name === "move_page") {
    const dest = id(a.parent_id);
    check(
      target !== root && dest !== target,
      "Cannot move root or move into self",
    );
    const p = await scoped("pages", target);
    check(p.parent.type === "page_id", "Move regular pages only");
    if (dest !== root) await scoped("pages", dest);
    return summary(
      await api("pages/" + target + "/move", "POST", {
        parent: { type: "page_id", page_id: dest },
      }),
    );
  }
  if (name === "rename_page") {
    const p = await scoped("pages", target);
    const key = Object.keys(p.properties).find(
      (k) => p.properties[k].type === "title",
    );
    check(key, "Title unavailable");
    return summary(
      await api("pages/" + target, "PATCH", {
        properties: { [key]: { title: rich(a.title) } },
      }),
    );
  }
  const path = "pages/" + target + "/markdown";
  if (name === "read_page") return api(path);
  if (name === "create_page")
    return summary(
      await api("pages", "POST", {
        parent: { page_id: target },
        properties: { title: { title: rich(a.title) } },
        markdown: a.markdown,
      }),
    );
  check(
    name === "append_text" || name === "edit_text",
    "Unsupported operation",
  );
  const patch =
    name === "append_text"
      ? { type: "insert_content", insert_content: { content: a.markdown } }
      : {
          type: "update_content",
          update_content: {
            content_updates: [
              {
                old_str: a.old_text,
                new_str: a.new_text,
                replace_all_matches: false,
              },
            ],
            allow_deleting_content: false,
          },
        };
  await api(path, "PATCH", patch);
  return { updated: target };
}
export default {
  async fetch(req, env) {
    const reply = (data, status = 200) =>
      Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    if (new URL(req.url).pathname !== "/mcp")
      return new Response(null, { status: 404 });
    const token = /^Bearer ([0-9a-f]{64})$/i.exec(
      req.headers.get("Authorization") || "",
    )?.[1];
    const hash =
      token &&
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(token),
          ),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
    if (!hash || hash !== env.KEY_HASH)
      return new Response(null, {
        status: 401,
        headers: { "WWW-Authenticate": "Bearer" },
      });
    if (req.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415 });
    const error = (id, code, message, status = 200) =>
      reply({ jsonrpc: "2.0", id, error: { code, message } }, status);
    let msg;
    try {
      let size = 0,
        raw = "";
      const decoder = new TextDecoder();
      for await (const chunk of req.body) {
        size += chunk.length;
        if (size > 1500000) return new Response(null, { status: 413 });
        raw += decoder.decode(chunk, { stream: true });
      }
      msg = JSON.parse(raw + decoder.decode());
    } catch {
      return error(null, -32700, "Parse error", 400);
    }
    if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string")
      return error(null, -32600, "Invalid request", 400);
    let config;
    try {
      const members = JSON.parse(env.ASSIGNEES_JSON || "{}");
      const schedule = env.TASK_SOURCE_ID ? id(env.TASK_SOURCE_ID) : undefined;
      config = {
        members,
        schedule,
        root: id(env.ROOT_PAGE_ID),
        ...buildTools(members, schedule),
      };
    } catch {
      return error(msg.id, -32603, "Invalid server configuration");
    }
    const { id: requestId, method, params } = msg;
    if (requestId === undefined) return new Response(null, { status: 202 });
    const ok = (result) => reply({ jsonrpc: "2.0", id: requestId, result });
    if (method === "initialize")
      return ok({
        protocolVersion: versions.includes(params?.protocolVersion)
          ? params.protocolVersion
          : versions[0],
        capabilities: { tools: {} },
        serverInfo: { name: "notion-workers-mcp", version: "2.0.0" },
      });
    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: config.tools });
    if (method !== "tools/call")
      return error(requestId, -32601, "Method not found");
    try {
      const data = await call(
        env,
        params?.name,
        params?.arguments ?? {},
        config,
      );
      return ok({ content: [{ type: "text", text: JSON.stringify(data) }] });
    } catch (e) {
      return ok({
        isError: true,
        content: [{ type: "text", text: e.message }],
      });
    }
  },
};
