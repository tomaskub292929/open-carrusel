# Open Carrusel

AI-powered Instagram carousel builder. Next.js 16 + React 19 + TypeScript + Tailwind v4.

## Architecture

- **Frontend**: React app at localhost:3000 with chat panel (left), carousel preview (center), slide filmstrip (bottom)
- **AI Agent**: Claude CLI spawned as subprocess via `/api/chat`, communicates through SSE streaming
- **Storage**: JSON files in `/data/` with async-mutex locking and atomic writes
- **Export**: Puppeteer screenshots HTML slides to PNG at exact Instagram dimensions
- **Slides**: Full HTML documents rendered in sandboxed iframes. `wrapSlideHtml()` in `src/lib/slide-html.ts` is the shared rendering contract between preview and export.

## Key Files

- `src/lib/chat-system-prompt.ts` — Dynamic system prompt (injects brand config + carousel context)
- `src/lib/slide-html.ts` — `wrapSlideHtml()` wraps slide body HTML into full documents
- `src/lib/data.ts` — JSON storage with proper async-mutex and atomic writes
- `src/lib/carousels.ts` — Carousel and slide CRUD with version history
- `src/lib/claude-path.ts` — Portable Claude CLI discovery

## API Routes

All at localhost:3000:

- `POST /api/chat` — Claude CLI subprocess + SSE streaming
- `GET/POST /api/carousels` — List/create carousels
- `GET/PUT/DELETE /api/carousels/[id]` — Single carousel
- `POST /api/carousels/[id]/slides` — Add slide
- `PUT/DELETE /api/carousels/[id]/slides/[slideId]` — Update/delete slide
- `PUT /api/carousels/[id]/slides` — Reorder slides (body: { slideIds: [...] })
- `POST /api/carousels/[id]/slides/[slideId]/undo` — Undo slide change
- `POST /api/carousels/[id]/export` — Export all slides to PNG ZIP
- `GET/PUT /api/brand` — Brand configuration
- `GET/POST /api/templates` — Templates
- `POST /api/upload` — Image upload (PNG/JPG/WebP only, max 10MB)
- `GET /api/fonts` — Google Fonts list

## Conventions

- Components max ~300 lines per file
- Use `cn()` from `src/lib/utils.ts` for class merging
- Types in `src/types/`, libs in `src/lib/`, components in `src/components/`
- All data mutations go through `src/lib/data.ts` (never direct fs writes for JSON)
- iframe slides always use `sandbox=""` attribute (no JavaScript execution)
- The Claude subprocess gets `--allowedTools Bash WebFetch` and uses curl to call local API routes

## Instagram Dimensions

- 1:1 = 1080x1080 (square)
- 4:5 = 1080x1350 (portrait, recommended)
- 9:16 = 1080x1920 (story)
- Max 10 slides per carousel

## Token Efficiency Principles

작업 시 토큰을 절약하고 효율을 높이기 위한 원칙:

### 파일 읽기
- 전체 파일 대신 필요한 줄 범위만 읽기 (`offset` + `limit` 활용)
- 파일 내용 확인 전 반드시 `Glob`/`Grep`으로 위치 먼저 파악
- 이미 읽은 파일은 재독하지 않기

### 탐색 전략
- 넓은 탐색은 `Explore` 서브에이전트에 위임
- `Grep`으로 심볼/문자열 검색 → 위치 확정 후 `Read`
- 아키텍처 질문은 `graphify-out/GRAPH_REPORT.md` 먼저 확인

### 컨텍스트 관리
- 60% 이상 사용 시 `/compact` 실행
- 대규모 결과는 서브에이전트로 격리해 메인 컨텍스트 보호
- 코드 블록 통째로 복사하지 말고 변경 부분만 `Edit` 사용

### 작업 방식
- 구현 전 계획을 먼저 제시하고 승인 받기
- 독립적인 작업은 병렬 도구 호출로 처리
- 한 번에 하나의 논리적 변경만 수행 (관련 없는 수정 금지)
- 완료된 태스크는 즉시 체크 (배치 처리 금지)

### 불필요한 작업 금지
- 지시 없이 주석·문서 파일 생성 금지
- 요청 범위 밖의 리팩토링·정리 금지
- 이미 타입 시스템이 표현하는 내용 재문서화 금지

## Slide HTML Rules

Slides store body-level HTML only (no `<html>`, `<head>`, `<!DOCTYPE>`). The `wrapSlideHtml()` function adds the full document structure, font loading, and dimension constraints. Slides should:

- Use inline styles or `<style>` tags
- Reference images as `/uploads/{filename}` paths
- Use Google Font family names in font-family declarations
- NOT contain `<script>` tags (enforced by iframe sandbox)
- Target the carousel's aspect ratio dimensions
