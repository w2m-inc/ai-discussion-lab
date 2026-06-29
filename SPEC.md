# AI Discussion Lab - SPEC

## 1. Overview

AI Discussion Lab は、複数のLLMが同じテーマについて議論し、その議論を構造化・可視化するWebサービスである。

目的はAIに最終回答を作らせることではなく、人間の意思決定を支援するために議論を整理することである。

---

# 2. Concept

複数人で議論すると、

- 新しい視点が得られる
- 問題点が見つかる
- 思考が深まる

本サービスでは、この議論を複数のLLMで再現する。

ユーザーは最終回答ではなく、

- 合意したこと
- 議論になったこと
- 未解決のこと

を確認し、自ら意思決定を行う。

---

# 3. MVP Scope

## 実装するもの

- テーマ入力
- エージェント設定
- AIによる議論
- ファシリテーターによる整理
- 結果表示

## 実装しないもの

- 認証
- DB
- 履歴保存
- ストリーミング
- 課金
- ログイン
- MCP

---

# 4. Technology

- Next.js
- TypeScript
- LangChain.js
- Vercel

---

# 5. UI

## Theme

ユーザーが自由にテーマを入力する。

例

- 夏に最高のレシピは？
- aivoはサブスクにすべき？
- この設計をレビューしてください。

---

## Agents

3人のエージェントを設定する。

- A
- B
- C

---

### Model

各エージェントごとにモデルを選択する。

デフォルトは各社の最安モデル。

選択肢

- OpenAI
- Anthropic
- Gemini

---

### Traits

複数選択可能。

- Critical
- Realistic
- Cost Conscious
- User Centric
- Creative
- Balanced

デフォルト値を持つ。

---

## Facilitator

議論を整理する専用エージェント。

### Model

デフォルトは最安モデル。

選択可能。

- OpenAI
- Anthropic
- Gemini

---

# 6. Discussion Flow

## Round1

各エージェントが独立して主張を作成する。

他エージェントの回答は参照しない。

---

## Round2

各エージェントは、

残り2人の主張にコメントする。

コメントでは

- Agree
- Disagree

を明示する。

---

## Round3

コメントを受け、

各エージェントは

- 修正する
- 修正しない

を選択する。

修正しない場合は理由を説明する。

---

## Round4

Round2と同様にコメントする。

---

## Round5

Round3と同様に

- 修正する
- 修正しない

を行う。

終了。

---

## Facilitator

ファシリテーターは議論のみ整理する。

行うこと

- 合意した論点を整理
- 途中で反対があった論点を整理
- 未解決論点を整理
- 次回議論すると良い論点を整理

禁止事項

- 新しい意見を追加しない
- 正解を決めない
- 優劣を判断しない

---

# 7. Output

表示内容

## 合意済み論点

最終的に全員が合意した内容。

---

## 途中で反対があったが合意した論点

議論によって収束した内容。

---

## 最終的に合意しなかった論点

論点ごとに

- 元の主張
- 批判内容

を表示する。

---

## 次回議論すると良い論点

ファシリテーターが整理する。

---

# 8. LLM Response Format

すべてJSONで返却する。

## Claim

```json
{
  "title": "",
  "claim": "",
  "reason": ""
}
```

---

## Comment

```json
{
  "target": "",
  "agree": [],
  "disagree": [],
  "comment": ""
}
```

---

## Revision

```json
{
  "status": "revised",
  "claim": "",
  "reason": ""
}
```

status

- revised
- unchanged

---

## Facilitator

```json
{
  "agreed": [],
  "resolved": [],
  "unresolved": [
    {
      "title": "",
      "original": [],
      "criticisms": []
    }
  ],
  "nextTopics": []
}
```

---

# 9. Response Constraints

## Claim

- title：30文字以内
- claim：200文字以内
- reason：200文字以内

---

## Comment

- comment：200文字以内

---

## Revision

- claim：200文字以内
- reason：200文字以内

---

## 全体

- 約2,000文字以内

---

# 10. Success Criteria

以下を満たせばMVP完成。

- テーマを入力できる
- エージェントごとにモデルを変更できる
- エージェントごとにTraitsを変更できる
- ファシリテーターのモデルを変更できる
- 3人で議論できる
- ファシリテーターが議論を整理できる
- JSON形式で各LLMと通信する
- ローカルで動作する
- Vercelへデプロイできる
- GitHub Public Repositoryとして公開できる
- READMEが整備されている