# AI Discussion Lab — 仕様レビュー & 実装計画

## Context（なぜこのレビューか）

`SPEC.md`（プロダクト仕様）と `CLAUDE.md`（開発規約）を読み、実装着手前に
要件・JSON Schema・ファイル構成・実装順序・リスク・不足仕様をレビューする。
本リポジトリはまだコードが無いグリーンフィールドであり、本ファイルが
実装の設計合意ドキュメントとなる。

目的物は「複数LLMが同一テーマを5ラウンド議論し、ファシリテーターが
論点を整理して可視化するWebアプリ」。MVP・シンプル最優先。

---

## 1. 要件レビュー

仕様の議論フローを整理すると、LLM呼び出しは合計 **16回**：

| ラウンド | 内容 | スキーマ | 呼び出し数 |
|---|---|---|---|
| Round1 | 各自が独立して主張 | Claim | 3 |
| Round2 | 残り2人にコメント (Agree/Disagree) | Comment | 3 |
| Round3 | コメントを受け修正/非修正 | Revision | 3 |
| Round4 | 再コメント | Comment | 3 |
| Round5 | 再修正/非修正 | Revision | 3 |
| 整理 | ファシリテーターが論点整理 | Facilitator | 1 |

**問題なし**：エージェント3人・モデル選択・Traits複数選択・ファシリ専用モデル・
JSON通信・結果4区分表示、はすべて実現可能でMVP範囲として妥当。

**要注意点**：
- Round2/4 は各エージェントが「残り2人」にコメントするが、`Comment` スキーマの
  `target` は単数。1人が2件コメントを返す構造の表現が未定義（→ 不足仕様 #1）。
- ファシリテーターは「全議論履歴」を入力に取る必要があるが、履歴の組み立て方は未記載。
- Traits の「デフォルト値」は仕様にあるが、A/B/C それぞれの初期値が未定義（→ 不足仕様 #2）。
- 文字数制約（title 30 / claim 200 など、全体約2,000字）の適用範囲が曖昧（→ 不足仕様 #3）。

---

## 2. JSON Schema レビュー & データモデル（階層型）

SPEC.md §8 のスキーマは「LLM応答の最小形」としては妥当だが、フロー実装と
トレーサビリティ（どの主張にどの批判が付いたか）には情報が不足。
**階層型データモデル**を採用する：LLM返却は最小に保ち、ID/発話者/対象は
オーケストレーション側（コード）が付与してLLMのID取り違えを防ぐ。

### LLMが返すJSON（最小・SPEC.md準拠）

- **Claim** `{title, claim, reason}` — そのまま採用。
- **Comment** `{target, agree[], disagree[], comment}` —
  - Round2/4で1人が2人にコメントするため、**1回の呼び出しで `comments: Comment[]`
    （2件）を返す**形に拡張（呼び出し数を16回に維持）。
  - `target` は対象エージェント（`"A"|"B"|"C"`）。**どの主張宛てかはLLMしか決められない
    ため、これだけはLLM返却に必須**。
  - `agree[] / disagree[]` の要素型は **論点を表す文字列配列**として扱う。
- **Revision** `{status, claim, reason}` — `status: "revised" | "unchanged"`。
  - `unchanged` 時の `claim` は直前主張の再掲、`reason` は「修正しない理由」。
  - `revised` 時の `reason` は「修正した理由」。意味づけはプロンプトで固定。
- **Facilitator** `{agreed[], resolved[], unresolved[{title, original[], criticisms[]}], nextTopics[]}` —
  配列要素は文字列。構造は妥当でそのまま採用。

### コードが付与する内部モデル

主張IDは `エージェント×ラウンド`（例 `A-r1`, `A-r3`）で安定させ、改訂をまたいでも
参照が崩れないようにする。`target`（エージェント）→ そのラウンド時点の現行 claimId に解決。

- **Claim** + `{ id:"A-r1", agentId:"A" }`
- **Comment** + `{ authorId:"B", round:2, targetClaimId:"A-r1" }`（authorは呼び出し中の
  エージェントをコードが付与、targetClaimIdは target から解決）
