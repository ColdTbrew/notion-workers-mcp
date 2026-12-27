# 에이전트에게 복사해서 보내기

본인 환경에 맞는 요청문 하나만 복사하세요. 키나 토큰은 이 요청문에 넣지 마세요.

## 처음부터 배포하고 연결하기

```text
https://github.com/ColdTbrew/notion-workers-mcp 를 내 개인용으로 설치해 줘.
README.md와 docs/clients.md를 먼저 확인해. 내 환경에서 Claude Desktop, Claude Code, Codex 중
어떤 클라이언트를 쓸지 불명확하면 한 번만 물어봐.

1. 기존 설치와 Cloudflare 계정을 확인하고 다른 Worker나 기존 설정을 덮어쓰지 마.
2. 무료 Workers와 기본 workers.dev 주소만 써. 유료 전환이나 결제, 별도 저장소 생성은 하지 마.
3. 내가 지정한 Notion 최상위 페이지와 그 하위 문서에만 전용 내부 연결을 허용해.
   선택할 계정이나 루트가 불분명하면 먼저 확인해.
4. 로컬 테스트와 배포 사전 검사를 통과한 뒤 배포해.
5. 개인키와 Notion 토큰을 채팅, 로그, Git, 명령행 인수에 노출하지 마.
   keygen.mjs는 원본 키를 출력하므로 에이전트가 출력을 수집하는 터미널에서 실행하지 마.
   내가 별도 로컬 터미널에서 실행하고 비밀 입력창이나 Wrangler 대화형 프롬프트로 값을 넣도록 안내해.
   Worker에는 NOTION_TOKEN, ROOT_PAGE_ID, KEY_HASH를 설정하고 클라이언트에는 원본 MCP 키만 써.
6. docs/clients.md에 따라 선택한 클라이언트에 연결해. 수동 로그인이 꼭 필요하면 그 단계만 알려줘.
7. tools/list와 인자 없는 read_page로 검증해. 문서를 수정하거나 본문을 출력하지 마.
   마지막에 도구 수, 읽기 성공 여부, 남은 수동 단계만 알려줘.
```

## 이미 배포한 Worker에 연결만 하기

```text
https://github.com/ColdTbrew/notion-workers-mcp/blob/main/docs/clients.md 를 참고해서
이미 배포된 내 Page Bridge를 이 클라이언트에 연결해 줘. 서버 배포나 키 재발급은 하지 마.
주소는 내가 지정한 HTTPS /mcp 주소만 사용하고, 모르면 주소만 물어봐.
기존 MCP 설정은 유지해. 키를 채팅으로 요구하거나 환경 변수 값을 출력하지 마.
Claude Code와 Codex는 PAGE_BRIDGE_KEY 환경 변수를 참조하고,
Claude Desktop이면 내가 커넥터의 인증 헤더에 직접 키를 넣도록 안내해.
도구 목록과 read_page로 읽기만 검증하고, 실패하면 비밀값을 가린 채 원인을 설명해 줘.
```

## English · install and verify

```text
Install https://github.com/ColdTbrew/notion-workers-mcp for my own use.
Follow README.md and docs/clients.md. Confirm my target client, account and root page if unclear.
Reuse an existing deployment when available. Preserve unrelated settings. Use only Workers Free
and the default workers.dev hostname. Do not enable billing. Scope a dedicated Notion connection
to my chosen root. Run the tests and dry-run before deploying. Keep all secrets out of chat,
logs, Git and command arguments. Have me run keygen.mjs privately and use secure prompts.
Use PAGE_BRIDGE_KEY for Claude Code or Codex, or guide me through Claude Desktop's header field.
Verify tools/list and read_page without editing or printing any document contents.
Report tool count, read status and any remaining user-only steps.
```
