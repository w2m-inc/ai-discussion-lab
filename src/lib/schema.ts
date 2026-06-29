// LLM返却JSONのZodスキーマ（SPEC.md §8 準拠の最小形）と、
// コード側が組み立てる内部モデル型・APIの入出力型をまとめる。

import { z } from "zod";
import type { AgentId, TraitId } from "@/lib/config";

// ===== LLMが返すJSON（最小・SPEC.md準拠） =====

export const ClaimSchema = z.object({
  title: z.string(),
  claim: z.string(),
  reason: z.string(),
});
export type Claim = z.infer<typeof ClaimSchema>;

const AgentIdSchema = z.enum(["A", "B", "C"]);

export const CommentSchema = z.object({
  /** コメント対象のエージェント（A/B/C）。どの主張宛てかはLLMが指定する。 */
  target: AgentIdSchema,
  /** 同意する論点（文字列の配列）。 */
  agree: z.array(z.string()),
  /** 反対する論点（文字列の配列）。 */
  disagree: z.array(z.string()),
  comment: z.string(),
});
export type Comment = z.infer<typeof CommentSchema>;

/** Round2/4: 1回の呼び出しで残り2人へのコメントをまとめて返す。 */
export const CommentBatchSchema = z.object({
  comments: z.array(CommentSchema),
});
export type CommentBatch = z.infer<typeof CommentBatchSchema>;

export const RevisionSchema = z.object({
  status: z.enum(["revised", "unchanged"]),
  claim: z.string(),
  reason: z.string(),
});
export type Revision = z.infer<typeof RevisionSchema>;

export const FacilitatorSchema = z.object({
  agreed: z.array(z.string()),
  resolved: z.array(z.string()),
  unresolved: z.array(
    z.object({
      title: z.string(),
      original: z.array(z.string()),
      criticisms: z.array(z.string()),
    }),
  ),
  nextTopics: z.array(z.string()),
});
export type FacilitatorOutput = z.infer<typeof FacilitatorSchema>;

// ===== コードが付与する内部モデル =====

/** 主張IDは「エージェント×ラウンド」で安定させる（例: A-r1, A-r3）。 */
export function claimId(agentId: AgentId, round: number): string {
  return `${agentId}-r${round}`;
}

export interface StoredClaim extends Claim {
  id: string; // 例: "A-r1"
  agentId: AgentId;
  round: number;
}

export interface StoredComment extends Comment {
  id: string; // 例: "B-r2->A"
  round: number;
  authorId: AgentId; // 発話者（呼び出し中のエージェント）
  targetClaimId: string; // 対象エージェントのそのラウンド時点の現行主張ID
}

export interface StoredRevision extends Revision {
  agentId: AgentId;
  round: number;
  claimId: string; // この改訂で生まれる新しい主張ID（例: A-r3）
}

// ===== APIの入出力型 =====

export interface AgentConfig {
  id: AgentId;
  model: string;
  traits: TraitId[];
}

export interface DiscussRequest {
  theme: string;
  agents: AgentConfig[];
  facilitatorModel: string;
}

export interface DiscussResult {
  theme: string;
  /** 各エージェントの最終主張（Round5後の現行主張）。 */
  finalClaims: StoredClaim[];
  facilitator: FacilitatorOutput;
}
