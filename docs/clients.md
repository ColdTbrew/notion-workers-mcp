# Claude와 Codex에 Page Bridge 연결하기

[Claude Desktop](#claude-desktop) · [Claude Code](#claude-code) · [Codex](#codex) · [에이전트용 요청문](agent.md)

## 준비물

처음 설치한다면 [Worker 배포](../README.md#quick-start)를 먼저 마친다. 이미 배포했다면 같은 Worker를 다시 만들거나 키를 새로 생성할 필요가 없다.

- **서버 주소**는 배포 결과에 나온 본인 HTTPS 주소에 `/mcp`를 한 번만 붙인다. 아래 예시의 `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/mcp` 전체를 바꾼다.
- **클라이언트 키**는 `node keygen.mjs` 출력 첫 줄의 `Bearer` 다음에 나오는 소문자 16진수 64자리다. 두 번째 줄의 해시도 64자리이므로 혼동하지 않도록 한다.
- **Worker 전용 값**은 `KEY_HASH`, `NOTION_TOKEN`, `ROOT_PAGE_ID`다. 클라이언트에는 이 값들이 필요 없다.

이 공개 버전은 개인용이다. 주소만 알아서는 호출할 수 없지만, 클라이언트 키를 가진 사람은 연결된 봇의 모든 활성 도구를 쓸 수 있다. 개별 Notion 사용자나 게스트 권한을 대조하지 않는다. 키를 다른 사람에게 전달하지 않는다. 노출됐다면 Worker에서 KEY_HASH를 제거하거나 새 해시로 교체하고 본인 클라이언트도 갱신한다.

## Claude Desktop

1. **Customize → Connectors → Add → Custom → Web**을 연다. 이름은 `Page Bridge`, URL은 본인의 MCP 주소로 입력한다.
2. **Continue**를 누르고 **Authentication → No sign in**을 선택한다. 이 서버는 매 요청의 헤더로 인증한다.
3. 화면에 맞춰 다음 중 한 가지 방식만 사용한다.

   | 보이는 입력란 | 넣을 값 |
   | --- | --- |
   | Request headers | 이름은 `Authorization`, 값은 `Bearer <클라이언트 키>` |
   | Send as → Authorization: Bearer | 64자리 키만 입력 |

   꺾쇠는 빼고, 직접 헤더를 작성할 때는 Bearer 다음에 공백을 한 칸 둔다.
4. **Add**를 누른다. 새 채팅에서 **+**를 열고 Page Bridge를 활성화한 뒤 아래 [읽기 테스트](#읽기-테스트)를 실행한다.

Claude의 웹 커넥터는 Anthropic 서버에서 요청을 보내므로 외부 HTTPS 접속이 가능해야 한다. 클라이언트 키는 Claude의 커넥터 설정에서 처리된다. 무료 계정은 맞춤 커넥터 한 개까지 지원한다. [Anthropic 공식 가이드](https://claude.com/docs/connectors/custom/add-unlisted)

## 터미널에 키 준비하기

Claude Code와 Codex CLI는 시작할 때 `PAGE_BRIDGE_KEY` 환경 변수를 읽는다. 아래 명령 중 하나를 **직접 로컬 터미널**에서 실행하고, 입력 대기 중에 키만 붙여넣은 뒤 Enter를 누른다. 키가 화면에 보이지 않는 것이 정상이다. 터미널을 닫으면 다시 설정해야 한다.

macOS zsh 또는 Bash

```sh
printf 'Page Bridge key > '
read -rs PAGE_BRIDGE_KEY
printf '\n'
export PAGE_BRIDGE_KEY
```

Windows PowerShell 7+

```powershell
$env:PAGE_BRIDGE_KEY = Read-Host 'Page Bridge key' -MaskInput
```

환경 변수는 하위 프로세스에도 전달될 수 있다. 신뢰하는 폴더에서만 사용하고, 작업을 마치면 터미널을 닫는다. 키를 채팅, 스크린샷, 저장소, 셸 명령에 직접 넣지 않는다.

## Claude Code

1. 사용할 프로젝트 루트의 `.mcp.json`에 아래 설정을 추가한다. 기존 파일이 있다면 `mcpServers` 안에 `page-bridge` 항목만 병합한다. URL만 교체하고 `${PAGE_BRIDGE_KEY}`는 문자 그대로 유지한다. 프로젝트 설정은 다른 사용자에게 보일 수 있으니 개인 주소를 포함한 파일을 커밋하지 않는다.

```json
{
  "mcpServers": {
    "page-bridge": {
      "type": "http",
      "url": "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer ${PAGE_BRIDGE_KEY}"
      }
    }
  }
}
```

2. [키를 준비한 터미널](#터미널에-키-준비하기)에서 프로젝트 루트로 이동해 `claude`를 실행한다. 프로젝트 MCP 승인 안내가 나오면 주소를 확인하고 승인한다.
3. `/mcp`에서 연결을 확인하고 읽기 테스트를 실행한다.

[Claude Code MCP 설정과 환경 변수](https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json)

## Codex

[키를 준비한 터미널](#터미널에-키-준비하기)에서 아래 두 방법 중 하나를 선택한다. 이미 같은 이름이 등록돼 있으면 먼저 URL과 환경 변수 이름을 확인한다.

**CLI 등록**

```sh
codex mcp add page-bridge --url "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/mcp" --bearer-token-env-var PAGE_BRIDGE_KEY
codex mcp get page-bridge
```

**설정 파일로 등록**

사용자 설정 `~/.codex/config.toml` 또는 신뢰한 프로젝트의 `.codex/config.toml`에 아래 항목을 병합한다.

```toml
[mcp_servers.page-bridge]
url = "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/mcp"
bearer_token_env_var = "PAGE_BRIDGE_KEY"
```

Codex가 Bearer 접두사를 붙인다. 환경 변수에는 키만 넣는다. 같은 터미널에서 `codex`를 새로 실행하고 `/mcp`로 확인한다. 데스크톱 앱이나 IDE는 별도로 실행한 터미널의 환경 변수를 상속하지 않을 수 있다. 이때는 해당 앱의 실행 환경에서 변수를 제공하고 앱을 완전히 재시작한다. 먼저 CLI에서 확인하면 설정 문제와 앱 환경 문제를 구분할 수 있다.

[Codex 공식 MCP 문서](https://developers.openai.com/codex/mcp/)

## 읽기 테스트

새 대화에 복사한다.

```text
Page Bridge 연결만 확인해 줘. 사용 가능한 도구 수를 확인하고 read_page를 인자 없이 한 번 호출해 줘.
문서 본문이나 인증 정보는 출력하지 말고 읽기 성공 여부만 알려줘. 문서는 수정하지 마.
```

기본 도구는 19개이며 TASK_SOURCE_ID를 설정하면 20개다. 도구 목록만 보여도 Notion 권한 검증은 아직 끝나지 않았다.

| 증상 | 확인할 항목 |
| --- | --- |
| Worker HTTP 401 | 클라이언트 키와 해시가 서로 맞는지, Bearer가 한 번만 들어갔는지 확인 |
| Notion HTTP 401 | Worker의 NOTION_TOKEN이 유효한지 확인 |
| Notion HTTP 403 또는 404 | 연결의 콘텐츠 권한, 루트 ID, 해당 페이지의 연결 허용 여부 확인 |
| Invalid server configuration | ROOT_PAGE_ID 형식과 선택 설정인 TASK_SOURCE_ID 및 ASSIGNEES_JSON 확인 |
| 도구가 보이지 않음 | URL의 /mcp, 환경 변수 전달, 커넥터 활성화 확인 후 새 세션 시작 |
| 브라우저에서 401 또는 405 | 주소창은 인증된 MCP POST 요청을 보내지 않으므로 위 읽기 테스트 사용 |
