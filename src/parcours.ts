// Parcours guidé de l'énergie, du secteur à une sortie : contenu des 9 étapes
import { FEEDBACK, LED, LIMIT, MAINS, PRIMARY, SNUBBER, START, SURGE, secondary, type Loop } from "./boucles";

export type Out = "5" | "12";
export type Fault = "ok" | "r3" | "snub" | "c2" | "d8" | "c7" | "ok1" | "c5";

// Une défaillance ; sim : panne déjà simulable sur la carte
export type Failure = { title: string; cause: string; symptom: string; effect: string; check: string; sim?: Fault };
// Circuit annexe : l'énergie ne le traverse pas, mais l'étape en dépend
export type Aside = { title: string; comps: string[]; nets: string[]; text: string; loop: Loop; sims?: Fault[] };
export type Step = {
  title: string;
  comps: string[];
  nets: string[];
  view: "A" | "1" | "2"; // vue du courant affichée pendant l'étape
  loops: Loop[]; // boucles de courant de l'étape
  volts: [string, string][]; //libellé, réseau
  what: string;
  fails: Failure[];
  asides?: Aside[];
};

export const OUT_LABEL: Record<Out, string> = { "5": "5 V (OUT2)", "12": "12 V (OUT1)" };

const INPUT: Step[] = [
  {
    title: "Arrivée du secteur", comps: ["J1"], nets: ["L", "N"], view: "A",
    loops: MAINS,
    volts: [["Phase", "L"], ["Neutre", "N"]],
    what: "J1 reçoit le 230 V alternatif à 50 Hz, soit ≈ 325 V en crête. Rien n'est encore transformé.",
    fails: [
      { title: "Borne desserrée ou soudure fissurée", cause: "Serrage insuffisant, vibrations, échauffement répété.",
        symptom: "Marche intermittente, bornier bruni.", effect: "Des arcs et des recharges brutales de C2 fatiguent F1 et le pont.",
        check: "Carte débranchée : continuité entre la borne L et F1, soudures de J1." },
    ],
  },
  {
    title: "Fusible", comps: ["F1"], nets: ["L", "ACF"], view: "A",
    loops: MAINS,
    volts: [["Avant F1", "L"], ["Après F1", "ACF"]],
    what: "Toute l'énergie traverse F1. En marche normale, il ne perd presque aucune tension. Il fond si le courant dépasse durablement son calibre.",
    fails: [
      { title: "F1 fondu", cause: "Court-circuit en aval : T2, une diode du pont, C2 ou RV1.",
        symptom: "Carte inerte, rail HV à 0 V. Un verre noirci évoque un court-circuit franc.",
        effect: "Le parcours s'arrête ici : plus rien n'est alimenté.",
        check: "Chercher la cause avant de remplacer F1, sinon le nouveau fondra aussi.", sim: "snub" },
      { title: "F1 fatigué", cause: "Appels de courant répétés à la charge de C2. Cette carte n'a pas de limiteur d'appel (CTN).",
        symptom: "F1 coupé net, sans noircissement, et aucun court-circuit en aval.", effect: "Même arrêt complet, sans autre composant abîmé.",
        check: "Contrôler tout de même T2, D1 à D4 et C2, puis remplacer par le même type et le même calibre." },
    ],
  },
  {
    title: "Protection contre les surtensions", comps: ["RV1"], nets: ["ACF", "N"], view: "A",
    loops: SURGE,
    volts: [["Phase protégée", "ACF"], ["Neutre", "N"]],
    what: "RV1 est placée en parallèle : l'énergie passe devant elle sans la traverser. Au-dessus de son seuil, elle devient conductrice et absorbe la surtension.",
    fails: [
      { title: "RV1 en court-circuit", cause: "Surtension forte ou prolongée, par exemple une rupture de neutre.",
        symptom: "F1 fondu, RV1 fendue ou noircie.", effect: "Le parcours s'arrête à F1.",
        check: "Mesurer entre L et N après avoir isolé RV1. Remplacer RV1 et F1 ensemble." },
      { title: "RV1 usée", cause: "Vieillissement après de nombreuses surtensions.",
        symptom: "Aucun : la carte fonctionne normalement.", effect: "La prochaine surtension atteint le pont, C2 et T2.",
        check: "Examen visuel. Un multimètre ne prouve pas que la protection est encore efficace." },
    ],
  },
  {
    title: "Redressement", comps: ["D1", "D2", "D3", "D4"], nets: ["ACF", "N", "HV", "GND"], view: "A",
    loops: MAINS,
    volts: [["Entrée alternative", "ACF"], ["Sortie redressée", "HV"], ["Retour", "GND"]],
    what: "Les diodes travaillent par deux : D1 et D4 sur une alternance, D2 et D3 sur l'autre. Le courant arrive donc toujours dans le même sens sur C2. Elles ne conduisent que près des crêtes, quand le secteur dépasse la tension de C2.",
    fails: [
      { title: "Une diode en court-circuit", cause: "Surtension ou appel de courant excessif.",
        symptom: "F1 fond dès la mise sous tension.", effect: "Le secteur est mis en court-circuit à travers une autre diode du pont.",
        check: "Mode diode sur les quatre. ≈ 0 V dans les deux sens désigne la fautive." },
      { title: "Une diode ouverte", cause: "Surcharge passée ou soudure fissurée.",
        symptom: "Ondulation plus forte sur C2, à 50 Hz au lieu de 100 Hz.", effect: "L'alimentation peut marcher à faible charge, puis décrocher en charge.",
        check: "Mode diode : OL dans les deux sens." },
    ],
  },
  {
    title: "Lissage et réserve d'énergie", comps: ["C2"], nets: ["HV", "GND"], view: "A",
    loops: MAINS,
    volts: [["Rail HV", "HV"], ["Masse primaire", "GND"]],
    what: "C2 se charge près de la crête du secteur et fournit l'énergie entre deux crêtes. La tension devient continue, ≈ 325 V. C2 peut rester chargé après la coupure : danger.",
    fails: [
      { title: "C2 sec", cause: "Chaleur et âge : l'électrolyte s'évapore, la capacité baisse et l'ESR monte.",
        symptom: "Rail HV très ondulé, C2 chaud ou bombé, sorties instables.", effect: "Dans les creux, T2 manque de tension pour maintenir les sorties.",
        check: "Décharger C2, puis mesurer capacité et ESR.", sim: "c2" },
      { title: "C2 en court-circuit", cause: "Tension supérieure à 400 V ou fin de vie.",
        symptom: "F1 fondu, parfois C2 percé.", effect: "Le pont est surchargé et le parcours s'arrête à F1.",
        check: "Résistance entre + et − après décharge, puis contrôle du pont." },
    ],
  },
  {
    title: "Découpage : TR1 stocke l'énergie", comps: ["TR1", "T2", "R10"], nets: ["HV", "COL", "EM", "GND"], view: "1",
    loops: PRIMARY,
    volts: [["Entrée du primaire", "HV"], ["Collecteur de T2", "COL"], ["Shunt R10", "EM"]],
    what: "T2 conduit : le rail HV est appliqué au primaire de TR1. Le courant monte en rampe jusqu'à ≈ 0,4 A et l'énergie s'accumule dans le noyau. Pendant ce temps, les diodes du secondaire sont bloquées : rien ne sort encore.",
    fails: [
      { title: "T2 claqué (C-E en court-circuit)", cause: "Pic de tension mal absorbé par le snubber, ou surchauffe.",
        symptom: "F1 fondu ; R10 et R2 souvent ouvertes.", effect: "Le courant n'est plus découpé : TR1 ne transfère plus rien.",
        check: "T2 en mode diode, puis D5, R5, C4, R10 et R2 avant de remettre sous tension.", sim: "snub" },
      { title: "R10 ouverte", cause: "Surintensité lors du claquage de T2.",
        symptom: "Rail HV présent, aucune sortie.", effect: "L'émetteur de T2 n'a plus de retour : aucun courant dans le primaire.",
        check: "≈ 1,5 Ω attendu, résistance des cordons déduite." },
    ],
    asides: [
      { title: "Démarrage", loop: START, comps: ["R3", "R4"], nets: ["HV", "ST", "BASE"], sims: ["r3"],
        text: "R3 et R4 amènent ≈ 0,5 mA du rail HV à la base de T2 : c'est l'amorçage. Si l'une est ouverte, T2 ne conduit jamais. L'énergie reste dans C2, qui demeure chargé." },
      { title: "Entretien de l'oscillation", loop: FEEDBACK, comps: ["C3", "R2"], nets: ["AUX", "FB", "BASE"],
        text: "Dès que T2 conduit, l'enroulement auxiliaire renforce son courant de base par C3 et R2. Au blocage, la tension s'inverse et maintient T2 bloqué. Si C3 ou R2 est coupé, l'oscillation ne s'entretient pas." },
      { title: "Limite de courant", loop: LIMIT, comps: ["R1", "C1", "T1"], nets: ["EM", "T1B", "BASE"],
        text: "Quand R10 atteint ≈ 0,65 V, T1 conduit et dérive le courant de base de T2, qui se bloque. Si T1 ou R1 est ouvert, cette limite disparaît et T2 est en danger. Si T1 est en court-circuit, T2 ne démarre pas." },
    ],
  },
];

