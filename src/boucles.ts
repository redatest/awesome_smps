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
  view?: "1" | "2"; // état de T2 pendant lequel cette boucle existe (1 = conduit, 2 = bloqué)
  also?: Loop; // boucle qui fonctionne en même temps, dessinée en retrait
  volts?: Record<string, [string, number]>; // tension d'un réseau à ce moment précis, et niveau de couleur (0 à 3)
  alsoText?: string; // légende de cette seconde boucle
  states?: Record<string, boolean | string>; // remplace l'état des composants donné par l'étape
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

const STORE: Loop = {
  label: "3. Stockage", view: "1", volts: { COL: ["≈ 0 V (T2 saturé)", 0] }, comps: ["C2", "TR1", "T2", "R10"], nets: ["HV", "COL", "EM", "GND"],
  chain: [["C2 (+)", "primaire de TR1", "T2", "R10"], ["masse primaire", "C2 (−)"]],
  text: "T2 relie Prim. 2 de TR1 à la masse, à travers R10 : le collecteur est tombé à ≈ 0 V et le primaire reçoit presque tout le rail HV. Ici, la source est C2, pas le secteur. Le courant sort par C2 (+) et revient à C2 (−) par la masse primaire. La piste fait le tour de la carte, mais ce n'est qu'un long fil : elle reste à ≈ 0 V.",
  go: [[[48, 15], [48, 12], [78, 12]], [[78, 31], [63, 31], [63, 51]], [[68, 51], [74, 51]]],
  back: [GND_R10],
};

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

const secondaryLoops = (out: "5" | "12") => {
  const g = out === "5" ? C5V : C12V, [d, c, o] = out === "5" ? ["D8", "C7", "J2 (OUT2)"] : ["D7", "C6", "J2 (OUT1)"];
  const tr1: Loop = { ...g.tr1, view: "2", chain: [["secondaire de TR1", d, o, "charge"], ["J2 (COM)", "masse COM", "TR1 (commun)"]],
    text: "Une nouvelle boucle commence, avec TR1 pour source. Le courant revient à TR1 par COM. Il ne retourne jamais à C2 (−) ni au secteur : la masse COM et la masse primaire sont séparées." };
  const cap: Loop = { ...g.cap, view: "2", chain: [["secondaire de TR1", d, `${c} (+)`], [`${c} (−)`, "masse COM", "TR1 (commun)"]],
    text: `Une partie du courant de TR1 recharge ${c}, au lieu d'aller à la charge. Elle revient à TR1 par la même masse COM.` };
  const cout: Loop = { ...g.out, view: "1", chain: [[`${c} (+)`, o, "charge"], ["J2 (COM)", "masse COM", `${c} (−)`]],
    text: `T2 conduit, donc ${d} est bloquée et TR1 ne fournit rien. ${c} devient la source : le courant revient à ${c} (−), pas à TR1.` };
  const feed: Loop = { ...tr1, states: { T2: false, [d]: true },
    text: "Le courant traverse la charge, ressort par J2 (COM) et revient à TR1 par la masse COM. Sans ce retour, la charge ne recevrait rien, même avec la bonne tension sur J2." };
  const hold: Loop = { ...cout, states: { T2: true, [d]: false } };
  return { transfer: [tr1], filter: [cap], feed, hold };
};
// Au transfert, les deux secondaires conduisent ensemble
export const secondary = (out: "5" | "12") => {
  const own = secondaryLoops(out), other = secondaryLoops(out === "5" ? "12" : "5");
  const both: Loop = { ...own.transfer[0], volts: { COL: ["monte à ≈ 500 V crête", 3] }, also: other.transfer[0], alsoText: "l'autre secondaire, qui conduit au même moment." };
  return { ...own, transfer: [both] };
};

