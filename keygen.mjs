import { randomBytes, createHash } from "node:crypto";
const key = randomBytes(32).toString("hex");
console.log("MCP client only (store privately): Bearer " + key);
console.log(
  "Worker KEY_HASH: " + createHash("sha256").update(key).digest("hex"),
);
