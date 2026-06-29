import styles from "@/app/page.module.css";
import { MODELS } from "@/lib/config";

export function FacilitatorSettings({
  model,
  onChange,
}: {
  model: string;
  onChange: (model: string) => void;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label}>ファシリテーターのモデル</label>
      <select
        className={styles.select}
        value={model}
        onChange={(e) => onChange(e.target.value)}
      >
        {MODELS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}
