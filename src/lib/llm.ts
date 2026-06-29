// LangChain.js を使い、OpenAI / Anthropic / Gemini を共通インターフェースで扱う。
// すべてのLLM呼び出しに timeout / maxTokens を適用し、
// JSON強制 → 抽出 → Zod検証 → リトライ までを担う。

import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { MessageContent } from "@langchain/core/messages";
import { z } from "zod";
import { LLM_PARAMS, providerOf, type Provider } from "@/lib/config";

/** LLM関連のエラー。route側でユーザー向けに表示する。 */
export class LlmError extends Error {}

const ENV_BY_PROVIDER: Record<Provider, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  google: "GOOGLE_API_KEY",
};

function requireApiKey(provider: Provider): string {
  const envName = ENV_BY_PROVIDER[provider];
  const key = process.env[envName];
  if (!key) {
    throw new LlmError(
      `${envName} が設定されていません。.env.local に追加するか、UIで別プロバイダのモデルを選択してください。`,
    );
  }
  return key;
}

/** モデルIDからLangChainのChatモデルを生成する。 */
function createChat(modelId: string, maxTokens: number): BaseChatModel {
  const provider = providerOf(modelId);
  const apiKey = requireApiKey(provider);

  switch (provider) {
    case "openai":
      return new ChatOpenAI({ model: modelId, apiKey, maxTokens });
    case "anthropic":
      return new ChatAnthropic({ model: modelId, apiKey, maxTokens });
    case "google": {
      // pro は thinking 必須かつ responseMimeType との併用で空レスポンスになるため
      // json モードを外しプロンプトベースの JSON 抽出に任せる。
      // flash は thinking を無効化して json モードで確実に JSON を返させる。
      const isPro = modelId.includes("pro");
      return new ChatGoogleGenerativeAI({
        model: modelId,
        apiKey,
        maxOutputTokens: maxTokens,
        ...(isPro
          ? {}
          : { json: true, thinkingConfig: { thinkingBudget: 0 } }),
      });
    }
  }
}

/** LangChainのcontent（string | パーツ配列）からテキストを取り出す。
 *  Gemini 2.5 Pro のように思考(thought)パーツが混在する場合は除外する。 */
function contentToText(content: MessageContent): string {
  if (typeof content === "string") return content;
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if ("thought" in part && part.thought) return "";
      return "text" in part ? (part.text as string) : "";
    })
    .join("");
}

/** コードフェンスや前後の文章を取り除き、最初の { 〜 最後の } を抜き出す。 */
function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("応答からJSONを抽出できませんでした");
  }
  return body.slice(start, end + 1);
}

function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * LLMにJSONを返させ、Zodで検証して返す。
 * パース/検証に失敗した場合は LLM_PARAMS.parseRetries 回まで再試行する。
 */
export async function invokeJson<T>(opts: {
  modelId: string;
  maxTokens: number;
  system: string;
  user: string;
  schema: z.ZodType<T>;
}): Promise<T> {
  const model = createChat(opts.modelId, opts.maxTokens);
  let lastError: unknown;

  for (let attempt = 0; attempt <= LLM_PARAMS.parseRetries; attempt++) {
    const user =
      attempt === 0
        ? opts.user
        : `${opts.user}\n\n注意: 前回の応答はJSONとして解析できませんでした。説明文やコードフェンスを付けず、指定スキーマに従う有効なJSONのみを返してください。`;

    let text: string;
    try {
      const res = await model.invoke(
        [new SystemMessage(opts.system), new HumanMessage(user)],
        { timeout: LLM_PARAMS.timeoutMs },
      );
      text = contentToText(res.content);
    } catch (e) {
      // タイムアウト・認証・APIエラーは再試行せず即時に失敗させる。
      throw new LlmError(`LLM呼び出しに失敗しました (${opts.modelId}): ${errMessage(e)}`);
    }

    if (!text.trim()) {
      lastError = new Error("空の応答が返されました");
      continue;
    }

    try {
      const parsed = JSON.parse(extractJson(text));
      return opts.schema.parse(parsed);
    } catch (e) {
      lastError = e;
    }
  }

  throw new LlmError(
    `応答のJSON解析・検証に失敗しました (${opts.modelId}): ${errMessage(lastError)}`,
  );
}
