"use client";

import { useState } from "react";
import styles from "./page.module.css";
import { AgentSettings } from "@/components/AgentSettings";
import { FacilitatorSettings } from "@/components/FacilitatorSettings";
import { ResultView } from "@/components/ResultView";
import {
  AGENT_IDS,
  DEFAULT_AGENT_MODEL,
  DEFAULT_FACILITATOR_MODEL,
  DEFAULT_TRAITS,
} from "@/lib/config";
import type { AgentConfig, DiscussResult } from "@/lib/schema";

function initialAgents(): AgentConfig[] {
  return AGENT_IDS.map((id) => ({
    id,
    model: DEFAULT_AGENT_MODEL[id],
    traits: [...DEFAULT_TRAITS[id]],
  }));
}

export default function Home() {
  const [theme, setTheme] = useState("");
  const [agents, setAgents] = useState<AgentConfig[]>(initialAgents);
  const [facilitatorModel, setFacilitatorModel] = useState(DEFAULT_FACILITATOR_MODEL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscussResult | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const updateAgent = (next: AgentConfig) => {
    setAgents((prev) => prev.map((a) => (a.id === next.id ? next : a)));
  };

  const onSubmit = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/discuss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme, agents, facilitatorModel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "エラーが発生しました。");
        return;
      }
      setResult(data as DiscussResult);
    } catch {
      setError("通信に失敗しました。ネットワークを確認してください。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      <div className={styles.titleRow}>
        <div>
          <h1 className={styles.title}>AI Discussion Lab</h1>
          <p className={styles.subtitle}>
            3つのAIが同じテーマを5ラウンド議論し、ファシリテーターが論点を整理します。
          </p>
        </div>
        <button className={styles.helpButton} onClick={() => setShowHelp(true)}>
          使い方
        </button>
      </div>

      {showHelp && (
        <div className={styles.overlay} onClick={() => setShowHelp(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>使い方</h2>
            <dl className={styles.helpList}>
              <dt>① テーマを入力</dt>
              <dd>議論させたいテーマを自由に入力します。</dd>
              <dt>② エージェント設定</dt>
              <dd>A・B・C の3エージェントそれぞれのモデルと思考の傾向（Traits）を選択します。異なるモデル・傾向を組み合わせると多角的な議論になります。</dd>
              <dt>③ ファシリテーター設定</dt>
              <dd>議論を整理するAIのモデルを選択します。</dd>
              <dt>④ 議論を開始</dt>
              <dd>5ラウンドの議論を実行します。完了まで数十秒かかります。</dd>
              <dt>⑤ 結果を確認</dt>
              <dd>合意した論点・未解決の論点・次回の議題をファシリテーターが整理して表示します。</dd>
            </dl>
            <p className={styles.disclaimer}>
              本アプリはClaude Codeの学習目的で作成した個人プロジェクトです。予告なく機能変更・公開停止・削除を行う場合があります。LLM APIの課金切れ等により、予告なく利用できなくなる場合があります。バグや誤動作が含まれる可能性があります。本アプリの利用により生じた損害について、開発者は一切の責任を負いません。
            </p>
            <button className={styles.modalClose} onClick={() => setShowHelp(false)}>
              閉じる
            </button>
          </div>
        </div>
      )}

      <div className={styles.field}>
        <label className={styles.label}>テーマ</label>
        <textarea
          className={styles.textarea}
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          placeholder="例: 子供にTVゲームを買うべきか？"
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>エージェント設定</label>
        <div className={styles.agents}>
          {agents.map((agent) => (
            <AgentSettings key={agent.id} agent={agent} onChange={updateAgent} />
          ))}
        </div>
      </div>

      <FacilitatorSettings model={facilitatorModel} onChange={setFacilitatorModel} />

      <button
        className={styles.button}
        onClick={onSubmit}
        disabled={loading || !theme.trim()}
      >
        {loading ? "議論中..." : "議論を開始"}
      </button>

      {loading && (
        <p className={styles.status}>
          5ラウンドの議論を実行しています。完了まで少し時間がかかります。
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}

      {result && <ResultView result={result} />}
    </main>
  );
}
