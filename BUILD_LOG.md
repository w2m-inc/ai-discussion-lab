# BUILD_LOG

## 初期実装（MVP）

### 作業内容

- `SPEC.md` / `CLAUDE.md` をレビューし、設計合意ドキュメントを作成（要件・JSON Schema・
  ファイル構成・実装順序・リスク・不足仕様）。
- Next.js (App Router / TypeScript / src-dir) を scaffold。LangChain.js のプロバイダ
  （`@langchain/openai` `@langchain/anthropic` `@langchain/google-genai`）と `zod` を導入。
- 階層型データモデルで実装:
  - `src/lib/config.ts` — モデル一覧・各社最安デフォルト・Traits・LLMパラメータ・文字数制約。
  - `src/lib/schema.ts` — LLM返却の最小Zodスキーマ + 内部モデル型 + 主張ID採番（`A-r1`形式）。
  - `src/lib/llm.ts` — プロバイダ共通の `invokeJson`（JSON抽出 → Zod検証 → リトライ1回、timeout/maxTokens適用）。
  - `src/lib/prompts.ts` — Round1〜5 + ファシリテーターのプロンプト（日本語・JSONのみ・文字数制約）。
  - `src/lib/discussion.ts` — 5ラウンド制御（ラウンド内は並列）、ID/発話者/対象の付与、ファシリ用議論記録の組立。
  - `src/app/api/discuss/route.ts` — オーケストレーションAPI（`runtime=nodejs`、`maxDuration=60`、エラーJSON返却）。
  - `src/app/page.tsx` + `src/components/*` — テーマ入力・エージェント/ファシリ設定・4区分の結果表示。
- `README.md` / `.env.example` 整備、`.env.local` は `.gitignore` 済みを確認。

### 設計上の決定

- **データモデルは階層型**: LLMには最小JSONのみ返させ、id/agentId/authorId/round/targetClaimId は
  コードが付与。Comment の `target`（対象エージェント）だけはLLMが指定し、現行主張IDに解決する。
- **Comment は配列返却**: Round2/4 で1人が2人にコメントするため、1呼び出しで `comments[]` を返し
  呼び出し回数を16回に維持。
- **JSON強制 + Zod検証 + リトライ**: LangChainのstructured outputは各社差があるため、
  プロンプト強制＋受信後検証で統一。
- **temperatureは未設定**: 一部モデルが拒否するため、プロバイダ差を避けて指定しない。

### 問題と解決

- `create-next-app` が既存の `CLAUDE.md` / `SPEC.md` 等と衝突 → 一時退避してから scaffold、後で復元。
- 各社の最安モデルIDは将来変わり得るため、`config.ts` に集約してUI/設定から差し替え可能にした。

### 気付き

- 最大の運用リスクは Vercel 関数タイムアウト。ラウンド内並列化＋最安モデル＋maxTokens圧縮で
  対応し、足りなければ Pro(300s) を README に明記。
- 文字数制約はLLMが超過し得るためソフト制約として扱い、ハード切詰めはしない方針とした。

### 検証

- `npm run build` 成功（TypeScriptエラー0）。
- `npm run lint` 成功。
