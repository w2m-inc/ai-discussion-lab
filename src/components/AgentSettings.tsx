import styles from "@/app/page.module.css";
import { MODELS, TRAITS, type TraitId } from "@/lib/config";
import type { AgentConfig } from "@/lib/schema";

export function AgentSettings({
  agent,
  onChange,
}: {
  agent: AgentConfig;
  onChange: (next: AgentConfig) => void;
}) {
  const toggleTrait = (id: TraitId) => {
    const traits = agent.traits.includes(id)
      ? agent.traits.filter((t) => t !== id)
      : [...agent.traits, id];
    onChange({ ...agent, traits });
  };

  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>エージェント {agent.id}</h3>

      <label className={styles.label}>モデル</label>
      <select
        className={styles.select}
        value={agent.model}
        onChange={(e) => onChange({ ...agent, model: e.target.value })}
      >
        {MODELS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>

      <div className={styles.traits}>
        {TRAITS.map((t) => (
          <label key={t.id} className={styles.trait} title={t.description}>
            <input
              type="checkbox"
              checked={agent.traits.includes(t.id)}
              onChange={() => toggleTrait(t.id)}
            />
            {t.label}
          </label>
        ))}
      </div>
    </div>
  );
}
