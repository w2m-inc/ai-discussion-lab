# AI Discussion Lab 🧪

複数のLLM（AI）が同じテーマについて議論し、その過程をファシリテーターAIが
整理・可視化するWebアプリです。目的は1つの結論を出すことではなく、
**合意した論点・議論になった論点・未解決の論点**を整理して人間の意思決定を支援することです。

🌐 **公開URL**: https://ai-discussion-lab.vercel.app/

## スクリーンショット

![メイン画面](images/screenImage_1.png)
![結果画面](images/screenImage_2.png)

## 特徴

- 3つのエージェント（A/B/C）が独立して主張 → コメント → 修正を5ラウンド繰り返す
- 各エージェントごとに **モデル**（OpenAI / Anthropic / Gemini）と **Traits**（思考の傾向）を選択可能
- ファシリテーターAIが「合意済み / 途中で反対があったが合意 / 未解決 / 次回論点」を整理
- すべてのLLM通信はJSONで行い、サーバ側でバリデーション

## 技術スタック

Next.js (App Router) / TypeScript / LangChain.js / Vercel

---

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 必要なAPIキー

利用したいプロバイダのキーを取得します（使うものだけでOK）。

| 環境変数 | 取得先 |
|---|---|
| `OPENAI_API_KEY` | https://platform.openai.com/api-keys |
| `ANTHROPIC_API_KEY` | https://console.anthropic.com/settings/keys |
| `GOOGLE_API_KEY` | https://aistudio.google.com/app/apikey |

### 3. 環境変数の設定

```bash
cp .env.example .env.local
```

`.env.local` に取得したキーを記入します。`.env.local` は `.gitignore` 済みで
コミットされません。APIキーは必ずサーバ側でのみ利用され、`NEXT_PUBLIC_` には保存しません。

> デフォルトでは A=OpenAI / B=Anthropic / C=Google の各最安モデルが割り当てられています。
> 設定したキーに合わせて、画面上で各エージェントのモデルを変更してください。

---

## 起動方法（ローカル）

```bash
npm run dev
```

ブラウザで http://localhost:3000 を開き、テーマを入力して「議論を開始」を押します。
5ラウンドの議論を実行するため、完了まで数十秒かかることがあります。

ビルド確認:

```bash
npm run build
```

---

## デプロイ方法（Vercel）

1. GitHubリポジトリを作成し、本プロジェクトを push します。
2. [Vercel](https://vercel.com) で当該リポジトリをインポートします。
3. **Project Settings → Environment Variables** に、利用する以下のキーを登録します。
   - `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GOOGLE_API_KEY`
4. デプロイを実行します。

### Google Gemini モデルについて

現在 Google は `gemini-2.5-flash` のみ選択可能です。`gemini-2.5-pro` は thinking（推論）モードが必須ですが、LangChain.js 経由で呼び出すと thinking トークンがフィルターされてレスポンスが空になる問題があるため、現時点では対応していません。

### タイムアウトに関する注意

5ラウンド＋整理で最大16回のLLM呼び出しを行います（ラウンド内は並列実行）。
API関数のタイムアウトは `src/app/api/discuss/route.ts` の `maxDuration` で設定しています。

- **Hobby（無料）枠**: 関数上限は60秒。最安モデルなら概ね収まりますが、
  時間切れになる場合はモデルを軽いものに、またはトークン上限を下げてください。
- **Pro 枠**: 上限を最大300秒まで引き上げられ、余裕を持って実行できます。
  `maxDuration` を `300` に変更してください。

---

## モデル・パラメータの設定

`src/lib/config.ts` で以下を一元管理しています。

- 選択可能なモデル一覧と各社デフォルト（最安）
- Traits 一覧と A/B/C のデフォルト（A=Critical, B=Realistic, C=Creative）
- LLMの `timeout` / `maxTokens`、JSONパース失敗時のリトライ回数
- 文字数制約

モデルIDを変更したい場合や利用モデルを増やしたい場合は、このファイルを編集してください。

---

## 免責事項

本アプリはClaude Codeの学習目的で作成した個人プロジェクトです。予告なく機能変更・公開停止・削除を行う場合があります。LLM APIの課金切れ等により、予告なく利用できなくなる場合があります。バグや誤動作が含まれる可能性があります。本アプリの利用により生じた損害について、開発者は一切の責任を負いません。