const transfer = (out: Out): Step => {
  const s = out === "5" ? "S2" : "S1";
  return {
    title: "Transfert : TR1 restitue l'énergie", comps: ["TR1"], nets: [s, "COM"], view: "2",
    loops: secondary(out).transfer,
    volts: [["Collecteur de T2", "COL"], ["Secondaire", s], ["Masse isolée", "COM"]],
    what: "T2 se bloque : les tensions de TR1 s'inversent et le noyau rend son énergie aux secondaires. Aucun fil ne relie les deux côtés, l'énergie traverse l'isolation par le champ magnétique."
      + (out === "12" ? " L'enroulement du 12 V a plus de spires que celui du 5 V." : ""),
    fails: [
      { title: "Spires en court-circuit", cause: "Surchauffe ou vernis d'isolation abîmé.",
        symptom: "Redémarrages répétés, T2 et TR1 chauds.", effect: "L'énergie est dissipée dans TR1 au lieu d'atteindre la sortie.",
        check: "Peu visible à l'ohmmètre : comparer l'inductance à celle d'un transformateur sain." },
      { title: "Isolation percée", cause: "Surtension, humidité ou transformateur de mauvaise qualité.",
        symptom: "Parfois aucun : la carte peut sembler normale.", effect: "Danger de mort : la sortie peut être reliée au secteur.",
        check: "OL entre primaire et secondaire est nécessaire mais ne suffit pas. Un essai d'isolement exige un appareil adapté." },
    ],
    asides: [
      { title: "Snubber : absorber le pic", loop: SNUBBER, comps: ["D5", "C4", "R5"], nets: ["COL", "SN", "HV"], sims: ["snub"],
        text: "Une petite part de l'énergie ne passe pas au secondaire et crée un pic sur le collecteur. D5 le dirige vers C4, puis R5 le dissipe. Si D5 ou C4 est ouvert, le pic peut claquer T2, puis F1 fond." },
    ],
  };
};

