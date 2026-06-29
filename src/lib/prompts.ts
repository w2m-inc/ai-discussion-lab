// 各ラウンド・ファシリテーターのプロンプトを組み立てる。
// すべて日本語・JSONのみ・文字数制約を明示する。

import { LIMITS, TRAITS, type AgentId, type TraitId } from "@/lib/config";
import type { StoredClaim } from "@/lib/schema";

/** すべてのエージェント応答に共通のシステム指示。 */
const AGENT_SYSTEM_BASE = [
  "あなたは複数AIによる議論に参加するエージェントです。",
  "目的は1つの結論を出すことではなく、論点を明確にすることです。",
  "出力は必ず日本語の有効なJSONのみとし、コードフェンスや説明文を含めないでください。",
  "指定された文字数制約を守ってください。",
].join("\n");

/** ファシリテーター用のシステム指示。 */
const FACILITATOR_SYSTEM = [
  "あなたは議論を整理する中立のファシリテーターです。",
  "行うこと: 合意した論点 / 途中で反対があったが合意した論点 / 最終的に合意しなかった論点 / 次回議論すると良い論点 の整理。",
  "禁止事項: 新しい意見を追加しない、正解を決めない、優劣を判断しない。",
  "出力は必ず日本語の有効なJSONのみとし、コードフェンスや説明文を含めないでください。",
].join("\n");

function traitsLine(traits: TraitId[]): string {
  if (traits.length === 0) {
    return "特定の傾向は指定されていません。多面的にバランス良く検討してください。";
  }
  const descriptions = traits
    .map((id) => TRAITS.find((t) => t.id === id)?.description)
    .filter(Boolean);
  return `あなたの思考の傾向: ${descriptions.join(" ")}`;
}

function renderClaim(claim: StoredClaim): string {
  return [
    `エージェント${claim.agentId}の主張:`,
    `  タイトル: ${claim.title}`,
    `  主張: ${claim.claim}`,
    `  理由: ${claim.reason}`,
  ].join("\n");
}

export interface PromptPair {
  system: string;
  user: string;
}

// ===== Round1: 独立して主張を作成 =====

export function buildClaimPrompt(theme: string, agentId: AgentId, traits: TraitId[]): PromptPair {
  const user = [
    `テーマ: ${theme}`,
    "",
    `あなたはエージェント${agentId}です。${traitsLine(traits)}`,
    "他エージェントの回答は参照せず、このテーマについてあなたの主張を1つ作成してください。",
    "",
    "次のスキーマのJSONで返してください:",
    `{"title": "論点のタイトル(${LIMITS.title}字以内)", "claim": "主張(${LIMITS.claim}字以内)", "reason": "理由(${LIMITS.reason}字以内)"}`,
  ].join("\n");
  return { system: AGENT_SYSTEM_BASE, user };
}

// ===== Round2 / Round4: 残り2人にコメント =====

export function buildCommentPrompt(
  theme: string,
  agentId: AgentId,
  traits: TraitId[],
  others: StoredClaim[],
): PromptPair {
  const user = [
    `テーマ: ${theme}`,
    "",
    `あなたはエージェント${agentId}です。${traitsLine(traits)}`,
    "以下の、あなた以外のエージェントの現在の主張それぞれにコメントしてください。",
    "各コメントでは同意点(agree)と反対点(disagree)を明示し、targetにはコメント対象のエージェント(A/B/C)を指定してください。",
    "",
    ...others.map(renderClaim),
    "",
    `各コメント(comment)は${LIMITS.comment}字以内。次のスキーマのJSONで返してください:`,
    `{"comments": [{"target": "対象エージェント", "agree": ["同意する論点", ...], "disagree": ["反対する論点", ...], "comment": "コメント本文(${LIMITS.comment}字以内)"}]}`,
    `commentsには上記${others.length}人ぶんのコメントを含めてください。`,
  ].join("\n");
  return { system: AGENT_SYSTEM_BASE, user };
}

// ===== Round3 / Round5: 修正する / しない =====

export interface ReceivedComment {
  fromAgentId: AgentId;
  agree: string[];
  disagree: string[];
  comment: string;
}

export function buildRevisionPrompt(
  theme: string,
  agentId: AgentId,
  traits: TraitId[],
  ownClaim: StoredClaim,
  received: ReceivedComment[],
): PromptPair {
  const commentsText = received.length
    ? received
        .map((c) =>
          [
            `エージェント${c.fromAgentId}からのコメント:`,
            `  同意点: ${c.agree.join(" / ") || "なし"}`,
            `  反対点: ${c.disagree.join(" / ") || "なし"}`,
            `  コメント: ${c.comment}`,
          ].join("\n"),
        )
        .join("\n")
    : "（あなたへのコメントはありませんでした）";

  const user = [
    `テーマ: ${theme}`,
    "",
    `あなたはエージェント${agentId}です。${traitsLine(traits)}`,
    "あなたの現在の主張:",
    `  タイトル: ${ownClaim.title}`,
    `  主張: ${ownClaim.claim}`,
    `  理由: ${ownClaim.reason}`,
    "",
    "受け取ったコメント:",
    commentsText,
    "",
    "これらのコメントを踏まえ、主張を修正するか判断してください。",
    `修正する場合: status="revised"、新しいclaim(${LIMITS.claim}字以内)とreason(${LIMITS.reason}字以内)。`,
    `修正しない場合: status="unchanged"、claimは現在の主張のまま、reasonに修正しない理由(${LIMITS.reason}字以内)。`,
    "",
    "次のスキーマのJSONで返してください:",
    `{"status": "revised" または "unchanged", "claim": "主張(${LIMITS.claim}字以内)", "reason": "理由(${LIMITS.reason}字以内)"}`,
  ].join("\n");
  return { system: AGENT_SYSTEM_BASE, user };
}

// ===== ファシリテーター =====

export function buildFacilitatorPrompt(theme: string, transcript: string): PromptPair {
  const user = [
    `テーマ: ${theme}`,
    "",
    "以下は3人のエージェント(A/B/C)による5ラウンドの議論記録です。",
    "",
    transcript,
    "",
    "この議論を整理し、次のスキーマのJSONで返してください:",
    '{"agreed": ["全員が最終的に合意した論点", ...], "resolved": ["途中で反対があったが議論で収束した論点", ...], "unresolved": [{"title": "未解決の論点", "original": ["元の主張", ...], "criticisms": ["批判内容", ...]}], "nextTopics": ["次回議論すると良い論点", ...]}',
    "新しい意見の追加・正解の決定・優劣の判断はしないでください。",
  ].join("\n");
  return { system: FACILITATOR_SYSTEM, user };
}
