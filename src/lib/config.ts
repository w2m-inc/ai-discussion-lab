// アプリ全体の設定を一元管理する。
// モデル一覧・各社デフォルト・Traits・LLMパラメータ・文字数制約をここに集約する。

export type Provider = "openai" | "anthropic" | "google";

export interface ModelOption {
  provider: Provider;
  /** 各プロバイダSDKに渡すモデルID。ここを編集すれば利用モデルを変更できる。 */
  id: string;
  label: string;
}

/**
 * 選択可能なモデル一覧。
 * 各社の先頭が「最安モデル」で、デフォルト選択に使う。
 * モデルIDは将来変わり得るため、ここで差し替えられるようにしている。
 */
export const MODELS: ModelOption[] = [
  // OpenAI（先頭が最安）
  { provider: "openai", id: "gpt-4o-mini", label: "OpenAI / gpt-4o-mini（最安）" },
  { provider: "openai", id: "gpt-4o", label: "OpenAI / gpt-4o" },
  // Anthropic（先頭が最安）
  { provider: "anthropic", id: "claude-haiku-4-5", label: "Anthropic / Claude Haiku 4.5（最安）" },
  { provider: "anthropic", id: "claude-sonnet-4-6", label: "Anthropic / Claude Sonnet 4.6" },
  // Google Gemini（先頭が最安）
  { provider: "google", id: "gemini-2.5-flash", label: "Google / Gemini 2.5 Flash（最安）" },
  { provider: "google", id: "gemini-2.5-pro", label: "Google / Gemini 2.5 Pro" },
];

/** 各社の最安モデルID（一覧の各プロバイダ先頭）。 */
export const CHEAPEST_BY_PROVIDER: Record<Provider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku-4-5",
  google: "gemini-2.5-flash",
};

/** モデルIDからプロバイダを引く。 */
export function providerOf(modelId: string): Provider {
  const found = MODELS.find((m) => m.id === modelId);
  if (!found) {
    throw new Error(`未知のモデルIDです: ${modelId}`);
  }
  return found.provider;
}

// Traits（複数選択可）。説明文はプロンプトにそのまま使う。
export type TraitId =
  | "critical"
  | "realistic"
  | "cost_conscious"
  | "user_centric"
  | "creative"
  | "balanced";

export interface Trait {
  id: TraitId;
  label: string;
  /** プロンプトに埋め込む日本語の振る舞い指示。 */
  description: string;
}

export const TRAITS: Trait[] = [
  { id: "critical", label: "Critical", description: "批判的にリスクや弱点を厳しく指摘する。" },
  { id: "realistic", label: "Realistic", description: "実現可能性と現実的な制約を重視する。" },
  { id: "cost_conscious", label: "Cost Conscious", description: "コストと費用対効果を重視する。" },
  { id: "user_centric", label: "User Centric", description: "利用者の体験と価値を最優先に考える。" },
  { id: "creative", label: "Creative", description: "新しい発想や独創的な視点を提示する。" },
  { id: "balanced", label: "Balanced", description: "多面的にバランス良く検討する。" },
];

export type AgentId = "A" | "B" | "C";
export const AGENT_IDS: AgentId[] = ["A", "B", "C"];

/** エージェントごとのデフォルトTraits（A=Critical, B=Realistic, C=Creative）。 */
export const DEFAULT_TRAITS: Record<AgentId, TraitId[]> = {
  A: ["critical"],
  B: ["realistic"],
  C: ["creative"],
};

/**
 * エージェントごとのデフォルトモデル（各社最安を1つずつ割り当て、
 * 複数LLMでの議論を初期状態から体験できるようにする）。
 * 対応するAPIキーが無い場合はUIでモデルを変更すること。
 */
export const DEFAULT_AGENT_MODEL: Record<AgentId, string> = {
  A: CHEAPEST_BY_PROVIDER.openai,
  B: CHEAPEST_BY_PROVIDER.anthropic,
  C: CHEAPEST_BY_PROVIDER.google,
};

/** ファシリテーターのデフォルトモデル（最安）。 */
export const DEFAULT_FACILITATOR_MODEL = CHEAPEST_BY_PROVIDER.anthropic;

// LLM呼び出しパラメータ（ハードコーディングせずここで一元管理）。
export const LLM_PARAMS = {
  /** 1回の呼び出しのタイムアウト（ミリ秒）。Vercelの関数上限内に収める。 */
  timeoutMs: 45_000,
  /** エージェント応答（Claim/Comment/Revision）の最大トークン。 */
  agentMaxTokens: 1024,
  /** ファシリテーター応答は4区分ぶん長くなるため多めに確保。 */
  facilitatorMaxTokens: 2048,
  /** JSONパース失敗時のリトライ回数。 */
  parseRetries: 1,
} as const;

// 文字数制約（SPEC.md §9）。プロンプトに明記し、表示側はソフト制約として扱う。
export const LIMITS = {
  title: 30,
  claim: 200,
  reason: 200,
  comment: 200,
} as const;
