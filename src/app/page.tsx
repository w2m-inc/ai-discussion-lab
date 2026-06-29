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
      <h1 className={styles.title}>AI Discussion Lab</h1>
      <p className={styles.subtitle}>
        3つのAIが同じテーマを5ラウンド議論し、ファシリテーターが論点を整理します。
      </p>

      <div className={styles.field}>
        <label className={styles.label}>テーマ</label>
        <textarea
          className={styles.textarea}
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          placeholder="例: aivoはサブスクにすべき？"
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