const START: Loop = {
  label: "1. Amorçage", view: "1", states: { T2: "s'amorce", D7: false, D8: false },
  volts: { COL: ["325 V, commence à baisser", 3] },
  also: STORE, alsoText: "le courant qui arrive de Prim. 2 de TR1 sur le collecteur de T2. Il démarre dès que T2 commence à conduire.", comps: ["C2", "R3", "R4", "T2", "R10"], nets: ["HV", "ST", "BASE", "EM", "GND"],
  chain: [["C2 (+)", "R3", "R4", "T2 (B vers E)", "R10"], ["masse primaire", "C2 (−)"]],
  text: "À la mise sous tension, rien n'oscille encore. Un petit courant, ≈ 0,5 mA, descend du rail HV par R3 puis R4 et entre dans la base de T2. Quand la base atteint ≈ 0,6 V au-dessus de l'émetteur, T2 commence à conduire et ouvre le passage au courant du primaire, qui arrive de Prim. 2 de TR1 sur le collecteur. Avant cela, le collecteur était déjà à 325 V, mais sans courant. Le petit courant de base ressort par l'émetteur, traverse R10 et revient à C2 (−) par la masse primaire.",
  go: [[[48, 15], [48, 12], [58, 12]], [[58, 20], [58, 23]], [[58, 31], [58, 51]], [[68, 51], [74, 51]]],
  back: [GND_R10],
};
const FEEDBACK: Loop = {
  label: "2. Emballement", view: "1", volts: { COL: ["chute vers 0 V", 2] }, also: STORE, alsoText: "le courant du primaire, qui monte en même temps.", comps: ["TR1", "C3", "R2", "T2", "R10"], nets: ["AUX", "FB", "BASE", "EM", "GND"],
  chain: [["auxiliaire de TR1", "C3", "R2", "T2 (B vers E)", "R10"], ["masse primaire", "TR1 (Aux. 2)"]],
  text: "Dès que T2 conduit un peu, TR1 reçoit une tension et son enroulement auxiliaire en renvoie une partie vers la base, par C3 et R2. T2 conduit plus, l'auxiliaire pousse plus fort : T2 se sature très vite. Ce courant revient à l'enroulement auxiliaire, pas à C2. Ensuite, c'est surtout lui qui relance T2 à chaque cycle.",
  go: [[[78, 43], [52, 43]], [[48, 43], [44, 43]], [[44, 51], [58, 51]], [[68, 51], [74, 51]]],
  back: [[[74, 61], [74, 76], [10, 76], [10, 37], [78, 37]]],
};
// T1 conduit : il vide la base de T2 vers la masse primaire
const DIVERT: Loop = {
  label: "Base de T2 vidée", comps: ["T2", "T1", "R10"], nets: ["BASE", "GND", "EM"],
  chain: [["T2 (base)", "T1 (C vers E)"], ["masse primaire", "R10", "T2 (émetteur)"]],
  text: "",
  go: [[[58, 51], [24, 51]]],
  back: [[[24, 48], [24, 37], [10, 37], [10, 76], [74, 76], [74, 61]], [[74, 51], [68, 51]]],
};
const LIMIT: Loop = {
  label: "4. Blocage", view: "1", states: { T1: true, T2: "se bloque", D7: false, D8: false },
  volts: { BASE: ["tirée vers 0 V par T1", 0], COL: ["≈ 0 V, va remonter", 0], EM: ["≈ 0,65 V : seuil de T1", 1] },
  also: DIVERT, alsoText: "le courant que T1 retire à la base de T2.", comps: ["R10", "R1", "T1"], nets: ["EM", "T1B", "GND"],
  chain: [["R10 (haut)", "R1", "T1 (B vers E)"], ["masse primaire", "R10 (bas)"]],
  text: "Le courant du primaire traverse R10 et y crée une tension qui monte avec lui. Vers 0,65 V, soit ≈ 0,4 A, elle pousse par R1 un courant dans la base de T1, qui revient au bas de R10 par la masse primaire. T1 conduit et détourne vers la masse le courant de base de T2 : T2 se bloque. TR1 s'inverse alors, et son enroulement auxiliaire tire la base de T2 vers le bas, ce qui achève le blocage. La régulation agit au même endroit : OK1 aide T1 à conduire plus tôt.",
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
// Régulation : mesure du 5 V, signal lumineux, réserve C8, puis action sur T1
export const MEASURE: Loop = {
  label: "Mesure du 5 V", comps: ["C7", "R9", "R8", "U1"], nets: ["OUT2", "REF", "COM"],
  chain: [["C7 (+)", "R9", "R8"], ["masse COM", "C7 (−)"]],
  text: "Un très petit courant part de C7 (+), descend par R9 puis R8 et revient à C7 (−) par COM. U1 lit la tension au point milieu, REF, et n'y prend presque aucun courant.",
  go: [[[125, 28], [131, 28], [131, 48]], [[131, 58], [131, 67]]],
  back: [[[131, 77], [135, 77], [135, 42], [125, 42]]],
};
export const LED: Loop = {
  label: "Signal lumineux", states: { U1: true, OK1: "LED allumée" }, comps: ["C7", "R7", "OK1", "U1"], nets: ["OUT2", "LEDA", "LEDK", "COM"],
  chain: [["C7 (+)", "R7", "LED d'OK1", "U1 (K vers A)"], ["masse COM", "C7 (−)"]],
  text: "Le courant part de C7 (+), traverse R7, la LED d'OK1, puis U1. Ce courant reste côté isolé et revient à C7 par COM. OK1 n'envoie que de la lumière au primaire : les deux masses ne se touchent pas.",
  go: [[[125, 28], [112, 28], [112, 60]], [[102, 60], [93, 60]], [[93, 67], [111, 67]]],
  back: [[[114, 67], [114, 42], [125, 42]]],
};

// Les quatre moments de l'étape 6, dans l'ordre
export const PRIMARY: Loop[] = [START, FEEDBACK, STORE, LIMIT];
export const RESERVE: Loop = {
  label: "Réserve C8", view: "1", comps: ["TR1", "D6", "C8"], nets: ["AUX", "VAUX", "GND"], states: { T2: true, D6: true },
  chain: [["auxiliaire de TR1", "D6", "C8 (+)"], ["C8 (−)", "masse primaire", "TR1 (Aux. 2)"]],
  text: "Le courant part de l'enroulement auxiliaire, traverse D6, charge C8 et revient à l'enroulement par la masse primaire. Cette boucle est entièrement côté secteur.",
  go: [[[78, 43], [78, 52]], [[78, 60], [78, 64]]],
  back: [[[78, 76], [10, 76], [10, 37], [78, 37]]],
};
export const CORRECT: Loop = {
  label: "Correction", view: "1", volts: { BASE: ["tirée vers 0 V par T1", 0] }, comps: ["C8", "OK1", "R6", "T1"], nets: ["VAUX", "EOK", "T1B", "GND"],
  states: { OK1: true, T1: true, T2: "bloqué plus tôt" },
  chain: [["C8 (+)", "OK1 (C vers E)", "R6", "T1 (B vers E)"], ["masse primaire", "C8 (−)"]],
  text: "Éclairé par sa LED, le transistor d'OK1 laisse passer le courant de C8 vers la base de T1, à travers R6. Ce courant s'ajoute à celui qui vient de R10 par R1. Il ressort par l'émetteur de T1 et revient à C8 (−) par la masse primaire.",
  also: DIVERT, alsoText: "le courant que T1 retire à la base de T2.",
  go: [[[78, 64], [78, 60], [81, 60]], [[81, 67], [46, 67]], [[36, 67], [24, 67], [24, 54]]],
  back: [[[24, 48], [24, 37], [10, 37], [10, 76], [78, 76]]],
};