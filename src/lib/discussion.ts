// 5ラウンドの議論フローを制御する。
// ラウンド内の3呼び出しは並列、ラウンド間は逐次。
// LLM返却(最小JSON)にコード側でID/発話者/対象を付与し、内部モデルを組み立てる。

import { LLM_PARAMS, type AgentId } from "@/lib/config";
import { invokeJson } from "@/lib/llm";
import {
  buildClaimPrompt,
  buildCommentPrompt,
  buildRevisionPrompt,
  buildFacilitatorPrompt,
  type ReceivedComment,
} from "@/lib/prompts";
import {
  ClaimSchema,
  CommentBatchSchema,
  RevisionSchema,
  FacilitatorSchema,
  claimId,
  type AgentConfig,
  type DiscussRequest,
  type DiscussResult,
  type StoredClaim,
  type StoredComment,
  type StoredRevision,
} from "@/lib/schema";

export async function runDiscussion(req: DiscussRequest): Promise<DiscussResult> {
  const agents = req.agents;
  const order: AgentId[] = agents.map((a) => a.id);
  /** 各エージェントの「現在の主張」。改訂のたびに更新される。 */
  const current: Record<string, StoredClaim> = {};

  const agentTokens = LLM_PARAMS.agentMaxTokens;

  // ---- Round1: 各自が独立して主張 ----
  const claimsR1 = await Promise.all(
    agents.map(async (a) => {
      const { system, user } = buildClaimPrompt(req.theme, a.id, a.traits);
      const claim = await invokeJson({
        modelId: a.model,
        maxTokens: agentTokens,
        system,
        user,
        schema: ClaimSchema,
      });
      const stored: StoredClaim = { id: claimId(a.id, 1), agentId: a.id, round: 1, ...claim };
      return stored;
    }),
  );
  for (const c of claimsR1) current[c.agentId] = c;

  // ---- コメントラウンド（Round2 / Round4） ----
  async function commentRound(round: number): Promise<StoredComment[]> {
    const perAgent = await Promise.all(
      agents.map(async (a) => {
        const others = order.filter((id) => id !== a.id).map((id) => current[id]);
        const allowed = new Set(others.map((o) => o.agentId));
        const { system, user } = buildCommentPrompt(req.theme, a.id, a.traits, others);
        const batch = await invokeJson({
          modelId: a.model,
          maxTokens: agentTokens,
          system,
          user,
          schema: CommentBatchSchema,
        });
        const stored: StoredComment[] = [];
        for (const c of batch.comments) {
          // 自分宛て・対象外のエージェントは捨てる（LLMの取り違え対策）。
          if (c.target === a.id || !allowed.has(c.target)) continue;
          stored.push({
            ...c,
            id: `${a.id}-r${round}->${c.target}`,
            round,
            authorId: a.id,
            targetClaimId: current[c.target].id,
          });
        }
        return stored;
      }),
    );
    return perAgent.flat();
  }

  // ---- 改訂ラウンド（Round3 / Round5） ----
  async function revisionRound(round: number, comments: StoredComment[]): Promise<StoredRevision[]> {
    return Promise.all(
      agents.map(async (a) => {
        const received: ReceivedComment[] = comments
          .filter((c) => c.target === a.id)
          .map((c) => ({
            fromAgentId: c.authorId,
            agree: c.agree,
            disagree: c.disagree,
            comment: c.comment,
          }));
        const own = current[a.id];
        const { system, user } = buildRevisionPrompt(req.theme, a.id, a.traits, own, received);
        const rev = await invokeJson({
          modelId: a.model,
          maxTokens: agentTokens,
          system,
          user,
          schema: RevisionSchema,
        });
        const newId = claimId(a.id, round);
        if (rev.status === "revised") {
          // タイトルはRevisionに含まれないため直前の主張のものを引き継ぐ。
          current[a.id] = {
            id: newId,
            agentId: a.id,
            round,
            title: own.title,
            claim: rev.claim,
            reason: rev.reason,
          };
        }
        const stored: StoredRevision = { ...rev, agentId: a.id, round, claimId: newId };
        return stored;
      }),
    );
  }

  const commentsR2 = await commentRound(2);
  const revisionsR3 = await revisionRound(3, commentsR2);
  const commentsR4 = await commentRound(4);
  const revisionsR5 = await revisionRound(5, commentsR4);

  // ---- ファシリテーターによる整理 ----
  const transcript = buildTranscript({
    order,
    claimsR1,
    commentsR2,
    revisionsR3,
    commentsR4,
    revisionsR5,
  });
  const { system, user } = buildFacilitatorPrompt(req.theme, transcript);
  const facilitator = await invokeJson({
    modelId: req.facilitatorModel,
    maxTokens: LLM_PARAMS.facilitatorMaxTokens,
    system,
    user,
    schema: FacilitatorSchema,
  });

  const finalClaims = order.map((id) => current[id]);

  return { theme: req.theme, finalClaims, facilitator };
}

// ファシリテーター入力用に、内部モデルから読みやすい議論記録を組み立てる。
function buildTranscript(data: {
  order: AgentId[];
  claimsR1: StoredClaim[];
  commentsR2: StoredComment[];
  revisionsR3: StoredRevision[];
  commentsR4: StoredComment[];
  revisionsR5: StoredRevision[];
}): string {
  const lines: string[] = [];

  lines.push("【Round1: 各自の主張】");
  for (const c of data.claimsR1) {
    lines.push(`- エージェント${c.agentId}「${c.title}」: ${c.claim}（理由: ${c.reason}）`);
  }

  const renderComments = (label: string, comments: StoredComment[]) => {
    lines.push("", `【${label}】`);
    if (comments.length === 0) {
      lines.push("- （コメントなし）");
      return;
    }
    for (const c of comments) {
      lines.push(
        `- ${c.authorId}→${c.target}: 同意[${c.agree.join(" / ") || "なし"}] / 反対[${c.disagree.join(" / ") || "なし"}] / ${c.comment}`,
      );
    }
  };

  const renderRevisions = (label: string, revisions: StoredRevision[]) => {
    lines.push("", `【${label}】`);
    for (const r of revisions) {
      if (r.status === "revised") {
        lines.push(`- エージェント${r.agentId}: 修正 → ${r.claim}（理由: ${r.reason}）`);
      } else {
        lines.push(`- エージェント${r.agentId}: 修正なし（理由: ${r.reason}）`);
      }
    }
  };

  renderComments("Round2: コメント", data.commentsR2);
  renderRevisions("Round3: 修正/非修正", data.revisionsR3);
  renderComments("Round4: コメント", data.commentsR4);
  renderRevisions("Round5: 修正/非修正", data.revisionsR5);

  return lines.join("\n");
}

/** APIリクエストの最低限の検証。エラーは文字列で返す（nullなら正常）。 */
export function validateRequest(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return "リクエストが不正です。";
  const b = body as Partial<DiscussRequest>;
  if (!b.theme || typeof b.theme !== "string" || !b.theme.trim()) {
    return "テーマを入力してください。";
  }
  if (!Array.isArray(b.agents) || b.agents.length !== 3) {
    return "エージェントは3人で指定してください。";
  }
  for (const a of b.agents as AgentConfig[]) {
    if (!a || !a.id || !a.model) return "エージェント設定が不正です。";
  }
  if (!b.facilitatorModel || typeof b.facilitatorModel !== "string") {
    return "ファシリテーターのモデルを指定してください。";
  }
  return null;
}