const RECT: Record<Out, Step> = {
  "5": {
    title: "Redressement et filtrage du 5 V", comps: ["D8", "C7"], nets: ["S2", "OUT2", "COM"], view: "2",
    loops: secondary("5").filter,
    volts: [["Avant D8", "S2"], ["Après D8, sur C7", "OUT2"]],
    what: "D8 laisse passer l'énergie vers la sortie quand T2 est bloqué. C'est une Schottky, qui perd peu de tension. C7 se recharge, puis alimente seul la charge quand T2 conduit.",
    fails: [
      { title: "D8 en court-circuit", cause: "Surcharge, surchauffe ou tension inverse trop élevée.",
        symptom: "Redémarrages répétés, sorties proches de 0 V.", effect: "Le secondaire est court-circuité : le 5 V et le 12 V tombent ensemble.",
        check: "≈ 0 V dans les deux sens en mode diode. Dessouder une patte pour confirmer.", sim: "d8" },
      { title: "D8 ouverte", cause: "Surcharge ou soudure fissurée.",
        symptom: "5 V absent, 12 V trop élevé.", effect: "La régulation ne voit plus le 5 V et pousse T2 au maximum : C6 est menacé.",
        check: "OL dans les deux sens en mode diode." },
      { title: "C7 à ESR élevé", cause: "Chaleur, âge ou modèle qui n'est pas low-ESR.",
        symptom: "Ondulation sur le 5 V, C7 chaud ou bombé.", effect: "La tension moyenne semble correcte, mais la charge peut redémarrer ou se bloquer.",
        check: "ESR hors tension, ondulation à l'oscilloscope.", sim: "c7" },
    ],
  },
  "12": {
    title: "Redressement et filtrage du 12 V", comps: ["D7", "C6"], nets: ["S1", "OUT1", "COM"], view: "2",
    loops: secondary("12").filter,
    volts: [["Avant D7", "S1"], ["Après D7, sur C6", "OUT1"]],
    what: "D7 laisse passer l'énergie vers la sortie quand T2 est bloqué. C6 se recharge, puis alimente seul la charge quand T2 conduit.",
    fails: [
      { title: "D7 en court-circuit", cause: "Surcharge, surchauffe ou tension inverse trop élevée.",
        symptom: "Redémarrages répétés, sorties proches de 0 V.", effect: "Le secondaire est court-circuité : le 12 V et le 5 V tombent ensemble.",
        check: "≈ 0 V dans les deux sens en mode diode. Dessouder une patte pour confirmer." },
      { title: "D7 ouverte", cause: "Surcharge ou soudure fissurée.",
        symptom: "12 V absent, 5 V normal.", effect: "Seul le 12 V est coupé : la régulation mesure le 5 V et ne voit rien.",
        check: "OL dans les deux sens en mode diode." },
      { title: "C6 sec ou en surtension", cause: "Chaleur et âge, ou plus de 25 V si la régulation est perdue.",
        symptom: "Ondulation sur le 12 V, C6 chaud ou bombé.", effect: "La charge reçoit une tension instable.",
        check: "Capacité et ESR hors tension, ondulation à l'oscilloscope." },
    ],
  },
};

