import worker from "./worker.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const token = "1".repeat(64);
const env = {
  NOTION_TOKEN: "mock",
  ROOT_PAGE_ID: "1".repeat(32),
  TASK_SOURCE_ID: "2".repeat(32),
  ASSIGNEES_JSON: JSON.stringify({
    alice: "3".repeat(32),
    bob: "4".repeat(32),
  }),
  KEY_HASH: createHash("sha256").update(token).digest("hex"),
};
const root = "11111111111111111111111111111111",
  child = "a".repeat(32),
  outside = "b".repeat(32),
  item = "c".repeat(32),
  db = "d".repeat(32);
const writes = [];
global.fetch = async (url, opts) => {
  if (opts.method !== "GET") {
    writes.push([url, JSON.parse(opts.body)]);
    return Response.json({ id: child });
  }
  if (url.endsWith("/markdown")) return Response.json({ markdown: "ok" });
  const target = url.split("/").pop();
  const parent =
    target === item
      ? { type: "data_source_id", database_id: db }
      : [db, child].includes(target)
        ? { type: "page_id", page_id: root }
        : { type: "workspace" };
  return Response.json({ parent });
};
async function call(name, args) {
  const r = await worker.fetch(
    new Request("https://example.org/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    }),
    env,
  );
  return (await r.json()).result;
}
for (const page_id of [outside, "../users", "", null]) {
  const result = await call("append_text", { page_id, markdown: "test" });
  assert(result.isError);
}
assert.equal(writes.length, 0);
for (const page_id of [root, child, item])
  assert.equal(
    JSON.parse((await call("read_page", { page_id })).content[0].text).markdown,
    "ok",
  );
await call("create_page", { title: "test", markdown: "text" });
await call("append_text", { page_id: child, markdown: "text" });
await call("edit_text", { page_id: item, old_text: "a", new_text: "b" });
assert.equal(writes.length, 3);
assert.equal(writes[0][1].parent.page_id, root);
assert.equal(writes[1][1].type, "insert_content");
assert.equal(writes[2][1].update_content.allow_deleting_content, false);
console.log("Scope, input and write tests passed");
for (const [name, args] of [
  ["move_page", { page_id: root, parent_id: child }],
  ["move_page", { page_id: child, parent_id: outside }],
  ["edit_block", { block_id: outside, text: "blocked" }],
  ["add_comment", { page_id: outside, text: "blocked" }],
  ["update_database", { database_id: outside, title: "blocked" }],
  ["query_database", { source_id: outside }],
  ["attach_image", { page_id: outside, url: "https://example.org/image.png" }],
  ["save_task", { title: "bad", assignees: ["unknown"] }],
  ["insert_block", { page_id: child, after_id: outside, text: "blocked" }],
])
  assert((await call(name, args)).isError, name);
assert.equal(writes.length, 3);
const schedule = "22222222222222222222222222222222";
const previous = global.fetch;
global.fetch = async (url, opts) => {
  if (url.endsWith("data_sources/" + schedule))
    return Response.json({
      id: schedule,
      parent: { type: "database_id", database_id: db },
      properties: {
        "할 일": { type: "title" },
        "작업 기간": { type: "date" },
        상태: { type: "status" },
        담당자: { type: "people" },
      },
    });
  if (url.endsWith("pages/" + item) && opts.method === "GET")
    return Response.json({
      parent: {
        type: "data_source_id",
        database_id: db,
        data_source_id: schedule,
      },
    });
  return previous(url, opts);
};
assert(
  !(
    await call("save_task", {
      title: "task",
      assignees: ["alice", "bob"],
      start: "2026-12-27",
      end: "2026-12-28",
      status: "진행 중",
    })
  ).isError,
);
assert.equal(writes[3][1].properties.담당자.people.length, 2);
assert.equal(writes[3][1].properties["작업 기간"].date.end, "2026-12-28");
assert(!(await call("save_task", { page_id: item, status: "완료" })).isError);
assert.deepEqual(writes[4][1].properties, {
  상태: { status: { name: "완료" } },
});
console.log("Project scope and schedule tests passed");
async function list(config, key = token) {
  const r = await worker.fetch(
    new Request("https://example.org/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 17, method: "tools/list" }),
    }),
    config,
  );
  if (r.status !== 200) return r.status;
  const result = await r.json();
  assert.equal(result.id, 17);
  return result.result.tools;
}
assert.equal(await list(env, "0".repeat(64)), 401);
assert.equal((await list(env)).length, 20);
const minimal = {
  ...env,
  ASSIGNEES_JSON: undefined,
  TASK_SOURCE_ID: undefined,
};
assert.equal((await list(minimal)).length, 19);
delete env.TASK_SOURCE_ID;
assert((await call("save_task", { title: "hidden" })).isError);
assert(
  !(await call("update_row", { page_id: item, properties: { 상태: "완료" } }))
    .isError,
);
console.log("Single-key auth and optional project configuration passed");
