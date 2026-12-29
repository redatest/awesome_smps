// Boucles de courant du parcours : le courant part d'une source et revient toujours à cette même source
type P = [number, number];
export type Loop = {
  label: string; // titre court, sert aussi de bouton quand une étape a plusieurs boucles
  chain: [string[], string[]]; // aller, retour
  text: string; // ce que fait le retour
  comps: string[];
  nets: string[];
  // Tronçons de piste orientés dans le sens du courant ; entre deux tronçons, le courant traverse un composant
  go: P[][];
  back: P[][];
};

// Retour du shunt R10 vers C2 (−) : la piste de masse fait le tour de la carte
const GND_R10: P[] = [[74, 61], [74, 76], [10, 76], [10, 37], [48, 37], [48, 33]];

const POS: Loop = {
  label: "Alternance +", comps: ["J1", "F1", "D1", "C2", "D4"], nets: ["L", "ACF", "HV", "GND", "N"],
  chain: [["J1 (L)", "F1", "D1", "C2 (+)"], ["C2 (−)", "masse primaire", "D4", "J1 (N)"]],
  text: "Le courant entre par la phase et doit ressortir par le neutre. La masse primaire n'est qu'un morceau de ce chemin : elle relie C2 (−) à D4, qui laisse repartir le courant vers le neutre.",
  go: [[[11, 20], [14, 20]], [[23, 20], [30, 20]], [[30, 12], [48, 12], [48, 15]]],
  back: [[[48, 33], [48, 37], [38, 37]], [[38, 29], [38, 25], [11, 25]]],
};
const NEG: Loop = {
  label: "Alternance −", comps: ["J1", "F1", "D2", "C2", "D3"], nets: ["L", "ACF", "HV", "GND", "N"],
  chain: [["J1 (N)", "D2", "C2 (+)"], ["C2 (−)", "masse primaire", "D3", "F1", "J1 (L)"]],
  text: "Le secteur s'est inversé : le courant entre par le neutre et ressort par la phase. Dans C2 et dans la masse, il garde pourtant le même sens. C'est le rôle du pont.",
  go: [[[11, 25], [38, 25], [38, 20]], [[38, 12], [48, 12], [48, 15]]],
  back: [[[48, 33], [48, 37], [30, 37]], [[30, 29], [30, 20], [23, 20]], [[14, 20], [11, 20]]],
};
export const MAINS = [POS, NEG];

export const SURGE: Loop[] = [{
  label: "Pendant une surtension", comps: ["J1", "F1", "RV1"], nets: ["L", "ACF", "N"],
  chain: [["J1 (L)", "F1", "RV1"], ["J1 (N)"]],
  text: "En marche normale, aucun courant notable ne suit cette boucle. Pendant une surtension, RV1 la ferme : le courant revient au neutre sans atteindre le pont ni la masse primaire. Selon le signe du pic, il tourne dans ce sens ou dans l'autre.",
  go: [[[11, 20], [14, 20]], [[23, 20], [26, 20]]],
  back: [[[26, 25], [11, 25]]],
}];

export const PRIMARY: Loop[] = [{
  label: "T2 conduit", comps: ["C2", "TR1", "T2", "R10"], nets: ["HV", "COL", "EM", "GND"],
  chain: [["C2 (+)", "primaire de TR1", "T2", "R10"], ["masse primaire", "C2 (−)"]],
  text: "Ici, la source est C2, pas le secteur. Le courant sort par C2 (+) et revient à C2 (−) par la masse primaire. La piste fait le tour de la carte, mais ce n'est qu'un long fil : elle reste à ≈ 0 V.",
  go: [[[48, 15], [48, 12], [78, 12]], [[78, 31], [63, 31], [63, 51]], [[68, 51], [74, 51]]],
  back: [GND_R10],
}];

const C5V = {
  tr1: { label: "TR1 alimente la charge", comps: ["TR1", "D8", "J2"], nets: ["S2", "OUT2", "COM"],
    go: [[[96, 28], [102, 28]], [[112, 28], [135, 28]]], back: [[[135, 42], [96, 42]]] },
  cap: { label: "C7 se recharge", comps: ["TR1", "D8", "C7"], nets: ["S2", "OUT2", "COM"],
    go: [[[96, 28], [102, 28]], [[112, 28], [125, 28]]], back: [[[125, 42], [96, 42]]] },
  out: { label: "C7 alimente la charge", comps: ["C7", "J2"], nets: ["OUT2", "COM"],
    go: [[[125, 28], [135, 28]]], back: [[[135, 42], [125, 42]]] },
} satisfies Record<string, Omit<Loop, "chain" | "text">>;
const C12V = {
  tr1: { label: "TR1 alimente la charge", comps: ["TR1", "D7", "J2"], nets: ["S1", "OUT1", "COM"],
    go: [[[96, 14], [102, 14]], [[112, 14], [135, 14]]], back: [[[135, 42], [96, 42]]] },
  cap: { label: "C6 se recharge", comps: ["TR1", "D7", "C6"], nets: ["S1", "OUT1", "COM"],
    go: [[[96, 14], [102, 14]], [[112, 14], [118, 14]]], back: [[[118, 26], [118, 42], [96, 42]]] },
  out: { label: "C6 alimente la charge", comps: ["C6", "J2"], nets: ["OUT1", "COM"],
    go: [[[118, 14], [135, 14]]], back: [[[135, 42], [118, 42], [118, 26]]] },
} satisfies Record<string, Omit<Loop, "chain" | "text">>;