- **Revision** + `{ agentId:"A", round:3, claimId:"A-r3" }`（revised時はそのエージェントの
  現行主張となり、以降のコメントの参照先になる）

ファシリテーターには、この内部モデルから組み立てた構造化履歴を渡す。

**バリデーション方針**：LangChain の structured output ではなく（各社で挙動差が出るため）、
**プロンプトでJSON強制 + 受信後に Zod でパース/検証 + リトライ1回**を採用
（CLAUDE.md「パースエラーを考慮」「必要に応じてバリデーション」に合致）。

---

## 3. ファイル構成（提案）

Next.js App Router + TypeScript。過剰なレイヤーを作らない（CLAUDE.md準拠）。

```
src/
  app/
    page.tsx                  # 入力フォーム + 結果表示（メインUI）
    api/discuss/route.ts      # 議論オーケストレーション（サーバ側で全LLM呼び出し）
  lib/
    config.ts                 # モデル一覧・デフォルト・timeout・maxTokens・Traits定義
    llm.ts                    # LangChain.js プロバイダ生成（OpenAI/Anthropic/Gemini共通IF）
    prompts.ts                # ラウンド別プロンプトテンプレート
    schema.ts                 # Zodスキーマ + TS型（Claim/Comment/Revision/Facilitator）
    discussion.ts             # 5ラウンドのフロー制御
  components/
    AgentSettings.tsx         # モデル+Traits選択（A/B/C）
    FacilitatorSettings.tsx   # ファシリのモデル選択
    ResultView.tsx            # 4区分の結果表示
.env.example
.gitignore                    # .env.local を追加
README.md
BUILD_LOG.md
```

APIキーは `api/discuss/route.ts`（サーバ側）でのみ使用。`NEXT_PUBLIC_` には絶対に置かない。

---

## 4. 実装順序（チェックリスト）

- [ ] **0. 環境** — `npx create-next-app`（TS / App Router）、`.gitignore` に `.env.local`、
      `.env.example` 作成（OPENAI/ANTHROPIC/GOOGLE の各 API_KEY）
- [ ] **1. 設定** — `lib/config.ts`：モデル一覧（各社最安をデフォルト）、Traits一覧と
      A/B/Cデフォルト、timeout/maxTokens を一元管理
- [ ] **2. スキーマ** — `lib/schema.ts`：Zodで LLM返却スキーマ(Claim/Comment配列/Revision/Facilitator) +
      内部モデル型(id/agentId/authorId/round/targetClaimId/claimId を含む) + 主張ID採番ヘルパ(`A-r1`形式)
- [ ] **3. LLM層** — `lib/llm.ts`：プロバイダ切替（LangChain.js）、timeout/maxTokens適用、
      JSON抽出ヘルパ + パース失敗時リトライ
- [ ] **4. プロンプト** — `lib/prompts.ts`：Round1〜5 + Facilitator、文字数/JSON制約を明記
- [ ] **5. フロー** — `lib/discussion.ts`：5ラウンド制御（ラウンド内は3人並列）、履歴組立、
      Facilitator入力生成
- [ ] **6. API** — `app/api/discuss/route.ts`：リクエスト受領→discussion実行→結果返却、
      `maxDuration` 設定、エラーJSON返却
- [ ] **7. UI入力** — `page.tsx` + `AgentSettings`/`FacilitatorSettings`：テーマ入力・設定
- [ ] **8. UI結果** — `ResultView`：4区分表示、ローディング、エラー表示
- [ ] **9. 検証** — `npm run build` 成功、TSエラー0、ローカル動作確認
- [ ] **10. ドキュメント** — `README.md` / `BUILD_LOG.md` 更新
- [ ] **11. デプロイ準備** — Vercel 環境変数の手順を README に記載

---

## 5. MVPとして不要なもの（実装しない）

