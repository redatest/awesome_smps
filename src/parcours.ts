// Parcours guidé de l'énergie, du secteur à une sortie : contenu des 14 étapes
import { CORRECT, LED, MAINS, MEASURE, PRIMARY, RESERVE, SNUBBER, SURGE, secondary, type Loop } from "./boucles";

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
  sequence?: boolean; // les boucles se succèdent dans le temps : "Suivant" les fait défiler
  volts: [string, string][]; //libellé, réseau
  states?: Record<string, boolean | string>; // composants qui commutent : conduit (true) ou bloqué (false)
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
    title: "Découpage : T2 conduit, TR1 stocke l'énergie", comps: ["R3", "R4", "T2", "C3", "R2", "TR1", "R10", "R1", "T1"], nets: ["HV", "COL", "EM", "GND"], view: "1",
    loops: PRIMARY, sequence: true,
    volts: [["Entrée du primaire", "HV"], ["Milieu R3-R4", "ST"], ["Base de T2", "BASE"], ["Collecteur de T2", "COL"], ["Shunt R10", "EM"]],
    states: { T2: true, D7: false, D8: false },
    what: "R3 et R4 amorcent T2, puis l'enroulement auxiliaire le fait conduire à fond. Le rail HV est alors appliqué au primaire de TR1. Le courant monte en rampe jusqu'à ≈ 0,4 A et l'énergie s'accumule dans le noyau. Pendant ce temps, les diodes du secondaire sont bloquées : TR1 n'envoie rien aux sorties. Quand le courant atteint sa limite, R10 et T1 bloquent T2.",
    fails: [
      { title: "R3 ou R4 ouverte", cause: "Tension élevée en permanence à leurs bornes, chaleur, soudure fissurée.",
        symptom: "Rail HV présent, aucune sortie, aucun sifflement.", effect: "La base de T2 ne reçoit rien : T2 ne s'amorce jamais. C2 reste chargé, danger.",
        check: "≈ 330 kΩ chacune, ≈ 660 kΩ en série. OL désigne la fautive.", sim: "r3" },
      { title: "C3 ou R2 coupé", cause: "C3 sec ou fissuré, R2 ouverte après un claquage de T2.",
        symptom: "Rail HV présent, aucune sortie ou démarrage hésitant.", effect: "T2 s'amorce à peine : sans l'aide de l'auxiliaire, l'oscillation ne s'installe pas.",
        check: "C3 ≈ 22 nF, R2 ≈ 270 Ω." },
      { title: "T2 claqué (C-E en court-circuit)", cause: "Pic de tension mal absorbé par le snubber, ou surchauffe.",
        symptom: "F1 fondu ; R10 et R2 souvent ouvertes.", effect: "Le courant n'est plus découpé : TR1 ne transfère plus rien.",
        check: "T2 en mode diode, puis D5, R5, C4, R10 et R2 avant de remettre sous tension.", sim: "snub" },
      { title: "T1 ou R1 défaillant", cause: "T1 claqué, R1 ouverte ou soudure fissurée.",
        symptom: "T2 et F1 détruits, ou aucun démarrage.", effect: "T1 ou R1 ouvert : rien ne limite plus le courant de T2. T1 en court-circuit : la base de T2 reste à la masse, il ne s'amorce pas.",
        check: "T1 en mode diode, R1 ≈ 1 kΩ, C1 sans court-circuit." },
      { title: "R10 ouverte", cause: "Surintensité lors du claquage de T2.",
        symptom: "Rail HV présent, aucune sortie.", effect: "L'émetteur de T2 n'a plus de retour : aucun courant dans le primaire.",
        check: "≈ 1,5 Ω attendu, résistance des cordons déduite." },
    ],
  },
];