export const secondary = (out: "5" | "12") => {
  const g = out === "5" ? C5V : C12V, [d, c, o] = out === "5" ? ["D8", "C7", "J2 (OUT2)"] : ["D7", "C6", "J2 (OUT1)"];
  const tr1: Loop = { ...g.tr1, chain: [["secondaire de TR1", d, o, "charge"], ["J2 (COM)", "masse COM", "TR1 (commun)"]],
    text: "Une nouvelle boucle commence, avec TR1 pour source. Le courant revient à TR1 par COM. Il ne retourne jamais à C2 (−) ni au secteur : la masse COM et la masse primaire sont séparées." };
  const cap: Loop = { ...g.cap, chain: [["secondaire de TR1", d, `${c} (+)`], [`${c} (−)`, "masse COM", "TR1 (commun)"]],
    text: `Une partie du courant de TR1 recharge ${c}, au lieu d'aller à la charge. Elle revient à TR1 par la même masse COM.` };
  const cout: Loop = { ...g.out, chain: [[`${c} (+)`, o, "charge"], ["J2 (COM)", "masse COM", `${c} (−)`]],
    text: `T2 conduit, donc ${d} est bloquée et TR1 ne fournit rien. ${c} devient la source : le courant revient à ${c} (−), pas à TR1.` };
  return { transfer: [tr1], filter: [cap, tr1], output: [cout, tr1] };
};

export const START: Loop = {
  label: "Démarrage", comps: ["C2", "R3", "R4", "T2", "R10"], nets: ["HV", "ST", "BASE", "EM", "GND"],
  chain: [["C2 (+)", "R3", "R4", "T2 (B vers E)", "R10"], ["masse primaire", "C2 (−)"]],
  text: "Même un courant de 0,5 mA doit revenir à C2 (−). Il emprunte le même retour que le courant principal.",
  go: [[[48, 15], [48, 12], [58, 12]], [[58, 20], [58, 23]], [[58, 31], [58, 51]], [[68, 51], [74, 51]]],
  back: [GND_R10],
};
export const FEEDBACK: Loop = {
  label: "Oscillation", comps: ["TR1", "C3", "R2", "T2", "R10"], nets: ["AUX", "FB", "BASE", "EM", "GND"],
  chain: [["auxiliaire de TR1", "C3", "R2", "T2 (B vers E)", "R10"], ["masse primaire", "TR1 (Aux. 2)"]],
  text: "La source est l'enroulement auxiliaire. Le courant utilise la même masse primaire, mais revient à cet enroulement et non à C2.",
  go: [[[78, 43], [52, 43]], [[48, 43], [44, 43]], [[44, 51], [58, 51]], [[68, 51], [74, 51]]],
  back: [[[74, 61], [74, 76], [10, 76], [10, 37], [78, 37]]],
};
export const LIMIT: Loop = {
  label: "Limite de courant", comps: ["R10", "R1", "T1"], nets: ["EM", "T1B", "GND"],
  chain: [["R10 (haut)", "R1", "T1 (B vers E)"], ["masse primaire", "R10 (bas)"]],
  text: "La tension de R10 pousse un petit courant dans la base de T1. Il revient au bas de R10 par la masse primaire.",
  go: [[[74, 51], [70, 51], [70, 62], [38, 62]], [[30, 62], [24, 62], [24, 54]]],
  back: [[[24, 48], [24, 37], [10, 37], [10, 76], [74, 76], [74, 61]]],
};
export const SNUBBER: Loop = {
  label: "Snubber", comps: ["TR1", "D5", "C4"], nets: ["COL", "SN", "HV"],
  chain: [["primaire de TR1 (bas)", "D5", "C4"], ["rail HV", "primaire de TR1 (haut)"]],
  text: "Cette boucle ne passe pas par la masse : le courant revient à TR1 par le rail HV. Un retour n'est donc pas toujours une masse, c'est le chemin qui ramène à la source.",
  go: [[[78, 31], [63, 31]], [[63, 23], [63, 20], [69, 20]]],
  back: [[[69, 12], [78, 12]]],
};
export const LED: Loop = {
  label: "LED de régulation", comps: ["C7", "R7", "OK1", "U1"], nets: ["OUT2", "LEDA", "LEDK", "COM"],
  chain: [["C7 (+)", "R7", "LED d'OK1", "U1 (K vers A)"], ["masse COM", "C7 (−)"]],
  text: "Le courant de la LED reste côté isolé et revient par COM. OK1 transmet seulement de la lumière au primaire : les deux masses ne se touchent pas.",
  go: [[[125, 28], [112, 28], [112, 60]], [[102, 60], [93, 60]], [[93, 67], [111, 67]]],
  back: [[[114, 67], [114, 42], [125, 42]]],
};
