import styles from "@/app/page.module.css";
import type { DiscussResult } from "@/lib/schema";

function StringListSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {items.length === 0 ? (
        <p className={styles.empty}>該当なし</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ResultView({ result }: { result: DiscussResult }) {
  const { facilitator, finalClaims } = result;

  return (
    <div className={styles.results}>
      <StringListSection title="合意済み論点" items={facilitator.agreed} />
      <StringListSection title="途中で反対があったが合意した論点" items={facilitator.resolved} />

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>最終的に合意しなかった論点</h3>
        {facilitator.unresolved.length === 0 ? (
          <p className={styles.empty}>該当なし</p>
        ) : (
          facilitator.unresolved.map((u, i) => (
            <div key={i} className={styles.unresolved}>
              <div className={styles.unresolvedTitle}>{u.title}</div>
              <div className={styles.subLabel}>元の主張</div>
              <ul className={styles.list}>
                {u.original.map((o, j) => (
                  <li key={j}>{o}</li>
                ))}
              </ul>
              <div className={styles.subLabel}>批判内容</div>
              <ul className={styles.list}>
                {u.criticisms.map((c, j) => (
                  <li key={j}>{c}</li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <StringListSection title="次回議論すると良い論点" items={facilitator.nextTopics} />

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>各エージェントの最終主張</h3>
        {finalClaims.map((c) => (
          <div key={c.id} className={styles.claimCard}>
            <span className={styles.claimAgent}>エージェント{c.agentId}</span>「{c.title}」
            <div>{c.claim}</div>
            <div className={styles.subLabel}>理由: {c.reason}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