const transfer = (out: Out): Step => {
  const s = out === "5" ? "S2" : "S1";
  return {
    title: "Transfert : TR1 restitue l'énergie", comps: ["TR1"], nets: [s, "COM"], view: "2",
    loops: secondary(out).transfer,
    volts: [["Collecteur de T2", "COL"], ["Secondaire", s], ["Masse isolée", "COM"]],
    states: { T2: false, D7: true, D8: true },
    what: "T2 se bloque : les tensions de TR1 s'inversent, D7 et D8 se mettent à conduire et le noyau rend son énergie aux deux secondaires. Aucun fil ne relie les deux côtés, l'énergie traverse l'isolation par le champ magnétique. Une fois TR1 vidé, D7 et D8 se bloquent, l'auxiliaire relance T2 et un nouveau cycle commence à l'étape 6."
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

// Étapes 9 et 10 : la charge est alimentée par TR1, puis par le condensateur de sortie
const supply = (out: Out): Step[] => {
  const net = out === "5" ? "OUT2" : "OUT1", [d, c] = out === "5" ? ["D8", "C7"] : ["D7", "C6"], l = secondary(out);
  return [
    {
      title: `TR1 alimente la sortie ${out} V`, comps: ["TR1", d, "J2"], nets: [net, "COM"], view: "2",
      loops: [l.feed],
      volts: [[`Sortie ${net}`, net], ["Masse isolée", "COM"]],
      what: `T2 est toujours bloqué et ${d} conduit. Pendant que ${c} se recharge (étape 8), TR1 fournit aussi la charge branchée sur J2. Cela dure tant que TR1 a de l'énergie à rendre.`,
      fails: [
        { title: "Charge en court-circuit ou trop gourmande", cause: "Défaut dans l'appareil alimenté.",
          symptom: "Tension effondrée ou redémarrages répétés.", effect: "Les deux sorties tombent, même si la carte est saine.",
          check: "Débrancher la charge : si les tensions reviennent, la panne est en aval." },
        { title: "Mauvais contact sur J2", cause: "Vis desserrée, oxydation ou soudure fissurée.",
          symptom: `Tension correcte sur ${c}, trop basse sur la charge.`, effect: "Échauffement du bornier et coupures.",
          check: "Comparer en charge la tension aux bornes du condensateur et sur J2." },
      ],
    },
    {
      title: `${c} prend le relais`, comps: [c, "J2"], nets: [net, "COM"], view: "1",
      loops: [l.hold],
      volts: [[`Sortie ${net}`, net], ["Masse isolée", "COM"]],
      what: `TR1 est vide et T2 conduit de nouveau : ${d} se bloque et TR1 ne fournit plus rien. ${c} se décharge un peu dans la charge pour tenir la tension jusqu'au prochain blocage de T2. C'est ce qui rend la sortie continue.`,
      fails: [
        { title: `${c} a perdu sa capacité`, cause: "Chaleur et âge : l'électrolyte s'évapore.",
          symptom: "La sortie baisse à chaque conduction de T2 : ondulation, charge instable.", effect: `${c} se vide trop vite pour tenir jusqu'au cycle suivant.`,
          check: "Capacité et ESR hors tension, ondulation à l'oscilloscope." },
      ],
    },
  ];
};

// Étapes 11 à 14 : la régulation, de la mesure du 5 V à l'action sur T2
const regulation = (out: Out): Step[] => [
  {
    title: "Mesure du 5 V", comps: ["R9", "R8", "U1"], nets: ["OUT2", "REF", "COM"], view: "1",
    loops: [MEASURE],
    volts: [["Sortie 5 V", "OUT2"], ["REF de U1", "REF"], ["Masse isolée", "COM"]],
    what: "Le 5 V varie avec la charge : il faut le surveiller. R9 et R8 en présentent environ la moitié à U1, sur REF. U1 compare REF à sa référence interne de 2,495 V. Si le 5 V monte trop, REF dépasse ce seuil et U1 conduit davantage. R8 règle la tension de sortie."
      + (out === "12" ? " Le 12 V n'est pas mesuré : il suit le 5 V par le rapport de spires de TR1 et varie avec la charge de chaque sortie." : ""),
    fails: [
      { title: "R9 ouverte", cause: "Résistance coupée ou soudure fissurée.",
        symptom: "Les deux sorties montent en surtension.", effect: "REF tombe à 0 V : U1 croit que le 5 V est trop bas et laisse T2 au maximum.",
        check: "R9 ≈ 10 kΩ." },
      { title: "R8 ouverte ou curseur usé", cause: "Usure, poussière ou soudure fissurée.",
        symptom: "Sorties trop basses, ou qui sautent quand on touche R8.", effect: "REF monte : U1 croit que le 5 V est trop haut et réduit l'énergie.",
        check: "Résistance de R8 sans coupure sur toute sa course." },
    ],
  },
  {
    title: "U1 allume la LED d'OK1", comps: ["R7", "OK1", "U1", "C5"], nets: ["OUT2", "LEDA", "LEDK", "COM"], view: "1",
    loops: [LED],
    volts: [["Sortie 5 V", "OUT2"], ["Anode de la LED", "LEDA"], ["Cathode, sur U1", "LEDK"], ["Masse isolée", "COM"]],
    what: "Quand U1 conduit davantage, plus de courant traverse la LED d'OK1 : elle éclaire plus fort. L'écart mesuré sur le 5 V devient de la lumière, qui franchit l'isolation sans aucun fil. R7 limite ce courant. C5 empêche U1 de réagir trop vite.",
    fails: [
      { title: "OK1 coupé, côté LED", cause: "LED usée ou coupée, soudure fissurée.",
        symptom: "Les deux sorties montent en surtension.", effect: "Aucune lumière : le primaire n'est plus averti. C6, C7 et la charge sont menacés.",
        check: "LED ≈ 1,1 V en mode diode.", sim: "ok1" },
      { title: "R7 ouverte ou U1 coupé", cause: "Surcharge, soudure fissurée ou U1 claqué.",
        symptom: "Les deux sorties montent en surtension.", effect: "La LED ne reçoit plus de courant, comme si le 5 V était toujours trop bas.",
        check: "R7 ≈ 470 Ω, U1 en mode diode." },
      { title: "U1 en court-circuit", cause: "Surtension sur la sortie 5 V.",
        symptom: "Sorties trop basses ou redémarrages répétés.", effect: "La LED éclaire en permanence : T2 est bloqué trop tôt à chaque cycle.",
        check: "U1 en mode diode, entre K et A." },
      { title: "C5 absent ou coupé", cause: "Condensateur fissuré ou oublié au montage.",
        symptom: "Ondulation, sifflement.", effect: "U1 réagit trop vite : la correction oscille autour de la bonne valeur.",
        check: "C5 ≈ 47 nF, sans court-circuit.", sim: "c5" },
    ],
  },
  {
    title: "C8, la réserve d'OK1 côté primaire", comps: ["TR1", "D6", "C8"], nets: ["AUX", "VAUX", "GND"], view: "1",
    loops: [RESERVE],
    volts: [["Auxiliaire de TR1", "AUX"], ["Réserve C8", "VAUX"], ["Masse primaire", "GND"]],
    what: "La lumière d'OK1 ne fournit pas assez d'énergie pour commander T1 : elle ouvre seulement un passage. Il faut donc une source côté primaire. À chaque conduction de T2, l'enroulement auxiliaire recharge C8 à travers D6. D6 empêche C8 de se vider dans TR1 quand T2 est bloqué.",
    fails: [
      { title: "D6 ouverte", cause: "Diode coupée ou soudure fissurée.",
        symptom: "Les deux sorties montent en surtension.", effect: "C8 reste vide : OK1 est éclairé, mais n'a aucun courant à envoyer vers T1.",
        check: "D6 en mode diode." },
      { title: "C8 sec", cause: "Chaleur et âge.",
        symptom: "Régulation instable ou sorties trop hautes.", effect: "La réserve se vide trop vite pour commander T1 au bon moment.",
        check: "Capacité et ESR de C8." },
      { title: "C8 en court-circuit", cause: "Surtension ou fin de vie.",
        symptom: "Surtension, ou démarrage impossible.", effect: "OK1 n'a plus de source, et l'enroulement auxiliaire est surchargé à travers D6.",
        check: "Résistance entre + et − de C8." },
    ],
  },
  {
    title: "OK1 et T1 corrigent T2", comps: ["OK1", "R6", "T1", "T2"], nets: ["VAUX", "EOK", "T1B", "BASE", "GND"], view: "1",
    loops: [CORRECT],
    volts: [["Réserve C8", "VAUX"], ["Sortie d'OK1", "EOK"], ["Base de T1", "T1B"], ["Base de T2", "BASE"]],
    what: "T1 conduit avant que le courant de T2 atteigne ≈ 0,4 A et bloque T2 plus tôt (étape 6, moment 4). TR1 stocke moins d'énergie à chaque cycle et le 5 V redescend. Si le 5 V baisse trop, tout s'inverse : la LED faiblit, T2 conduit plus longtemps et le 5 V remonte. La correction agit ainsi à chaque nouveau cycle, à partir de l'étape 6.",
    fails: [
      { title: "R6 ouverte ou OK1 coupé, côté transistor", cause: "Vieillissement ou soudure fissurée.",
        symptom: "Les deux sorties montent en surtension.", effect: "T1 n'est plus averti : T2 va à chaque cycle jusqu'à sa limite de courant.",
        check: "R6 ≈ 470 Ω. Tester OK1 en alimentant sa LED, ou le remplacer.", sim: "ok1" },
      { title: "T1 en court-circuit", cause: "Transistor claqué.",
        symptom: "Rail HV présent, aucune sortie.", effect: "La base de T2 reste à la masse : T2 ne s'amorce pas.",
        check: "T1 en mode diode." },
      { title: "T1 ouvert", cause: "Transistor claqué ou soudure fissurée.",
        symptom: "Surtension, puis T2 et F1 détruits.", effect: "La régulation et la limite de courant disparaissent ensemble.",
        check: "T1 en mode diode, puis T2 et R10." },
    ],
  },
];
export const TRIP: Record<Out, Step[]> = {
  "5": [...INPUT, transfer("5"), RECT["5"], ...supply("5"), ...regulation("5")],
  "12": [...INPUT, transfer("12"), RECT["12"], ...supply("12"), ...regulation("12")],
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
    case "ok1": return { at: 12, stop: false, text: "l'énergie arrive, mais sans régulation : les sorties sont en surtension." };
    case "c5": return { at: 12, stop: false, text: "l'énergie arrive, mais la régulation est instable." };
    default: return null;
  }
};
