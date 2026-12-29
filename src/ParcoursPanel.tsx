import type { Loop } from "./boucles";
import { OUT_LABEL, TRIP, impact, type Fault, type Out } from "./parcours";

export const stateLabel = (id: string, on: boolean | string) => `${id} ${typeof on === "string" ? on : on ? "conduit" : id[0] === "D" ? "bloquée" : "bloqué"}`;

type Props = {
  out: Out;
  step: number; // à partir de 0
  aside: number | null;
  loop: number; // boucle choisie quand l'étape en a plusieurs
  live: boolean; // le courant circule-t-il dans la boucle affichée ?
  fault: Fault;
  power: boolean;
  faultLabel: (f: Fault) => string;
  netV: (n: string) => [string, number];
  netCol: (n: string) => string;
  levelCol: (level: number) => string;
  onGo: (out: Out, step: number, loop?: number) => void;
  onLoop: (i: number) => void;
  onAside: (i: number | null) => void;
  onFault: (f: Fault) => void;
  onPower: () => void;
  onPart: (id: string) => void;
  onNet: (id: string) => void;
  onClose: () => void;
};

export default function ParcoursPanel(p: Props) {
  const steps = TRIP[p.out], s = steps[p.step], hit = p.power ? impact(p.fault, p.out) : null;
  // Tension propre au moment affiché, si la carte fonctionne normalement
  const now = p.live && p.fault === "ok" && p.aside === null ? s.loops[p.loop].volts : undefined;
  const states = (p.aside === null ? s.loops[p.loop].states : undefined) ?? s.states;
  // Précédent et Suivant passent par chaque moment d'une étape, sans en sauter
  const next = () => (s.sequence && p.loop < s.loops.length - 1 ? p.onLoop(p.loop + 1) : p.onGo(p.out, p.step + 1));
  const prev = () => {
    if (s.sequence && p.loop > 0) return p.onLoop(p.loop - 1);
    const q = steps[p.step - 1];
    p.onGo(p.out, p.step - 1, q.sequence ? q.loops.length - 1 : 0);
  };
  const boucle = (l: Loop) => (
    <div className="boucle">
      <p><span className="tag go">Aller</span> {l.chain[0].join(" → ")}</p>
      <p><span className="tag back">Retour</span> {l.chain[1].join(" → ")}</p>
      <p className="mut">Sur la carte, les pointillés blancs referment la boucle dans sa source.</p>
      <p>{l.text}</p>
      {!p.live && <p className="flt">{p.power ? "Panne : cette boucle ne fonctionne pas normalement." : "Secteur coupé : boucle à l'arrêt."}</p>}
    </div>
  );
  const parts = (ids: string[]) => ids.map((id, i) => (
    <span key={id}>{i > 0 && ", "}<button className="lnk" onClick={() => p.onPart(id)}>{id}</button></span>
  ));
  const sim = (f: Fault) => (
    <button key={f} className="sim" aria-pressed={p.fault === f && p.power} onClick={() => p.onFault(p.fault === f && p.power ? "ok" : f)}>
      {p.fault === f && p.power ? "Retirer la panne" : "Simuler"} : {p.faultLabel(f)}
    </button>
  );
  return (
    <div className="trip">
      <button className="close" onClick={p.onClose}>Quitter</button>
      <h3>Parcours de l'énergie</h3>
      <div className="outs" role="group" aria-label="Sortie suivie">
        {(["5", "12"] as Out[]).map((o) => (
          <button key={o} aria-pressed={p.out === o} onClick={() => p.onGo(o, p.step, p.loop)}>{OUT_LABEL[o]}</button>
        ))}
      </div>
      <div className="steps" role="group" aria-label="Étapes">
        {steps.map((q, i) => {
          const bad = hit?.at === i + 1, lost = !p.power || (!!hit?.stop && i + 1 > hit.at);
          return <button key={i} className={(bad ? "bad" : "") + (lost ? " lost" : "")} aria-current={i === p.step ? "step" : undefined}
            aria-label={`Étape ${i + 1} : ${q.title}${bad ? ", en panne" : lost ? ", non atteinte" : ""}`} title={q.title}
            onClick={() => p.onGo(p.out, i)}>{i + 1}</button>;
        })}
      </div>
      <div className="nav">
        <button disabled={p.step === 0} onClick={prev}>Précédent</button>
        <button disabled={p.step === steps.length - 1 && !(s.sequence && p.loop < s.loops.length - 1)} onClick={next}>Suivant</button>
      </div>
      {!p.power && <p className="note">Secteur coupé : l'énergie ne circule pas. <button className="lnk" onClick={p.onPower}>Mettre sous tension</button></p>}
      {hit && <p className="note err"><b>{p.faultLabel(p.fault)} :</b> {hit.text}{" "}
        {hit.at > 0 && hit.at !== p.step + 1 && <button className="lnk" onClick={() => p.onGo(p.out, hit.at - 1)}>
          {hit.stop ? "Voir où le parcours s'arrête" : "Voir l'étape touchée"} (étape {hit.at})</button>}</p>}

      <div key={`${p.out}-${p.step}`}>
        <h4 aria-live="polite">{p.step + 1}. {s.title}</h4>
        {s.sequence && <div aria-live="polite"><b>Moment {s.loops[p.loop].label.replace(".", ` sur ${s.loops.length} :`)}</b></div>}
        <div className="mut">{parts(s.comps)}</div>
        {states && p.live && p.fault !== "d8" && <div className="etats">
          {Object.entries(states).map(([id, on]) => <span key={id} className={typeof on === "string" ? "mid" : on ? "on" : ""}>{stateLabel(id, on)}</span>)}
        </div>}
        <table><tbody>
          {s.volts.map(([l, n]) => (
            <tr key={n}><td><span className="sw" style={{ background: now?.[n] ? p.levelCol(now[n][1]) : p.netCol(n) }} /><button className="lnk" onClick={() => p.onNet(n)}>{l}</button></td><td>{now?.[n]?.[0] ?? p.netV(n)[0]}</td></tr>
          ))}
        </tbody></table>
        <p>{s.what}</p>

        <h5>La boucle de courant</h5>
        {p.aside !== null ? <p className="mut">La carte montre la boucle de l'encadré ouvert plus bas. <button className="lnk" onClick={() => p.onAside(null)}>Revenir à la boucle principale</button></p> : <>
          {s.loops.length > 1 && <div className="outs" role="group" aria-label="Boucle affichée">
            {s.loops.map((l, i) => <button key={l.label} aria-pressed={p.loop === i} onClick={() => p.onLoop(i)}>{l.label}</button>)}
          </div>}
          {boucle(s.loops[p.loop])}
          {s.loops[p.loop].also && p.live && p.fault !== "d8" && <p className="mut">En retrait sur la carte : {s.loops[p.loop].alsoText}</p>}
        </>}
        <details className="masse">
          <summary>Pourquoi revenir à la masse ?</summary>
          <p><b>Le courant tourne en boucle.</b> Tout ce qui sort d'une source y revient. Si le retour est coupé, plus rien ne circule, même si la tension est présente à l'aller.</p>
          <p><b>La masse n'absorbe rien.</b> C'est un fil commun que plusieurs boucles partagent pour revenir. On l'appelle 0 V parce que les tensions se mesurent par rapport à elle.</p>
          <p><b>Il y a deux masses ici.</b> La masse primaire ramène le courant à C2 (−). COM le ramène à TR1, C6 ou C7. Les relier supprimerait l'isolation.</p>
          <p className="flt">La masse primaire n'est pas la terre : elle est reliée au secteur par le pont. Ne pas la toucher, ni y brancher la masse d'un oscilloscope sans isolement adapté.</p>
          <p><b>Où poser la pointe noire ?</b> Sur C2 (−) pour mesurer le côté primaire, sur COM pour les sorties.</p>
        </details>

        <h5>Ce qui peut lâcher</h5>
        {s.fails.map((f, i) => (
          <details key={f.title} open={i === 0}>
            <summary>{f.title}</summary>
            <p><b>Cause :</b> {f.cause}</p>
            <p><b>Symptôme :</b> {f.symptom}</p>
            <p><b>Effet sur le parcours :</b> {f.effect}</p>
            <p><b>Contrôle hors tension, C2 déchargé :</b> {f.check}</p>
            {f.sim && sim(f.sim)}
          </details>
        ))}

        {s.asides && <>
          <h5>Ce qui rend cette étape possible</h5>
          {s.asides.map((x, i) => (
            <div key={x.title} className="aside">
              <button className="head" aria-expanded={p.aside === i} onClick={() => p.onAside(p.aside === i ? null : i)}>{x.title}</button>
              {p.aside === i && <div>
                <div className="mut">{parts(x.comps)}</div>
                <p>{x.text}</p>
                {boucle(x.loop)}
                {x.sims?.map(sim)}
              </div>}
            </div>
          ))}
        </>}
        <p className="mut">Tensions estimées, pas une simulation.</p>
      </div>
    </div>
  );
}
