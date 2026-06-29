# CLAUDE.md

# AI Discussion Lab

このドキュメントはClaude Code向けの開発ルールである。

プロダクト仕様は `SPEC.md` を参照すること。

---

# Goal

目的は仕様どおりのWebアプリを実装すること。

以下を重視する。

- シンプル
- 読みやすい
- 保守しやすい
- MVP優先

過剰設計は行わない。

---

# Workflow

必ず以下の順番で作業すること。

## 1. Plan

実装前に

- SPEC.md
- CLAUDE.md

を読み、

以下をレビューする。

- 要件
- 実装方針
- ファイル構成
- JSON Schema
- リスク
- 不足仕様

レビューが終わるまで実装しないこと。

---

## 2. Implementation

レビュー後に実装する。

小さな単位で進める。

一度に大量のコードを生成しない。

---

## 3. Verification

実装後は必ず

```bash
npm run build
```

が成功すること。

TypeScriptエラーを残さない。

---

## 4. Documentation

実装後は

- BUILD_LOG.md
- README.md

を更新する。

---

# Development Principles

優先順位

1. 動作する
2. シンプル
3. 可読性
4. 拡張性

過剰な抽象化は禁止。

---

# Technical Stack

必ず以下を使用する。

- Next.js
- TypeScript
- LangChain.js

---

# Architecture

シンプルな構成を採用する。

不要なレイヤーは作らない。

禁止事項

- Clean Architecture
- Repository Pattern
- Service Locator
- 過剰なDI
- 不要なInterface

---

# LLM

LLM呼び出しはLangChain.jsで統一する。

OpenAI・Anthropic・Geminiを共通インターフェースで扱う。

---

# JSON

LLMには必ずJSONで返却させる。

JSON SchemaはSPEC.mdに従う。

パースエラーを考慮すること。

必要に応じてバリデーションを行うこと。

---

# Models

デフォルトは各社の最安モデルを使用する。

モデル一覧は設定として管理する。

UIから変更できるようにする。

---

# Security

APIキーは

- .env.local
- Vercel Environment Variables

のみ利用する。

禁止事項

- APIキー直書き
- NEXT_PUBLIC_へのAPIキー保存

---

# Environment

以下を用意する。

```text
OPENAI_API_KEY
ANTHROPIC_API_KEY
GOOGLE_API_KEY
```

`.env.example` を作成すること。

`.env.local` は `.gitignore` に追加すること。

---

# LLM Parameters

すべてのLLM呼び出しで

- timeout
- maxTokens

を必ず設定すること。

ハードコーディングせず、

設定としてまとめること。

---

# Error Handling

以下を考慮する。

- JSON Parse Error
- Timeout
- API Error
- Empty Response

エラーはユーザーに分かる形で表示する。

クラッシュしてはいけない。

---

# UI

MVPとして十分なシンプルさを保つ。

デザインより分かりやすさを優先する。

---

# Components

コンポーネントは小さく分割する。

ただし過剰分割は禁止。

---

# Naming

分かりやすい命名を行う。

略語は極力使用しない。

---

# Documentation

READMEには最低限以下を書くこと。

- プロジェクト概要
- セットアップ
- 必要なAPIキー
- 起動方法
- デプロイ方法

---

# Build Log

作業の節目で

`BUILD_LOG.md`

を更新する。

記録内容

- 作業内容
- 問題
- 解決方法
- 気付き

---

# Git

意味のある単位でコミットできる構成を意識する。

---

# When Unsure

仕様が曖昧な場合は実装を進めず質問すること。

推測で仕様を決めないこと。

---

# Success Criteria

以下を満たしたら実装完了。

- npm run build が成功する
- ローカルで動作する
- READMEが更新されている
- BUILD_LOG.mdが更新されている
- JSON Schemaに従って通信している
- APIキーが安全に管理されている
- Vercelへデプロイ可能である