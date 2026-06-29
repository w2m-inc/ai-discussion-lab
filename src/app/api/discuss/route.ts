// 議論オーケストレーションのAPIエンドポイント。
// APIキーはこのサーバ側でのみ使用する（NEXT_PUBLIC_ には置かない）。

import { NextResponse } from "next/server";
import { runDiscussion, validateRequest } from "@/lib/discussion";
import { LlmError } from "@/lib/llm";
import type { DiscussRequest } from "@/lib/schema";

// LangChainのSDKはNode実行が必要。
export const runtime = "nodejs";
// Vercel Hobby枠の関数上限は60秒。余裕が必要ならProで300に上げる。
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストJSONの解析に失敗しました。" }, { status: 400 });
  }

  const validationError = validateRequest(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    const result = await runDiscussion(body as DiscussRequest);
    return NextResponse.json(result);
  } catch (e) {
    const message =
      e instanceof LlmError
        ? e.message
        : e instanceof Error
          ? e.message
          : "不明なエラーが発生しました。";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