const output = (out: Out): Step => {
  const net = out === "5" ? "OUT2" : "OUT1";
  return {
    title: `Sortie ${out} V`, comps: ["J2"], nets: [net, "COM"], view: "1",
    loops: secondary(out).output,
    volts: [[`Sortie ${net}`, net], ["Masse isolée", "COM"]],
    what: out === "5"
      ? "J2 livre une tension continue, isolée du secteur. Le 5 V est la sortie mesurée par la régulation : c'est la plus stable."
      : "J2 livre une tension continue, isolée du secteur. Le 12 V n'est pas mesuré par la régulation : il suit le 5 V par le rapport de spires de TR1 et varie avec la charge de chaque sortie.",
    fails: [
      { title: "Charge en court-circuit ou trop gourmande", cause: "Défaut dans l'appareil alimenté.",
        symptom: "Tension effondrée ou redémarrages répétés.", effect: "Les deux sorties tombent, même si la carte est saine.",
        check: "Débrancher la charge : si les tensions reviennent, la panne est en aval." },
      { title: "Mauvais contact sur J2", cause: "Vis desserrée, oxydation ou soudure fissurée.",
        symptom: `Tension correcte sur ${out === "5" ? "C7" : "C6"}, trop basse sur la charge.`, effect: "Échauffement du bornier et coupures.",
        check: "Comparer en charge la tension aux bornes du condensateur et sur J2." },
    ],
    asides: [
      { title: "Régulation : informer T2", loop: LED, comps: ["R9", "R8", "U1", "C5", "R7", "OK1", "D6", "C8", "R6", "T1"],
        nets: ["OUT2", "REF", "LEDA", "LEDK", "AUX", "VAUX", "EOK", "T1B", "BASE"], sims: ["ok1", "c5"],
        text: "R9 et R8 présentent une fraction du 5 V à U1. Si elle dépasse 2,495 V, U1 allume la LED d'OK1. Côté primaire, OK1, alimenté par D6 et C8, aide T1 à bloquer T2 plus tôt. Si cette boucle est coupée, les deux sorties montent en surtension. Sans C5, elle devient instable." },
    ],
  };
};

export const TRIP: Record<Out, Step[]> = {
  "5": [...INPUT, transfer("5"), RECT["5"], output("5")],
  "12": [...INPUT, transfer("12"), RECT["12"], output("12")],
};

// Effet d'une panne simulée sur le parcours : étape touchée (à partir de 1, 0 si aucune), arrêt ou non
export type Impact = { at: number; stop: boolean; text: string };
export const impact = (fault: Fault, out: Out): Impact | null => {
  switch (fault) {
    case "r3": return { at: 6, stop: true, text: "T2 n'est jamais amorcé : l'énergie reste dans C2." };
    case "snub": return { at: 2, stop: true, text: "sans snubber (étape 7), T2 a claqué (étape 6) et F1 a fondu." };
    case "c2": return { at: 5, stop: false, text: "le rail HV est très ondulé, les étapes suivantes sont instables." };
    case "d8": return out === "5"
      ? { at: 8, stop: true, text: "D8 court-circuite le secondaire, l'énergie n'atteint pas la sortie." }
      : { at: 7, stop: true, text: "D8 court-circuite l'autre secondaire : TR1 ne peut plus fournir le 12 V." };
    case "c7": return out === "5"
      ? { at: 8, stop: false, text: "C7 ne filtre plus assez, le 5 V est ondulé." }
      : { at: 0, stop: false, text: "C7 filtre le 5 V : le parcours du 12 V est peu touché." };
    case "ok1": return { at: 9, stop: false, text: "l'énergie arrive, mais sans régulation : les sorties sont en surtension." };
    case "c5": return { at: 9, stop: false, text: "l'énergie arrive, mais la régulation est instable." };
    default: return null;
  }
};
