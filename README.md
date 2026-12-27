# Page Bridge · MCP for Notion on Cloudflare Workers

A self-hosted, single-user MCP server for one Notion page tree. Use a compatible AI client to work with Markdown, blocks, databases, comments and images. No hosted endpoint, account, content or credentials are included. Independent project, unaffiliated with Notion or Cloudflare.

[한국어 설치 안내](#한국어-설치-안내) · [Notion internal connections](https://developers.notion.com/guides/connections-and-tokens/internal-connections) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

## Connect your client · 설치 가이드

[Claude Desktop](docs/clients.md#claude-desktop) · [Claude Code](docs/clients.md#claude-code) · [Codex CLI / 앱](docs/clients.md#codex) · [에이전트에 바로 붙여넣기 / Copy a setup prompt](docs/agent.md)

New deployment? Start with [Quick start](#quick-start). Already deployed? Keep your existing key and use the client guide above. Only the MCP client key goes into the connector. Keep the Notion token in Worker secrets.

처음이라면 [배포부터 요청하기](docs/agent.md#처음부터-배포하고-연결하기), 이미 서버가 있다면 [연결만 요청하기](docs/agent.md#이미-배포한-worker에-연결만-하기)를 복사하세요. 채팅에 키나 토큰을 넣지 마세요.

```mermaid
sequenceDiagram
    participant C as MCP client
    participant W as Your Cloudflare Worker
    participant N as Notion API
    C->>W: POST /mcp · client Bearer key
    W->>W: Compare SHA-256 with KEY_HASH
    alt Invalid key
        W-->>C: HTTP 401
    else Valid tool call
        W->>W: Check tool and input schema
        W->>N: Read parent metadata with NOTION_TOKEN as needed
        N-->>W: Page, block or database parents
        alt Outside ROOT_PAGE_ID
            W-->>C: Refuse request
        else Within scope
            W->>N: Execute the requested operation
            N-->>W: Result
            W-->>C: JSON-RPC tool result
        end
    end
```

## Quick start

Use Node.js 22.12+ and a Cloudflare Workers account. Each authorized workspace member should deploy their own instance for their own use. Use a new Worker name if the default name is already taken in your account.

1. In the [Notion developer portal](https://app.notion.com/developers/connections), create a dedicated internal API token connection for your workspace. Grant read, insert and update content, plus read/insert comments if needed. Under Content access, grant **only the chosen root page**. Its descendants inherit access. Copy its 32-hex page ID from the page URL, excluding any query string.
2. Run these commands locally. Keep the generated client key in a password manager. Never paste it into chat or commit it.

```sh
git clone https://github.com/ColdTbrew/notion-workers-mcp.git
cd notion-workers-mcp
node test.mjs
node keygen.mjs
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put ROOT_PAGE_ID
npx wrangler@4 secret put NOTION_TOKEN
npx wrangler@4 secret put KEY_HASH
```

Enter each value at its prompt. KEY_HASH is the digest printed by keygen, without its label. The Worker rejects requests until configured. No KV, D1, R2, container or AI inference binding is needed. Free-tier quotas and your AI client's terms still apply.

3. Follow the [client guide](docs/clients.md). Use your deployment URL plus `/mcp`. In Claude Desktop choose No sign in and set the Authorization header to the Bearer value from keygen. In Claude Code or Codex, set PAGE_BRIDGE_KEY to the raw key in the launching shell. Claude Code expands it in .mcp.json and Codex reads it through --bearer-token-env-var. Opening the URL in a browser does not test MCP.
4. In a new chat, ask the client to invoke `read_page` with no arguments. Verify the root before approving any edits.

## Tools

| Area | Tools |
| --- | --- |
| Pages | read_page, search_pages, create_page, append_text, edit_text, rename_page, move_page |
| Databases | get_database, create_database, update_database, query_database, create_row, update_row |
| Blocks | list_blocks, insert_block, edit_block |
| Comments and images | list_comments, add_comment, attach_image |
| Optional | save_task |

Use `get_database` with a database ID to discover data source IDs. Pass a source ID for queries and row creation unless a default is configured. For title search pass a query. For body search also pass `body: true` and follow next_cursor even after empty batches. Body search scans at most four pages per batch and may miss truncated or unsupported content. Images accept HTTPS links or raw Base64 up to 1 MiB decoded. Replacing block text can remove inline formatting.

### Optional task template

Set `TASK_SOURCE_ID` via `npx wrangler@4 secret put TASK_SOURCE_ID` to enable save_task for an existing Korean task data source beneath the root. It uses 할 일 (title), 상태 (status with 할 일, 진행 중, 검토 중, 완료), 작업 기간 (date), 담당자 (people), 단계 (select), 완료 기준 (rich text). Only fields supplied are written. For other schemas use create_row and update_row directly.

For people properties, set `ASSIGNEES_JSON` via the same secret command to an alias-to-Notion-user-ID JSON object such as `{"alex":"<user UUID>"}`. Aliases are visible to the authenticated client. They identify assignees, not permitted callers.

## Trust boundary

- Anyone holding the client key can use every enabled tool as the same Notion bot. Keep this endpoint personal. Do not share credentials, resell access, or use it to bypass workspace or guest restrictions. Use [OAuth](https://developers.notion.com/guides/connections-and-tokens/public-integrations/overview) for an app serving other workspaces.
- Notion content goes through your Worker to your AI client. The Worker has no application database. Use a dedicated connection with minimum permissions. Parent checks are defense in depth, not a substitute for Notion access controls. Review writes, especially when documents include untrusted instructions.
- To revoke access, remove KEY_HASH or replace it with a fresh digest. Rotate the Notion token separately if compromised. No page deletion tool is provided.
- Run `node test.mjs` for offline tests with synthetic data and `npx wrangler@4 deploy --dry-run` to check the bundle.

## 한국어 설치 안내

개인용으로 직접 배포하는 비공식 MCP 서버입니다. 위 명령을 순서대로 실행하세요.

1. Notion 개발자 포털에서 내부 연결을 만들고 사용할 최상위 페이지 하나만 연결하세요. 본문 읽기·삽입·수정과 필요한 댓글 권한만 부여하세요.
2. ROOT_PAGE_ID에는 최상위 페이지 ID, NOTION_TOKEN에는 내부 연결 토큰, KEY_HASH에는 키 생성기가 출력한 해시를 넣으세요. 실제 인증키는 클라이언트에만 보관하세요.
3. Claude Desktop의 맞춤 웹 커넥터에서 배포 주소 뒤에 `/mcp`를 붙이고 Authorization 헤더에 `Bearer 개인키`를 입력하세요. 새 채팅에서 먼저 최상위 문서를 읽어 확인하세요.
4. 기본 도구는 19개입니다. 일정 DB를 연결하면 save_task가 추가됩니다. 사용자별 Notion 권한을 자동으로 확인하지 않으므로 다른 사람에게 키를 전달하지 마세요.

MIT licensed. Third-party service terms apply separately.