- **LangGraph.js**（_thoughts.md にあるが）— 5ラウンドは単純な逐次/並列ループで十分。状態グラフは過剰。
- ストリーミング、認証、DB、履歴保存、課金、MCP（SPEC §3で明示的に対象外）
- リアルタイム途中経過表示（結果一括表示で可）
- 状態管理ライブラリ（React の useState で足りる）
- ラウンド数の可変設定（5固定）
- 過剰なコンポーネント分割・抽象化・Interface（CLAUDE.md禁止事項）

---

## 6. リスク

1. **Vercel 関数タイムアウト**（最重要・本番デプロイ重視のため設計で吸収）—
   16回の呼び出しは逐次だと数分かかる。フローは「5ラウンド+整理＝6ステップ逐次」で、
   各ステップ内の最大3呼び出しは並列化できる。対策：
   - **ラウンド内3呼び出しを並列化**（6ステップの逐次レイテンシまで短縮）
   - 各社**最安モデル** + `maxTokens` を小さく設定しステップあたりの生成時間を圧縮
   - `route.ts` に `export const maxDuration` を設定。**Hobby枠は最大60s**のため、
     6ステップが60s内に収まるようモデル/トークンを調整。余裕を持たせるなら **Pro枠(最大300s)**
     または Fluid Compute を推奨（READMEに明記）。
   - 将来の保険として、進捗を返すストリーミング化の余地はあるが MVP では非対象。
2. **APIコスト** — 16回×3プロバイダ。各社最安モデル + `maxTokens` 制限で抑制（CLAUDE.md準拠）。
3. **JSONパース失敗** — プロバイダ差で崩れる可能性 → Zod検証 + リトライ1回 + ユーザー向けエラー表示。
4. **文字数制約はソフト** — LLMは超過し得る。プロンプト指示 + 表示側で許容（ハード切詰めはしない）。
5. **レイテンシのUX** — 完了まで無反応に見える → 明確なローディング表示。
6. **APIキー漏洩** — サーバ側限定で担保。`NEXT_PUBLIC_` 厳禁、`.env.local` を gitignore。

---

## 7. 不足している仕様（実装前に確定が必要 / 決定事項で吸収）

1. Round2/4 の Comment：1人が2人にコメントする構造 → **`comments: Comment[]` で返す**（採用）。
2. Traits の A/B/C デフォルト値 → **A=Critical, B=Realistic, C=Creative**（確定）。
3. 文字数「全体約2,000字」の適用範囲 → **1エージェントの1応答あたりの目安**として
   プロンプトに記載（採用）。
4. 各社「最安モデル」の具体ID → 設定で管理。Anthropic は `claude-haiku-4-5`。
   OpenAI/Gemini の最安IDは実装時に設定ファイルで確定（UIから変更可）。
5. 出力言語 → 日本語（仕様の例が日本語のため。採用）。

---

## 決定事項（レビュー & 確認に基づく既定方針）

- **データモデルは階層型**：LLM返却は SPEC.md 準拠の最小形（Comment のみ配列化）。
  id/agentId/authorId/round/targetClaimId/claimId はコードが付与。主張IDは `A-r1` 形式で安定化。
  `target`（対象エージェント）のみLLM返却に含める。
- **実行環境は Vercel 本番デプロイ重視**：ラウンド内並列化 + 最安モデル + maxTokens 圧縮で
  6ステップを短縮し、`maxDuration` 内に収める。Hobby(60s)で厳しければ Pro(300s) を推奨しREADME明記。
- **Traits 既定**：A=Critical, B=Realistic, C=Creative。
- LLMは LangChain.js で統一、各社最安モデルをデフォルト、UIで変更可。
- ラウンド内3呼び出しは並列、ラウンド間は逐次。

---

## 検証方法（実装後）

1. `npm run build` が成功し TypeScript エラー 0。
2. `npm run dev` で起動し、テーマ入力 → 議論実行 → 4区分の結果表示まで通る。
3. 1プロバイダのAPIキーのみでも動作（他社未設定時のエラーが分かる形で出る）こと、
   不正JSON時にクラッシュせずエラー表示されることを確認。
4. README の手順どおり Vercel 環境変数を設定すればデプロイ可能であること。
