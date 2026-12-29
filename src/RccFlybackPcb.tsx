import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import ParcoursPanel, { stateLabel } from "./ParcoursPanel";
import type { Loop } from "./boucles";
import { TRIP, impact, type Fault, type Out } from "./parcours";

type P = [number, number];

const FAULTS: Record<Fault, { label: string; state: string; bad: string[]; test: string }> = {
  ok: { label: "Aucune", state: "Marche normale : oscillation RCC, sorties régulées.", bad: [],
    test: "Hors tension, C2 déchargé : relever résistances des rails et chutes en mode diode comme référence." },
  r3: { label: "R3 ouverte", state: "Panne : pas de courant de démarrage, T2 reste bloqué. C2 reste chargé.", bad: ["R3"],
    test: "Passif : R3+R4 ≈ 660 kΩ attendu, OL mesuré. Actif : T2 B-E ≈ 0,6 V en mode diode (sain). Structure : soudures R3/R4." },
  snub: { label: "Snubber ouvert / D5 absente", state: "Panne : surtension collecteur, T2 claqué et F1 fondu.", bad: ["D5", "T2", "F1"],
    test: "Passif : D5, R5, C4. Actif : T2 C-E proche de 0 Ω. Structure : pastilles de D5. Remplacer D5 avant T2 et F1." },
  c2: { label: "C2 sec", state: "Panne : forte ondulation sur le rail HV, C2 chauffe, sorties instables.", bad: ["C2"],
    test: "Passif : capacité et ESR de C2 (déchargé). Actif : pont D1-D4 en mode diode. Structure : soudures et électrolyte sous C2." },
  d8: { label: "D8 en court-circuit", state: "Hoquet : le secondaire est en court-circuit, redémarrages répétés.", bad: ["D8", "TR1"],
    test: "Passif : D8 ≈ 0 V dans les deux sens. Actif : T2 (échauffement). Structure : pont de soudure près de D8. Équivalent : SB360, 1N5822 (40 V, vérifier la marge)." },
  c7: { label: "C7 à ESR élevé", state: "Panne : ondulation excessive sur OUT2 (ESR simulée 1,8 Ω).", bad: ["C7"],
    test: "Passif : ESR de C7 (quelques dizaines de mΩ attendus, série low-ESR). Actif : D8. Structure : soudures de C7." },
  ok1: { label: "OK1 coupé", state: "Panne : boucle ouverte, les sorties montent en surtension. Couper l'alimentation.", bad: ["OK1"],
    test: "Passif : R7, R6. Actif : LED OK1 ≈ 1,1 V en mode diode. Structure : broches d'OK1. Équivalent : EL817, LTV-817." },
  c5: { label: "C5 absent", state: "Panne : C5 absent, boucle instable (ondulation, sifflement).", bad: ["C5"],
    test: "Passif : C5 (47 nF). Actif : TL431. Structure : pastilles de C5 et piste vers la référence." },
};

// id, x, y, largeur, profondeur, hauteur, couleur, rond
type C = [string, number, number, number, number, number, string, boolean?];
const RES = "#c9a56b", DIO = "#22252b", CAP = "#263e66", TO = "#17191d";
const COMPS: C[] = [
  ["J1",5,22.5,6,11,3.9,"#2f7d4f"], ["F1",18.5,20,6.5,3,2.0,"#d8d4c4"], ["RV1",26,22.5,2.6,3,3.9,"#2b62b8"],
  ["D1",30,16,2.8,4.6,1.6,DIO], ["D2",38,16,2.8,4.6,1.6,DIO], ["D3",30,33,2.8,4.6,1.6,DIO], ["D4",38,33,2.8,4.6,1.6,DIO],
  ["C2",48,25,11,11,7.5,CAP,true], ["R3",58,16,2.4,4.8,1.3,RES], ["R4",58,27,2.4,4.8,1.3,RES],
  ["R5",63,16,2.2,4.8,1.2,RES], ["C4",69,16,2,4.4,2.6,"#b9772f"], ["D5",63,27,2.8,4.6,1.6,DIO],
  ["T2",63,57,10,5,5,TO], ["R2",44,47,2.2,4.8,1.3,RES], ["C3",50,43,2.2,2,2.6,"#b9772f"],
  ["D6",78,56,2,4,1.3,"#c2502f"], ["T1",18,51,5,5,3.2,TO,true], ["R1",34,62,4.8,2.2,1.3,RES],
  ["C1",24,71.5,2,3,2.0,"#b9772f"], ["R6",41,67,6,2.2,1.3,RES], ["TR1",87,28,14,36,7.2,"#3b3d42"],
  ["OK1",87,63.5,8,10,2.6,TO], ["D7",107,14,6,2.8,1.7,DIO], ["D8",107,28,6,3.5,2.3,DIO],
  ["C6",118,20.5,7,7,4.5,CAP,true], ["C7",125,36,8,8,5.5,CAP,true], ["J2",139,28,6,42,3.9,"#2f7d4f"],
  ["C8",78,71,4.6,4.6,4.5,CAP,true], ["R7",107,60,6,2.2,1.3,RES], ["U1",114,73,5,5,3.2,TO,true], ["R9",131,53,2.2,6,1.3,RES],
  ["R8",131,72,5,5,2.6,"#2b62b8"], ["C5",114,63,3,2,2.0,"#b9772f"], ["R10",74,56,3,7,1.6,RES],
];

// Placement aligné : pistes droites, sans via ; continuité et isolement vérifiés (grille 1 mm)
const PINS: Record<string, Record<string, P>> = {"J1":{"L":[11,20],"N":[11,25]},"F1":{"1":[14,20],"2":[23,20]},"RV1":{"1":[26,20],"2":[26,25]},"D1":{"K":[30,12],"A":[30,20]},"D2":{"K":[38,12],"A":[38,20]},"D3":{"K":[30,29],"A":[30,37]},"D4":{"K":[38,29],"A":[38,37]},"C2":{"+":[48,15],"-":[48,33]},"R3":{"1":[58,12],"2":[58,20]},"R4":{"1":[58,23],"2":[58,31]},"R5":{"1":[63,12],"2":[63,20]},"C4":{"1":[69,12],"2":[69,20]},"D5":{"K":[63,23],"A":[63,31]},"TR1":{"P1":[78,12],"P2":[78,31],"A2":[78,37],"A1":[78,43],"S1":[96,14],"S2":[96,28],"S0":[96,42]},"T2":{"B":[58,51],"C":[63,51],"E":[68,51]},"R10":{"1":[74,51],"2":[74,61]},"R2":{"2":[44,43],"1":[44,51]},"C3":{"1":[48,43],"2":[52,43]},"D6":{"A":[78,52],"K":[78,60]},"OK1":{"C":[81,60],"E":[81,67],"A":[93,60],"K":[93,67]},"T1":{"E":[24,48],"C":[24,51],"B":[24,54]},"R1":{"1":[30,62],"2":[38,62]},"R6":{"1":[36,67],"2":[46,67]},"C1":{"1":[24,67],"2":[24,76]},"C8":{"+":[78,64],"-":[78,76]},"D7":{"A":[102,14],"K":[112,14]},"D8":{"A":[102,28],"K":[112,28]},"C6":{"+":[118,14],"-":[118,26]},"C7":{"+":[125,28],"-":[125,42]},"J2":{"1":[135,14],"2":[135,28],"3":[135,42]},"R7":{"2":[102,60],"1":[112,60]},"U1":{"K":[111,67],"A":[114,67],"R":[117,67]},"C5":{"1":[111,63],"2":[117,63]},"R9":{"1":[131,48],"2":[131,58]},"R8":{"1":[131,67],"2":[131,77]}};
// réseau, face dessous ? (0/1), points
type T = [string, number, P[]];
const TRACKS: T[] = [
  ["L",0,[[11,20],[14,20]]],
  ["ACF",0,[[23,20],[30,20],[30,29]]],
  ["N",0,[[11,25],[26,25]]],
  ["N",1,[[26,25],[38,25]]],
  ["N",1,[[38,20],[38,29]]],
  ["HV",0,[[30,12],[78,12]]],
  ["HV",0,[[48,12],[48,15]]],
  ["ST",0,[[58,20],[58,23]]],
  ["SN",0,[[63,20],[69,20]]],
  ["SN",0,[[63,20],[63,23]]],
  ["COL",0,[[63,31],[78,31]]],
  ["COL",1,[[63,31],[63,51]]],
  ["BASE",1,[[58,31],[58,51]]],
  ["BASE",0,[[24,51],[58,51]]],
  ["GND",0,[[10,37],[78,37]]],
  ["GND",0,[[48,33],[48,37]]],
  ["GND",0,[[24,37],[24,48]]],
  ["GND",0,[[10,37],[10,76],[78,76]]],
  ["GND",0,[[74,61],[74,76]]],
  ["AUX",0,[[52,43],[78,43],[78,52]]],
  ["FB",0,[[44,43],[48,43]]],
  ["VAUX",0,[[78,60],[81,60]]],
  ["VAUX",0,[[78,60],[78,64]]],
  ["EM",0,[[68,51],[74,51]]],
  ["EM",0,[[70,51],[70,62],[38,62]]],
  ["EOK",1,[[46,67],[81,67]]],
  ["T1B",0,[[24,54],[24,67]]],
  ["T1B",0,[[24,62],[30,62]]],
  ["T1B",0,[[24,67],[36,67]]],
  ["S1",0,[[96,14],[102,14]]],
  ["S2",0,[[96,28],[102,28]]],
  ["OUT1",0,[[112,14],[135,14]]],
  ["OUT2",0,[[112,28],[135,28]]],
  ["OUT2",0,[[112,28],[112,60]]],
  ["OUT2",0,[[131,28],[131,48]]],
  ["COM",1,[[96,42],[135,42]]],
  ["COM",1,[[118,26],[118,42]]],
  ["COM",1,[[114,42],[114,67]]],
  ["COM",0,[[135,42],[135,77],[131,77]]],
  ["LEDA",0,[[93,60],[102,60]]],
  ["LEDK",0,[[93,67],[111,67],[111,63]]],
  ["REF",0,[[131,58],[131,67]]],
  ["REF",0,[[117,63],[117,67],[131,67]]],
];
// Sens conventionnel du courant : réseau, face, vues (A = cycle complet, 1 = T2 conduit, 2 = T2 bloqué),
// type (m = puissance, s = commande, a = alternatif), points orientés dans le sens du courant
type Flow = [string, number, string, string, P[]];
const FLOWS: Flow[] = [
  ["L",0,"A12","a",[[11,20],[14,20]]],
  ["ACF",0,"A12","a",[[23,20],[30,20]]],
  ["ACF",0,"A12","m",[[30,29],[30,20]]],
  ["N",0,"A12","a",[[11,25],[26,25]]],
  ["N",1,"A12","a",[[26,25],[38,25]]],
  ["N",1,"A12","m",[[38,29],[38,25]]],
  ["N",1,"A12","m",[[38,25],[38,20]]],
  ["HV",0,"A12","m",[[30,12],[48,12]]],
  ["HV",0,"A","a",[[48,12],[48,15]]],
  ["HV",0,"1","m",[[48,15],[48,12]]],
  ["HV",0,"2","m",[[48,12],[48,15]]],
  ["HV",0,"A1","m",[[48,12],[78,12]]],
  ["HV",0,"2","s",[[48,12],[58,12]]],
  ["HV",0,"2","s",[[69,12],[78,12]]],
  ["ST",0,"A12","s",[[58,20],[58,23]]],
  ["BASE",1,"A12","s",[[58,31],[58,51]]],
  ["COL",0,"A12","m",[[78,31],[63,31]]],
  ["COL",1,"A1","m",[[63,31],[63,51]]],
  ["SN",0,"A2","s",[[63,23],[63,20]]],
  ["SN",0,"A2","s",[[63,20],[69,20]]],
  ["EM",0,"A1","m",[[68,51],[74,51]]],
  ["EM",0,"A1","s",[[70,51],[70,62],[38,62]]],
  ["T1B",0,"A1","s",[[30,62],[24,62]]],
  ["T1B",0,"A12","s",[[36,67],[24,67],[24,54]]],
  ["BASE",0,"A1","s",[[44,51],[58,51]]],
  ["BASE",0,"A1","s",[[44,51],[24,51]]],
  ["BASE",0,"2","s",[[58,51],[44,51]]],
  ["FB",0,"A1","s",[[48,43],[44,43]]],
  ["FB",0,"2","s",[[44,43],[48,43]]],
  ["AUX",0,"A1","s",[[78,43],[52,43]]],
  ["AUX",0,"2","s",[[52,43],[78,43]]],
  ["AUX",0,"A1","s",[[78,43],[78,52]]],
  ["VAUX",0,"A12","s",[[78,60],[81,60]]],
  ["VAUX",0,"A","a",[[78,60],[78,64]]],
  ["VAUX",0,"1","s",[[78,60],[78,64]]],
  ["VAUX",0,"2","s",[[78,64],[78,60]]],
  ["EOK",1,"A12","s",[[81,67],[46,67]]],
  ["GND",0,"A1","m",[[74,61],[74,76],[10,76],[10,37],[30,37]]],
  ["GND",0,"A","a",[[74,76],[78,76]]],
  ["GND",0,"1","s",[[78,76],[74,76]]],
  ["GND",0,"2","s",[[24,48],[24,37],[10,37],[10,76],[78,76]]],
  ["GND",0,"A1","m",[[30,37],[38,37]]],
  ["GND",0,"A","a",[[38,37],[48,37],[48,33]]],
  ["GND",0,"1","m",[[38,37],[48,37],[48,33]]],
  ["GND",0,"2","m",[[48,33],[48,37],[30,37]]],
  ["GND",0,"A1","s",[[24,48],[24,37]]],
  ["GND",0,"A1","s",[[48,37],[78,37]]],
  ["GND",0,"2","s",[[78,37],[48,37]]],
  ["S1",0,"A2","m",[[96,14],[102,14]]],
  ["S2",0,"A2","m",[[96,28],[102,28]]],
  ["OUT1",0,"A2","m",[[112,14],[118,14]]],
  ["OUT1",0,"A12","m",[[118,14],[135,14]]],
  ["OUT2",0,"A2","m",[[112,28],[125,28]]],
  ["OUT2",0,"1","s",[[125,28],[112,28]]],
  ["OUT2",0,"A12","m",[[125,28],[135,28]]],
  ["OUT2",0,"A12","s",[[112,28],[112,60]]],
  ["OUT2",0,"A12","s",[[131,28],[131,48]]],
  ["COM",1,"A12","m",[[135,42],[118,42]]],
  ["COM",1,"A2","m",[[118,42],[96,42]]],
  ["COM",1,"A","a",[[118,42],[118,26]]],
  ["COM",1,"1","m",[[118,42],[118,26]]],
  ["COM",1,"2","m",[[118,26],[118,42]]],
  ["COM",1,"A12","s",[[114,67],[114,42]]],
  ["COM",0,"A12","s",[[131,77],[135,77],[135,42]]],
  ["COM",1,"1","s",[[114,42],[118,42]]],
  ["LEDA",0,"A12","s",[[102,60],[93,60]]],
  ["LEDK",0,"A12","s",[[93,67],[111,67]]],
  ["REF",0,"A12","s",[[131,58],[131,67]]],
  ["REF",0,"A12","s",[[131,67],[117,67]]],
];
const PADS: P[] = Object.values(PINS).flatMap((c) => Object.values(c));
const VIEWS: Record<string, string> = { A: "Cycle complet", "1": "T2 conduit", "2": "T2 bloqué" };
const NET_DIR: Record<string, string> = {
  L: "Alternatif : change de sens à chaque demi-période (50 Hz).", ACF: "Alternatif entre F1 et le pont ; de D3 vers la phase pendant l'alternance négative.",
  N: "Alternatif jusqu'au pont ; de D4 vers le neutre pendant l'alternance positive.", HV: "De D1 et D2 vers C2, puis de C2 vers TR1 quand T2 conduit.",
  SN: "De D5 vers C4 et R5, au blocage de T2.", COL: "De TR1 vers T2 en conduction, brièvement vers D5 au blocage.",
  GND: "De R10 vers C2 (−) quand T2 conduit ; de T1 vers C8 (−) au blocage ; de C2 (−) vers D3 et D4 quand C2 se recharge.", EM: "De T2 vers R10 ; une petite part vers R1.",
  ST: "De R3 vers R4.", BASE: "De R4 et R2 vers la base de T2, puis vers T1 quand il conduit.", FB: "De C3 vers R2 quand T2 conduit, l'inverse au blocage.",
  AUX: "De TR1 vers C3 et D6 quand T2 conduit ; C3 s'inverse au blocage.", VAUX: "De D6 vers OK1 et C8 quand T2 conduit ; C8 alimente OK1 au blocage.", EOK: "D'OK1 vers R6.",
  T1B: "De R1 et R6 vers la base de T1.", S1: "De TR1 vers D7, uniquement quand T2 est bloqué.", S2: "De TR1 vers D8, uniquement quand T2 est bloqué.",
  OUT1: "Vers J2 en permanence ; C6 fournit le courant quand T2 conduit.", OUT2: "Vers J2 en permanence ; C7 fournit le courant quand T2 conduit.",
  COM: "De J2 vers TR1 quand T2 est bloqué, vers C6 et C7 quand il conduit.", LEDA: "De R7 vers la LED d'OK1.", LEDK: "De la LED d'OK1 vers le TL431.",
  REF: "De R9 vers R8 ; quelques µA vers l'entrée REF.",
};
const JUNCTIONS: [number, number, string][] = [[38,25,"N"],[48,12,"HV"],[24,37,"GND"],[48,37,"GND"],[74,76,"GND"],[70,51,"EM"],[24,62,"T1B"],[131,28,"OUT2"],[114,42,"COM"],[118,42,"COM"]];
// Broches reliées à chaque réseau
const NETS: Record<string, string[]> = {"L":["J1.L","F1.1"],"ACF":["F1.2","RV1.1","D1.A","D3.K"],"N":["J1.N","RV1.2","D2.A","D4.K"],"HV":["D1.K","D2.K","C2.+","R3.1","R5.1","C4.1","TR1.P1"],"SN":["R5.2","C4.2","D5.K"],"COL":["D5.A","TR1.P2","T2.C"],"GND":["D3.A","D4.A","C2.-","R10.2","T1.E","C1.2","TR1.A2","C8.-"],"EM":["T2.E","R10.1","R1.2"],"ST":["R3.2","R4.1"],"BASE":["R4.2","T2.B","R2.1","T1.C"],"FB":["R2.2","C3.1"],"AUX":["TR1.A1","C3.2","D6.A"],"VAUX":["D6.K","OK1.C","C8.+"],"EOK":["OK1.E","R6.2"],"T1B":["R6.1","T1.B","R1.1","C1.1"],"S1":["TR1.S1","D7.A"],"S2":["TR1.S2","D8.A"],"OUT1":["D7.K","C6.+","J2.1"],"OUT2":["D8.K","C7.+","J2.2","R7.1","R9.1"],"COM":["TR1.S0","C6.-","C7.-","J2.3","U1.A","R8.2"],"LEDA":["R7.2","OK1.A"],"LEDK":["OK1.K","U1.K","C5.1"],"REF":["R9.2","R8.1","U1.R","C5.2"]};
const PIN_NET: Record<string, string> = Object.fromEntries(Object.entries(NETS).flatMap(([n, ps]) => ps.map((p) => [p, n])));
const NET_NAME: Record<string, string> = {
  L: "Phase secteur, avant fusible", ACF: "Phase secteur, après fusible", N: "Neutre secteur", HV: "Rail haute tension redressé",
  SN: "Nœud du snubber", COL: "Collecteur de T2", GND: "Masse primaire", EM: "Émetteur de T2 et shunt", ST: "Milieu du pont de démarrage",
  BASE: "Base de T2", FB: "Liaison R2-C3", AUX: "Enroulement auxiliaire", VAUX: "Auxiliaire redressé", EOK: "Émetteur de l'optocoupleur",
  T1B: "Base de T1", S1: "Secondaire 1, avant D7", S2: "Secondaire 2, avant D8", OUT1: "Sortie OUT1", OUT2: "Sortie OUT2",
  COM: "Masse secondaire (COM)", LEDA: "Anode de la LED d'OK1", LEDK: "Cathode de la LED d'OK1", REF: "Référence du TL431",
};
const SECONDARY = ["S1", "S2", "OUT1", "OUT2", "COM", "LEDA", "LEDK", "REF"];

// Fiche de chaque composant : nom, valeur, rôle, contrôle hors tension, équivalents
type Part = { name: string; val: string; role: string; test: string; eq?: string };
const BRIDGE = (role: string): Part => ({ name: "Diode de redressement", val: "1N4007, 1 A / 1000 V", role,
  test: "Mode diode : 0,5 à 0,7 V en direct, OL en inverse. Proche de 0 V dans les deux sens : court-circuit.", eq: "BY127, M7 (version CMS)" });
const PARTS: Record<string, Part> = {
  J1: { name: "Bornier d'entrée secteur", val: "230 V~, 2 bornes", role: "Amène la phase (L) et le neutre (N).", test: "Entre L et N : pas de court-circuit. Un 0 Ω oriente vers RV1 ou le pont." },
  F1: { name: "Fusible", val: "Calibre non précisé", role: "Coupe la phase en cas de court-circuit au primaire.", test: "Moins de 1 Ω. S'il est ouvert, contrôler T2, D1 à D4 et C2 avant de le remplacer." },
  RV1: { name: "Varistance MOV", val: "275 V~", role: "Écrête les surtensions du secteur, en aval du fusible.", test: "OL dans les deux sens. Fissure ou trace noire : à remplacer.", eq: "14D431K (diamètre 14 mm)" },
  D1: BRIDGE("Pont redresseur : alternance positive de la phase vers HV+."),
  D2: BRIDGE("Pont redresseur : alternance positive du neutre vers HV+."),
  D3: BRIDGE("Pont redresseur : retour de la masse primaire vers la phase."),
  D4: BRIDGE("Pont redresseur : retour de la masse primaire vers le neutre."),
  C2: { name: "Condensateur électrolytique haute tension", val: "400 V (capacité non précisée)", role: "Réservoir : lisse la tension redressée.", test: "Le décharger d'abord. Puis capacité à ±20 % et ESR. Dessus bombé : à remplacer." },
  R1: { name: "Résistance de mesure de courant", val: "1 kΩ (102)", role: "Transmet la tension du shunt R10 à la base de T1.", test: "≈ 1 kΩ." },
  R2: { name: "Résistance de réaction", val: "270 Ω (271)", role: "Avec C3, entretient l'oscillation en alimentant la base de T2.", test: "≈ 270 Ω. Souvent ouverte après un claquage de T2." },
  R3: { name: "Résistance de démarrage", val: "330 kΩ (334)", role: "En série avec R4, amorce la base de T2 depuis HV+.", test: "≈ 330 kΩ. OL : l'alimentation ne démarre plus." },
  R4: { name: "Résistance de démarrage", val: "330 kΩ (334)", role: "En série avec R3 ; chacune supporte la moitié de la tension.", test: "≈ 330 kΩ. OL : l'alimentation ne démarre plus." },
  R5: { name: "Résistance de snubber", val: "100 kΩ (104)", role: "Dissipe l'énergie stockée dans C4 à chaque cycle.", test: "≈ 100 kΩ. Corps bruni : surchauffe." },
  R6: { name: "Résistance de base", val: "470 Ω (471)", role: "Limite le courant venant d'OK1 vers la base de T1.", test: "≈ 470 Ω." },
  R7: { name: "Résistance série de LED", val: "470 Ω (471)", role: "Limite le courant dans la LED d'OK1.", test: "≈ 470 Ω." },
  R8: { name: "Potentiomètre ajustable", val: "2,2 à 22 kΩ", role: "Bas du pont diviseur : règle la tension de sortie. Diminuer R8 fait monter OUT2.", test: "Variation régulière, sans coupure, en tournant le curseur." },
  R9: { name: "Résistance de pont diviseur", val: "10 kΩ (103)", role: "Haut du pont diviseur : mesure OUT2.", test: "≈ 10 kΩ. Ouverte, elle fait monter les sorties." },
  R10: { name: "Résistance shunt de courant", val: "1,5 Ω (valeur supposée)", role: "Convertit le courant de T2 en tension. Vers 0,65 V, T1 conduit et bloque T2.", test: "≈ 1,5 Ω, résistance des cordons déduite. Souvent ouverte après un claquage de T2." },
  C1: { name: "Condensateur céramique", val: "10 nF (103)", role: "Filtre les parasites sur la base de T1.", test: "≈ 10 nF, pas de court-circuit." },
  C3: { name: "Condensateur de réaction", val: "22 nF (223)", role: "Couple l'enroulement auxiliaire à la base de T2.", test: "≈ 22 nF. Coupé ou sec : pas d'oscillation." },
  C4: { name: "Condensateur de snubber", val: "2,2 nF (222)", role: "Absorbe le pic dû à l'inductance de fuite.", test: "≈ 2,2 nF, pas de court-circuit. Le remplacer par un modèle haute tension." },
  C5: { name: "Condensateur de compensation", val: "47 nF (473)", role: "Stabilise la boucle entre cathode et référence du TL431.", test: "≈ 47 nF, pas de court-circuit." },
  C6: { name: "Condensateur électrolytique de sortie", val: "470 µF / 25 V", role: "Filtre OUT1.", test: "Capacité à ±20 % et ESR faible (modèle low-ESR 105 °C)." },
  C7: { name: "Condensateur électrolytique de sortie", val: "1000 µF / 16 V", role: "Filtre OUT2.", test: "Capacité à ±20 % et ESR de quelques dizaines de mΩ." },
  C8: { name: "Condensateur de filtrage auxiliaire", val: "10 µF / 50 V (valeur à valider)", role: "Lisse la tension redressée par D6 et alimente OK1 en continu. Ajouté au cahier des charges.", test: "Capacité à ±20 % et ESR. Sec ou coupé : régulation instable." },
  D5: { name: "Diode rapide", val: "FR107, 1 A / 1000 V", role: "Dirige le pic du collecteur vers C4 et R5.", test: "Mode diode : 0,5 à 0,7 V en direct, OL en inverse.", eq: "UF4007" },
  D6: { name: "Diode de signal", val: "1N4148, 100 V", role: "Redresse l'enroulement auxiliaire pour OK1.", test: "Mode diode : 0,6 à 0,7 V en direct, OL en inverse.", eq: "1N914" },
  D7: { name: "Diode rapide", val: "FR107, 1 A / 1000 V", role: "Redresse le secondaire pour OUT1.", test: "Mode diode : 0,5 à 0,7 V en direct, OL en inverse.", eq: "UF4007" },
  D8: { name: "Diode Schottky", val: "SR360, 3 A / 60 V", role: "Redresse le secondaire pour OUT2 avec peu de pertes.", test: "Mode diode : 0,15 à 0,4 V en direct. Proche de 0 V dans les deux sens : court-circuit.", eq: "SB360, MBR360" },
  T1: { name: "Transistor bipolaire NPN", val: "C945 (2SC945)", role: "Coupe la base de T2 : limite de courant et régulation.", test: "Mode diode : B vers E et B vers C ≈ 0,6 à 0,7 V, C-E en OL.", eq: "2SC1815 (vérifier le brochage)" },
  T2: { name: "Transistor de puissance NPN", val: "MJE13003, 1,5 A / Vceo 400 V", role: "Découpe le courant du primaire de TR1.", test: "Mode diode : B vers E et B vers C ≈ 0,5 à 0,7 V. C-E proche de 0 Ω : claqué.", eq: "ST13003 (vérifier boîtier et brochage)" },
  TR1: { name: "Transformateur flyback à ferrite", val: "EE19, 2 secondaires + auxiliaire", role: "Stocke l'énergie quand T2 conduit, la restitue aux sorties quand il se bloque.", test: "Continuité de chaque enroulement, OL entre primaire et secondaire." },
  OK1: { name: "Optocoupleur", val: "PC817, DIP-4", role: "Transmet l'erreur de régulation à travers l'isolation.", test: "LED : ≈ 1,0 à 1,2 V en mode diode. C-E : OL quand la LED est éteinte.", eq: "EL817, LTV-817" },
  U1: { name: "Référence de tension ajustable", val: "TL431, 2,495 V", role: "Compare REF à 2,495 V et pilote la LED d'OK1.", test: "Anode vers cathode : ≈ 0,6 à 0,7 V en mode diode. K-A en court-circuit : à remplacer.", eq: "KA431, LM431 (vérifier le brochage)" },
  J2: { name: "Connecteur de sortie", val: "3 broches", role: "Fournit OUT1, OUT2 et la masse COM isolée du secteur.", test: "Pas de court-circuit entre chaque sortie et COM." },
};
const PIN_NAME: Record<string, string> = { "TR1.P1": "Prim. 1", "TR1.P2": "Prim. 2", "TR1.A1": "Aux. 1", "TR1.A2": "Aux. 2", "TR1.S1": "Sec. 1",
  "TR1.S2": "Sec. 2", "TR1.S0": "Commun", "J2.1": "OUT1", "J2.2": "OUT2", "J2.3": "COM", "U1.R": "REF" };
const pinName = (id: string, k: string) => PIN_NAME[`${id}.${k}`] ?? k;
// Étiquettes déplacées pour ne masquer ni piste ni broche : [x, y, hauteur]
const LABEL_AT: Record<string, [number, number, number]> = { R10: [74, 56.4, 1.6], C1: [27, 71.4, 0], RV1: [22.2, 22.6, 0], R3: [55, 16, 0], R4: [55, 27, 0], J1: [5, 15.6, 3], J2: [133.6, 9, 0], C5: [114, 60.6, 0] };
const SHOW_PINS = ["T1", "T2", "U1", "J1", "J2", "C2", "C6", "C7", "C8"];

// Anneaux selon le code des couleurs
const BANDS: Record<string, string[]> = (() => {
  const K = "#111", N = "#7a4a1e", R = "#d22", O = "#f28c18", J = "#f4d21f", V = "#8b3fd1";
  const G = "#c79a2b";
  const b = { R1: [N, K, R], R2: [R, V, N], R3: [O, O, J], R4: [O, O, J], R5: [N, K, J], R6: [J, V, N], R7: [J, V, N], R9: [N, K, O] };
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, [...v, G]]));
})();

// Teintes douces au repos, vives pour la sélection
const VCOL = ["#6ba6d6", "#ab95d8", "#d8a462", "#d8736c"];
const VHOT = ["#4db0ff", "#b98aff", "#ffa63d", "#ff5a52"];

const CSS = `
.rcc{--bg:#e9edf0;--fg:#17202a;--mut:#55626f;--card:#fff;--line:#c3ccd4;font:14px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--fg);padding:16px;border-radius:8px}
@media(prefers-color-scheme:dark){.rcc{--bg:#14181d;--fg:#e8edf2;--mut:#a3b0bd;--card:#222a33;--line:#3b4754}}
.rcc svg{width:100%;height:auto;display:block;user-select:none}
.rcc .tools{display:flex;flex-wrap:wrap;gap:10px}
.rcc fieldset{flex:1 1 420px;min-width:0;box-sizing:border-box;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:0;padding:6px 12px 10px;border:1px solid var(--line);border-radius:6px}
.rcc legend{padding:0 6px;color:var(--mut)}
.rcc .tools label{display:flex;align-items:center;gap:6px}
.rcc .tools input[type=range]{width:90px}
.rcc .num{min-width:56px;font-variant-numeric:tabular-nums}
.rcc .work{container-type:inline-size}
.rcc .cols{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
@container(min-width:900px){.rcc .cols{grid-template-columns:minmax(0,1fr) 300px}}
.rcc .board{position:relative;align-self:start}
.rcc .zoom{display:flex;gap:6px;justify-content:flex-end;margin-top:6px}
@container(min-width:700px){.rcc .zoom{position:absolute;right:8px;bottom:4px;margin:0}}
.rcc .panel{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px 14px;min-width:0}
.rcc button,.rcc select{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:5px;padding:5px 10px}
.rcc button:disabled{opacity:.45;cursor:default}
.rcc button:not(:disabled){cursor:pointer}.rcc button:not(:disabled):hover{border-color:var(--mut)}
.rcc .state{background:var(--card);padding:8px 12px;margin:12px 0;border-left:4px solid #2f9e62}
.rcc .state.err{border-color:#e23b3b}
.rcc .legend{display:flex;flex-wrap:wrap;gap:4px 18px;color:var(--mut);margin:10px 0}
.rcc .legend i{display:inline-block;width:22px;height:0;border-top:4px solid;margin-right:6px;vertical-align:middle}
.rcc .tip{position:fixed;left:0;top:0;max-width:min(270px,calc(100vw - 16px));box-sizing:border-box;padding:6px 10px;background:var(--card);border:1px solid var(--line);border-radius:5px;box-shadow:0 3px 10px #0004;font-size:13px;z-index:10;pointer-events:none}
.rcc .mut{color:var(--mut)}
.rcc .panel h3{margin:0;font-size:16px;line-height:1.3}.rcc .panel p{margin:8px 0 0}
.rcc .panel table{font-size:13px;color:inherit;width:100%;border-collapse:collapse;margin-top:10px}
.rcc .panel td{padding:5px 0;border-top:1px solid var(--line);vertical-align:top}
.rcc .panel td:first-child{font-weight:600;padding-right:10px}
.rcc .panel td:last-child{text-align:right;padding-left:10px}
.rcc .panel .close{float:right;margin:0 0 6px 10px;font-size:13px;padding:3px 8px}
.rcc .panel td .sw+.lnk{display:inline;max-width:calc(100% - 15px);vertical-align:top}
.rcc .panel td .sw{margin-top:5px;vertical-align:top}
.rcc .panel .lnk{border:0;padding:0;background:none;text-align:left;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px;font-weight:inherit}
.rcc .sw{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}
.rcc .flt{color:#d6453f;font-weight:600}
.rcc button[aria-pressed=true]{background:#1f6fb8;border-color:#1f6fb8;color:#fff}
.rcc .outs,.rcc .nav{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px}
.rcc .steps{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin-top:10px}
.rcc .steps button{padding:4px 0;font-variant-numeric:tabular-nums}
.rcc .steps .lost{color:var(--mut);border-style:dashed;text-decoration:line-through}
.rcc .steps .bad{border-color:#d6453f;color:#d6453f;font-weight:700}
.rcc .steps [aria-current]{background:#1f6fb8;border-color:#1f6fb8;color:#fff}
.rcc .steps .bad[aria-current]{background:#c23a34;border-color:#c23a34}
.rcc .trip h4{margin:14px 0 2px;font-size:15px;line-height:1.3}
.rcc .trip h5{margin:16px 0 4px;font-size:14px}
.rcc .trip .note{padding:6px 10px;border-left:3px solid var(--mut);background:var(--bg)}
.rcc .trip .note.err{border-color:#d6453f}
.rcc .trip details,.rcc .trip .aside{border-top:1px solid var(--line);padding:6px 0}
.rcc .trip summary{cursor:pointer;font-weight:600}
.rcc .trip details p,.rcc .trip .aside p{margin:5px 0 0}
.rcc .etats{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.rcc .etats span{border:1px solid #d6453f;border-radius:3px;padding:1px 7px;font-size:13px;font-weight:600}
.rcc .etats .mid{background:#ffd479;border-color:#ffd479;color:#2a1f00}
.rcc .etats .on{background:#1f7a43;border-color:#1f7a43;color:#fff}
.rcc .boucle{margin-top:8px}
.rcc .tag{display:inline-block;min-width:52px;text-align:center;border-radius:3px;padding:0 6px;font-weight:600;color:#10202a}
.rcc .tag.go{background:#ff9d2e}.rcc .tag.back{background:#3fd0ff}
.rcc .trip .masse{margin-top:10px;border-bottom:1px solid var(--line)}
.rcc .trip .sim{margin:8px 6px 2px 0;font-size:13px;text-align:left}
.rcc .trip .head{width:100%;text-align:left;border:0;padding:0;background:none;font-weight:600}
.rcc .trip .head::before{content:"+";display:inline-block;width:16px}
.rcc .trip .head[aria-expanded=true]::before{content:"\\2212"}
@container(min-width:680px){.rcc .cols.on{grid-template-columns:minmax(0,1fr) 300px}.rcc .cols.on .board{position:sticky;top:8px}}
.rcc .comp{transition:opacity .2s}
.rcc .comp:focus{outline:none}.rcc .comp:focus-visible{outline:2px solid #fff}
.rcc .net{transition:opacity .12s}
.rcc .flow{stroke-dasharray:1 4;animation:rccf .8s linear infinite;pointer-events:none}
.rcc .flow.s{animation-duration:1.8s}
.rcc .flow.a{animation:rcca 1.6s ease-in-out infinite alternate}
.rcc .hic{animation:rccf .8s linear infinite,rcch 1.4s steps(1) infinite}
.rcc.m-slow .flow{animation-duration:2.6s}.rcc.m-slow .flow.s{animation-duration:4.5s}.rcc.m-slow .flow.a{animation-duration:3.6s}
.rcc.m-slow .hic{animation-duration:2.6s,3.6s}
.rcc.m-off .flow{display:none}
@keyframes rcca{to{stroke-dashoffset:-7}}
@keyframes rccf{to{stroke-dashoffset:-5}}
@keyframes rcch{35%{opacity:0}}
@media(prefers-reduced-motion:reduce){.rcc .flow{display:none}}`;

// Teinte plus claire ou plus sombre
const shade = (hex: string, k: number) => {
  const h = hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex;
  return `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))).join()})`;
};

type Tip = { kind: "c" | "n"; id: string };
// Cadrage du zoom : largeur et hauteur de la vue entière
const VW = 150, VH = 88;
type Box = { x: number; y: number; w: number };
const HOME: Box = { x: -75, y: -43, w: VW };
const clampBox = ({ x, y, w }: Box): Box => {
  const v = Math.min(VW, Math.max(VW / 8, w)), h = (v * VH) / VW;
  return { x: Math.min(HOME.x + VW - v, Math.max(HOME.x, x)), y: Math.min(HOME.y + VH - h, Math.max(HOME.y, y)), w: v };
};

export default function RccFlybackPcb() {
  const [fault, setFault] = useState<Fault>("ok");
  const [power, setPower] = useState(true);
  const [top, setTop] = useState(false);
  const [yaw, setYaw] = useState(0);
  const [tilt, setTilt] = useState(22);
  const [glow, setGlow] = useState(true);
  const [view, setView] = useState("A");
  const [r8, setR8] = useState(10);
  const [tip, setTip] = useState<Tip | null>(null);
  const [sel, setSel] = useState<Tip | null>(null);
  const [motion, setMotion] = useState("slow");
  const [box, setBox] = useState<Box>(HOME);
  const [trip, setTrip] = useState<{ out: Out; step: number; aside: number | null; loop: number; back: string } | null>(null);
  const step = trip && TRIP[trip.out][trip.step];
  const aside = trip && trip.aside !== null ? step?.asides?.[trip.aside] : undefined;
  const loop = trip && step ? aside?.loop ?? step.loops[trip.loop] : null;
  // Change d'étape et règle la vue du courant ; la vue d'origine revient à la sortie du parcours
  const goTrip = (out: Out, i: number, l = 0) => {
    setTrip({ out, step: i, aside: null, loop: l, back: trip?.back ?? view });
    setView(TRIP[out][i].loops[l].view ?? TRIP[out][i].view);
    setSel(null); setTip(null);
  };
  // Pendant le parcours, l'état de T2 mène à l'étape correspondante : 6 s'il conduit, 7 s'il est bloqué
  const pickView = (v: string) => { if (!trip) setView(v); else if (v !== "A") (v === "1" ? goTrip(trip.out, 5, 2) : goTrip(trip.out, 6)); };
  const pickLoop = (i: number) => {
    if (!trip || !step) return;
    setTrip({ ...trip, loop: i, aside: null });
    setView(step.loops[i].view ?? step.view);
  };
  const quitTrip = () => { if (trip) setView(trip.back); setTrip(null); setSel(null); };
  const tipRef = useRef<HTMLDivElement>(null);
  const pos = useRef<P>([0, 0]);
  // Place l'infobulle près du curseur sans sortir de l'écran
  const place = () => {
    const el = tipRef.current;
    if (!el) return;
    const [x, y] = pos.current, w = el.offsetWidth, h = el.offsetHeight;
    const left = x + 18 + w > window.innerWidth - 8 ? x - w - 18 : x + 18;
    const topY = Math.min(y + 14, window.innerHeight - h - 8);
    el.style.transform = `translate(${Math.max(8, left)}px,${Math.max(8, topY)}px)`;
  };
  useLayoutEffect(place);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key !== "Escape") return; setTip(null); if (sel) setSel(null); else quitTrip(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [sel, trip]);
  const svgRef = useRef<SVGSVGElement>(null);
  const fingers = useRef(new Map<number, P>());
  const dragged = useRef(false);
  // Zoom centré sur un point de l'écran (centre de la vue par défaut)
  const zoom = (k: number, cx?: number, cy?: number) => setBox((b) => {
    const r = svgRef.current?.getBoundingClientRect();
    const fx = r && cx !== undefined ? (cx - r.left) / r.width : 0.5, fy = r && cy !== undefined ? (cy - r.top) / r.height : 0.5;
    const w = Math.min(VW, Math.max(VW / 8, b.w / k));
    return clampBox({ x: b.x + fx * (b.w - w), y: b.y + (fy * (b.w - w) * VH) / VW, w });
  });
  const zoomed = box.w < VW - 0.01;
  // La molette zoome ; en vue entière, dézoomer laisse défiler la page
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.deltaY > 0 && !zoomed) return;
      e.preventDefault();
      zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.002), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomed]);
  const onDown = (e: React.PointerEvent) => {
    if (e.button) return;
    if (!fingers.current.size) dragged.current = false;
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    pos.current = [e.clientX, e.clientY];
    place();
    const f = fingers.current, old = f.get(e.pointerId);
    if (!old) return;
    const dx = e.clientX - old[0], dy = e.clientY - old[1];
    if (f.size === 2) {
      const other = [...f].find(([k]) => k !== e.pointerId)![1];
      const d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
      dragged.current = true;
      if (d0 > 0) zoom(d1 / d0, (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
    } else {
      if (!zoomed || (!dragged.current && Math.hypot(dx, dy) < 5)) return;
      if (!dragged.current) { dragged.current = true; e.currentTarget.setPointerCapture(e.pointerId); setTip(null); }
      const k = box.w / e.currentTarget.getBoundingClientRect().width;
      setBox((b) => clampBox({ ...b, x: b.x - dx * k, y: b.y - dy * k }));
    }
    f.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const onUp = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    // laisse passer le clic qui suit un glissement, puis réarme
    if (!fingers.current.size) window.setTimeout(() => { dragged.current = false; }, 0);
  };
  const hover = (kind: Tip["kind"], id: string) => ({
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "touch" || fingers.current.size) return;
      pos.current = [e.clientX, e.clientY]; setTip({ kind, id });
    },
    onPointerLeave: () => setTip(null),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!dragged.current) setSel(sel?.id === id && sel.kind === kind ? null : { kind, id });
    },
  });

  const a = top ? 0 : (yaw * Math.PI) / 180;
  const t = top ? 0 : (tilt * Math.PI) / 180;
  const pr = ([x, y]: P, z = 0): P => {
    const dx = x - 72.5, dy = y - 41;
    return [dx * Math.cos(a) - dy * Math.sin(a),
      (dx * Math.sin(a) + dy * Math.cos(a)) * Math.cos(t) - z * Math.sin(t)];
  };
  const pts = (p: P[], z = 0) => p.map((q) => pr(q, z).join(",")).join(" ");

  const prism = (base: P[], z0: number, z1: number, color: string, key: string) => (
    <g key={key}>
      {base.map((p, i) => [p, base[(i + 1) % base.length]] as [P, P])
        .sort((u, v) => pr(u[0])[1] + pr(u[1])[1] - pr(v[0])[1] - pr(v[1])[1])
        .map(([p, q], i) => (
          <polygon key={i} points={[pr(p, z0), pr(q, z0), pr(q, z1), pr(p, z1)].join(" ")}
            {...(() => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
              const c = shade(color, 0.62 + 0.28 * ((p[1] - q[1]) / l) * (base.length > 4 ? 1 : 0)); return { fill: c, stroke: c, strokeWidth: 0.08 }; })()} />
        ))}
      <polygon points={pts(base, z1)} fill={color} stroke="#0006" strokeWidth={0.2} />
    </g>
  );

  // Modèle simplifié : valeurs indicatives, pas une simulation SPICE
  const running = power && !["r3", "snub", "c2"].includes(fault) ? true : power && fault === "c2";
  const hiccup = fault === "d8";
  const vset = 2.495 * (1 + 10 / r8);
  const out2 = !running || hiccup ? 0 : fault === "ok1" ? vset * 1.6 : vset;
  const out1 = out2 * 2.4;
  const hv = !power || fault === "snub" ? 0 : fault === "c2" ? 230 : 325;
  const active = running ? ["TR1", "OK1", "U1", ...(view !== "2" ? ["T2", "D6"] : []), ...(view !== "1" ? ["D7", "D8"] : [])] : [];
  const iled = out2 && fault !== "ok1" ? Math.min(3, Math.max(0, (out2 - 3.6) / 0.47)) : 0;


  const state = !power ? "Arrêt : secteur coupé. Attention, C2 peut rester chargé."
    : FAULTS[fault].state;

  // Boîtiers semi-réalistes (style vue 3D KiCad)
  const rect = (x: number, y: number, w: number, d: number): P[] =>
    [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]];
  const ring = (x: number, y: number, rx: number, ry = rx, a0 = 0, a1 = 2 * Math.PI): P[] =>
    Array.from({ length: 20 }, (_, i): P => { const u = a0 + ((a1 - a0) * i) / 19; return [x + rx * Math.cos(u), y + ry * Math.sin(u)]; });
  const line = (p: P, q: P, z: number, color: string, width: number, key?: React.Key, cap: "round" | "butt" = "round", z2 = z) => {
    const [x1, y1] = pr(p, z), [x2, y2] = pr(q, z2);
    return <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} strokeLinecap={cap} />;
  };
  const disc = (x: number, y: number, z: number, r: number, color: string, key?: React.Key) =>
    <polygon key={key} points={pts(ring(x, y, r), z)} fill={color} stroke="#0005" strokeWidth={0.15} />;
  const part = ([id, x, y, w, d, h, color]: C) => {
    const vert = d > w, len = Math.max(w, d), dia = Math.min(w, d);
    const at = (u: number, v = 0): P => (vert ? [x + v, y + u] : [x + u, y + v]);
    const legs = Object.entries(PINS[id]).map(([k, p]) => {
      const edge: P = [Math.max(x - w / 2, Math.min(x + w / 2, p[0])), Math.max(y - d / 2, Math.min(y + d / 2, p[1]))];
      return <g key={k}>{disc(p[0], p[1], 0, 0.9, "#c9ab62")}{line(edge, p, 1.2, "#c3c9cf", 0.55)}{line(p, p, 0, "#c3c9cf", 0.55, "v", "round", 1.2)}</g>;
    });

    if ((id[0] === "R" && !["RV1", "R8", "R10"].includes(id)) || (id[0] === "D") || id === "F1") {
      const z = dia / 2 + 0.3, b = len * 0.32, fuse = id === "F1";
      const marks = BANDS[id]?.map((c, i): [number, string] => [i === 3 ? b * 0.8 : -b * 0.7 + i * b * 0.4, c])
        ?? (id[0] === "D" ? [[b * 0.65 * Math.sign(vert ? PINS[id].K[1] - y : PINS[id].K[0] - x), "#e8e8e8"] as [number, string]] : []);
      return <>
        {legs}
        {line(at(-b), at(b), z, shade(color, 0.6), dia, "edge", fuse ? "butt" : "round")}
        {line(at(-b), at(b), z + dia * 0.12, color, dia * 0.82, "body", fuse ? "butt" : "round")}
        {marks.map(([u, c], i) => line(at(u - 0.22), at(u + 0.22), z, c, dia * 0.92, i, "butt"))}
        {fuse && [-b, b].map((u) => line(at(u - 0.6), at(u + 0.6), z, "#b9c0c7", dia, u, "butt"))}
        {line(at(-b * 0.8), at(b * 0.8), z + dia * 0.28, "#ffffff55", dia * 0.18)}
      </>;
    }
    if (["C2", "C6", "C7", "C8"].includes(id)) {
      const r = w / 2;
      return <>
        {legs}
        {prism(ring(x, y, r), 0.4, h, color, "can")}
        {prism(ring(x, y, r, r, 0.9, 2.2), 0.4, h, "#cfd6dd", "minus")}
        {disc(x, y, h, r * 0.85, "#c9ced3")}
        {line([x - r * 0.6, y], [x + r * 0.6, y], h, "#70777e", 0.35, "k1")}
        {line([x, y], [x, y - r * 0.6], h, "#70777e", 0.35, "k2")}
      </>;
    }
    if (["C1", "C3", "C4", "C5", "RV1"].includes(id)) {
      return <>
        {legs}
        {prism(ring(x, y, w / 2, d / 2), 1, h, color, "disc")}
        {line(at(-len / 4), at(len / 4), h, "#ffffff55", 0.4)}
      </>;
    }
    if (id === "T2") return <>
      {legs}
      {prism(rect(x, y - 1.3, w, 1.2), 2, h + 3, "#b9c0c7", "tab")}
      {disc(x, y - 0.7, h, 1.5, "#4b5158")}
      {prism(rect(x, y + 0.5, w, 3), 2, h - 2, color, "body")}
    </>;
    if (id === "T1" || id === "U1") return <>
      {legs}
      {prism(ring(x, y, w / 2, d / 2, ...(id === "T1" ? [0.97, 2 * Math.PI - 0.97] : [-0.6, Math.PI + 0.6])), 1.5, h + 1, color, "to92")}
    </>;
    if (id === "OK1") return <>
      {legs}
      {prism(rect(x, y, w, d), 0.8, h, color, "dip")}
      {disc(x - 2.8, y + 1.2, h, 0.6, "#8b9097")}
    </>;
    if (id === "TR1") return <>
      {legs}
      {prism(rect(x, y, w, d), 0.8, 3, "#1c1e22", "bobbin")}
      {prism(rect(x, y, w - 4, d - 1), 3, h - 2, color === "#b32626" ? color : "#e3b51f", "tape")}
      {prism(rect(x, y, w, d - 6), h - 2, h, "#43464d", "core")}
    </>;
    if (id[0] === "J") {
      const n = id === "J1" ? 2 : 3;
      return <>
        {legs}
        {prism(rect(x, y, w, d), 0, h, color, "block")}
        {Array.from({ length: n }, (_, i) => { const yy = y - d / 2 + (d / n) * (i + 0.5); return <g key={i}>
          {disc(x, yy, h, 1.5, "#c9ced3")}{line([x - 1, yy - 1], [x + 1, yy + 1], h, "#555", 0.4)}
        </g>; })}
      </>;
    }
    // R10 (résistance de puissance céramique) et R8 (ajustable)
    return <>
      {legs}
      {prism(rect(x, y, w, d), 0.3, h, id === "R10" && color === RES ? "#e7e2d3" : color, "box")}
      {id === "R8" && <>{disc(x, y, h, 1.6, "#c9ab62")}{line([x - 1.2, y], [x + 1.2, y], h, "#5a4512", 0.45)}</>}
    </>;
  };

  // Tensions estimées (non simulées) selon l'état de la carte
  const volt = (id: string): string => {
    const v = (n: number) => `${n.toFixed(n < 10 ? 1 : 0).replace(".", ",")} V`;
    const off = "≈ 0 V";
    if (id === "J1" || id === "RV1") return power && (id === "J1" || hv) ? "230 V eff (≈ 325 V crête)" : off;
    if (id === "F1") return !power ? off : fault === "snub" ? "230 V eff à ses bornes (fondu)" : "≈ 0 V à ses bornes (230 V au secteur)";
    if (/^D[1-4]$/.test(id)) return hv ? `inverse jusqu'à ≈ ${v(hv)}` : off;
    if (id === "C2") return !power ? "0 V à vérifier : peut rester chargé" : `rail HV ≈ ${v(hv)}`;
    if (!hv && /^R[34]$/.test(id)) return off;
    if (id === "R3") return fault === "r3" ? `${v(hv)} à ses bornes (ouverte)` : `≈ ${v(hv / 2)} à ses bornes`;
    if (id === "R4") return fault === "r3" ? off : `≈ ${v(hv / 2)} à ses bornes`;
    if (id === "T2") return running ? "Vce 0 à ≈ 500 V crête, ≈ 50 kHz ; Vbe ≈ 0,7 V en conduction" : hv ? `Vce ≈ ${v(hv)}` : off;
    if (id === "TR1") return running ? `primaire ≈ ${v(hv)} à la conduction ; Ip ${hiccup ? "en salves" : "≈ 0,4 A crête"}` : hv ? `${v(hv)} continus, sans commutation` : off;
    if (["C6", "D7"].includes(id)) return id === "C6" ? v(out1) : out1 ? "inverse de plusieurs dizaines de volts" : off;
    if (["C7", "D8"].includes(id)) return id === "C7" ? v(out2) : out2 ? "inverse de plusieurs dizaines de volts" : off;
    if (id === "R8") return out2 ? "≈ 2,5 V à ses bornes" : off;
    if (id === "R9") return out2 ? `≈ ${v(Math.max(0, out2 - 2.495))} à ses bornes` : off;
    if (id === "R7") return `≈ ${v(iled * 0.47)} à ses bornes`;
    if (id === "OK1") return `${out2 ? "LED ≈ 1,1 V ; côté primaire : quelques volts" : off} ; I_LED ≈ ${iled.toFixed(1)} mA`;
    if (!running) return off;
    if (id === "C8") return hiccup ? "quelques volts, en salves" : "quelques volts, presque continus";
    if (["R5", "C4"].includes(id)) return "≈ 100 à 150 V à ses bornes";
    if (id === "D5") return "inverse jusqu'à plusieurs centaines de volts";
    if (["R10", "R1", "C1", "T1"].includes(id)) return "0 à ≈ 0,65 V";
    return "quelques volts, impulsionnels (côté auxiliaire)";
  };

  // Tension estimée et niveau de couleur (0 à 3) de chaque réseau
  const netV = (n: string): [string, number] => {
    const f = (x: number) => `${x.toFixed(x < 10 ? 1 : 0).replace(".", ",")} V`;
    const zero: [string, number] = ["≈ 0 V", 0];
    if (n === "GND" || n === "COM") return ["0 V (référence)", 0];
    if (!power) return n === "HV" ? ["Décharge à vérifier", 0] : zero;
    if (n === "L") return ["230 V~ / N", 2];
    if (n === "N") return hv ? ["230 V~ / L", 2] : ["Neutre", 2];
    if (!hv) return zero;
    if (n === "ACF") return ["230 V~ / N", 2];
    if (n === "VAUX" && running) return [hiccup ? "Quelques V, en salves" : "Quelques V, continus", 1];
    if (n === "EOK" && running) return [iled > 0 ? "Quelques V, continus" : "Non alimenté", iled > 0 ? 1 : 0];
    if (n === "HV") return [fault === "c2" ? "≈ 230 V, ondulée" : f(hv), 3];
    if (n === "SN") return [running ? `≈ ${f(hv + 125)}` : f(hv), 3];
    if (n === "COL") return [running ? "0 à ≈ 500 V" : f(hv), 3];
    if (n === "ST") return fault === "r3" ? zero : [`≈ ${f(hv / 2)}`, 2];
    if (!running) return zero;
    if (n === "BASE") return ["≈ 0,7 à 1,3 V (conduction)", 1];
    if (n === "EM" || n === "T1B") return ["0 à ≈ 0,65 V", 1];
    if (["FB", "AUX"].includes(n)) return ["± quelques V, 50 kHz", 1];
    if (hiccup) return ["Salves, ≈ 0 V", 0];
    if (n === "S1") return [`Crête ≈ ${f(out1 + 0.8)}`, 2];
    if (n === "S2") return [`Crête ≈ ${f(out2 + 0.4)}`, 2];
    if (n === "OUT1") return [f(out1), 1];
    if (n === "OUT2") return [f(out2) + (fault === "c7" ? ", ondulée" : ""), 1];
    if (n === "REF") return [`≈ ${f((out2 * r8) / (r8 + 10))}`, 1];
    const anode = out2 - iled * 0.47;
    if (n === "LEDA") return [`≈ ${f(anode)}`, 1];
    return fault === "ok1" ? ["Non alimentée", 0] : [`≈ ${f(Math.max(0, anode - 1.1))}`, 1];
  };
  const focus = tip ?? sel;
  const lit = !focus ? (loop ? [...loop.nets, ...(aside?.nets ?? step!.nets)] : null) : focus.kind === "n" ? [focus.id] : Object.keys(PINS[focus.id]).map((k) => PIN_NET[`${focus.id}.${k}`]);
  const netCol = (n: string) => (power ? (lit?.includes(n) ? VHOT : VCOL)[netV(n)[1]] : "#a08f62");
  // Un réseau est parcouru par un courant si le circuit fonctionne et si la LED d'OK1 est alimentée
  const flowing = (n: string) => running && (iled > 0 || !["LEDA", "LEDK", "VAUX", "EOK"].includes(n));
  // Pointes de flèche dans le sens du courant (doubles si alternatif)
  const arrows = (p: P[], k: string) => p.slice(1).flatMap((b, i) => {
    const a0 = p[i], len = Math.hypot(b[0] - a0[0], b[1] - a0[1]);
    if (len < 5 && p.length > 2) return [];
    const ux = (b[0] - a0[0]) / len, uy = (b[1] - a0[1]) / len, z = k === "s" ? 0.85 : 1.15, n = Math.max(1, Math.round(len / 22));
    const tri = (m: number, dir: number, key: string) => {
      const x = a0[0] + ux * m, y = a0[1] + uy * m, e = dir * z;
      return <polygon key={key} fill="#f2f4ee" stroke="#1a3b2e" strokeWidth={0.2} strokeLinejoin="round"
        points={pts([[x + ux * e, y + uy * e], [x - ux * e * 0.7 - uy * z, y - uy * e * 0.7 + ux * z], [x - ux * e * 0.7 + uy * z, y - uy * e * 0.7 - ux * z]])} />;
    };
    return Array.from({ length: n }, (_, j) => {
      let m = (len * (j + 0.5)) / n;
      // écarte la flèche des pastilles
      const hit = (v: number) => PADS.some(([x, y]) => Math.hypot(a0[0] + ux * v - x, a0[1] + uy * v - y) < 2.1);
      if (k !== "a" && len > 5) m = [0, 1, -1, 2, -2, 3, -3].map((o) => m + o).find((v) => v > 1.5 && v < len - 1.5 && !hit(v)) ?? m;
      return k === "a" && len > 4.5 ? [tri(m - 1.3, -1, `${i}-${j}a`), tri(m + 1.3, 1, `${i}-${j}b`)] : k === "a" ? [] : [tri(m, 1, `${i}-${j}`)];
    }).flat();
  });
  // Pendant le parcours, seule la boucle de courant affichée reste bien visible
  const dim = (n: string) => (loop && !focus ? 0.3 : !lit || lit.includes(n) ? 1 : 0.3);
  const hit = trip && impact(fault, trip.out);
  const live = !!loop && running && !(hit?.stop && trip!.step + 1 >= hit.at) && !(fault === "ok1" && loop.comps.includes("OK1"));
  const GO = "#ff9d2e", BACK = "#3fd0ff";
  // Tronçons de piste sous les composants ; traversées des composants en pointillés par-dessus
  const tracksOf = (l: Loop) => ([["go", GO], ["back", BACK]] as const).flatMap(([k, c]) => l[k].map((p, i) => (
    <g key={k + i} fill="none" strokeLinejoin="round" strokeLinecap="round" pointerEvents="none">
      <polyline points={pts(p)} stroke="#0c1f18" strokeWidth={2} />
      <polyline points={pts(p)} stroke={live ? c : "#9aa5a0"} strokeWidth={1.3} strokeDasharray={live ? undefined : "1.5 1.8"} />
      {live && <polyline className="flow m" points={pts(p)} stroke="#fff" strokeWidth={0.4} />}
      {live && arrows(p, "m")}
    </g>
  )));
  // La dernière traversée, en blanc, referme la boucle à l'intérieur de la source
  const crossOf = (l: Loop) => [...l.go, ...l.back].map((prev, i, legs) => {
    const q = legs[(i + 1) % legs.length], z = 1.5;
    const [x1, y1] = pr(prev[prev.length - 1], z), [x2, y2] = pr(q[0], z);
    const c = !live ? "#9aa5a0" : i === legs.length - 1 ? "#fff" : i < l.go.length ? GO : BACK;
    return <g key={i} pointerEvents="none" strokeLinecap="round">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0c1f18" strokeWidth={1.1} opacity={0.6} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={0.7} strokeDasharray="0.1 1.4" />
    </g>;
  });
  const states = loop?.states ?? step?.states;
  const here = (id: string) => !!step && ((step.comps.includes(id) && !!loop?.comps.includes(id)) || !!aside?.comps.includes(id));
  const fade = (id: string) => (!step || here(id) || (power && FAULTS[fault].bad.includes(id)) || (sel?.kind === "c" && sel.id === id) ? 1 : loop?.comps.includes(id) ? 1 : live && (loop?.also?.comps.includes(id) || (states && id in states)) ? 0.7 : 0.28);

  return (
    <div className={`rcc m-${motion}`}>
      <style>{CSS}</style>
      <div className="tools">
        <fieldset><legend>État de la carte</legend>
          <button onClick={() => setPower(!power)}>{power ? "Couper le secteur" : "Mettre sous tension"}</button>
          <button aria-pressed={!!trip} onClick={() => (trip ? quitTrip() : goTrip("5", 0))}>Suivre la tension</button>
          <label>Panne <select value={fault} onChange={(e) => setFault(e.target.value as Fault)}>
            {(Object.keys(FAULTS) as Fault[]).map((k) => <option key={k} value={k}>{FAULTS[k].label}</option>)}
          </select></label>
          <label>Courant <select value={view} onChange={(e) => pickView(e.target.value)}>
            {["A", "1", "2"].map((k) => <option key={k} value={k} disabled={!!trip && k === "A"}>{VIEWS[k]}</option>)}
          </select></label>
          <label>R8 <input type="range" min={2.2} max={22} step={0.1} value={r8} onChange={(e) => setR8(+e.target.value)} /> <span className="num">{r8.toFixed(1).replace(".", ",")} kΩ</span></label>
        </fieldset>
        <fieldset><legend>Affichage</legend>
          <button onClick={() => setTop(!top)}>{top ? "Vue 2,5D" : "Vue de dessus"}</button>
          <label>Animation <select value={motion} onChange={(e) => setMotion(e.target.value)}>
            <option value="off">Fixe</option><option value="slow">Lente</option><option value="normal">Normale</option>
          </select></label>
          <label>Pivot <input type="range" min={-45} max={45} value={yaw} disabled={top} onChange={(e) => setYaw(+e.target.value)} /></label>
          <label>Inclinaison <input type="range" min={15} max={55} value={tilt} disabled={top} onChange={(e) => setTilt(+e.target.value)} /></label>
          <label><input type="checkbox" checked={glow} onChange={() => setGlow(!glow)} /> Contour des composants actifs</label>
        </fieldset>
      </div>
      <p className={"state" + (power && fault !== "ok" ? " err" : "")} role="status">
        {state}
        {out1 > 25 && " Alerte : OUT1 dépasse la tension de C6 (25 V)."}
        {out2 > 16 && " Alerte : OUT2 dépasse la tension de C7 (16 V)."}
      </p>

      <div className="work"><div className={"cols" + (trip ? " on" : "")}><div className="board">
      <svg ref={svgRef} viewBox={`${box.x} ${box.y} ${box.w} ${(box.w * VH) / VW}`} role="group"
        style={{ touchAction: zoomed ? "none" : "pan-y", cursor: zoomed ? "grab" : undefined }}
        onClick={() => { if (!dragged.current) setSel(null); }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onPointerLeave={onUp}
        aria-label="Carte d'alimentation flyback RCC">
        <g style={{ filter: "drop-shadow(1px 3px 3px #0008)" }}>
          {prism([[0,0],[145,0],[145,82],[0,82]], -2.5, 0, "#2b5a47", "pcb")}
        </g>
        <polygon points={pts([[85.5,0],[88.5,0],[88.5,82],[85.5,82]])} fill="#193a2d" />
        <polyline points={pts([[87,0],[87,82]])} stroke="#fff" strokeWidth={0.3} strokeDasharray="2 1" opacity={0.7} />
        {[[4, 4], [141, 4], [4, 78], [141, 78]].map(([x, y]) => (
          <g key={`${x},${y}`}>{disc(x, y, 0, 2.4, "#bfa260")}{disc(x, y, 0, 1.5, "#0a1a12")}</g>
        ))}
        {[1, 0].map((face) => (
          <g key={face} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {TRACKS.filter((k) => k[1] === face).map(([n, under, p], i) => (
              <g key={i} className="net" opacity={dim(n)} {...hover("n", n)} style={{ cursor: "pointer" }}>
                <polyline points={pts(p)} stroke="transparent" strokeWidth={1.9} pointerEvents="stroke" />
                {!under && <polyline points={pts(p)} stroke="#1a3b2e" strokeWidth={1.4} />}
                <polyline points={pts(p)} stroke={netCol(n)} strokeWidth={under ? 0.7 : 0.95}
                  opacity={under ? 0.75 : 1} strokeDasharray={under ? "1.6 1.2" : undefined} />
              </g>
            ))}
            {!loop && FLOWS.filter((q) => q[1] === face && q[2].includes(view) && flowing(q[0])).map(([n, , , k, p], i) => (
              <g key={"f" + i} opacity={dim(n)} pointerEvents="none">
                <polyline className={`flow ${k}${hiccup ? " hic" : ""}`} points={pts(p)} stroke="#f2f4ee" opacity={0.8} strokeWidth={k === "s" ? 0.25 : 0.36} />
                {arrows(p, k)}
              </g>
            ))}
          </g>
        ))}
        {JUNCTIONS.map(([jx, jy, n]) => { const [x, y] = pr([jx, jy]);
          return <circle key={`${jx},${jy}`} cx={x} cy={y} r={0.85} fill={netCol(n)} opacity={dim(n)} pointerEvents="none" />; })}
        {loop?.also && live && fault !== "d8" && <g opacity={0.6}>{tracksOf(loop.also)}</g>}
        {loop && tracksOf(loop)}
        {[["HV, relié au secteur", 62, 6], ["LV, isolé", 107, 6]].map(([s, x, y]) => { const [px, py] = pr([+x, +y]);
          return <text key={s} x={px} y={py} fill="#fff" fontSize={2.6} textAnchor="middle" pointerEvents="none">{s}</text>; })}

        {[...COMPS].sort((u, v) => pr([u[1], u[2]])[1] - pr([v[1], v[2]])[1]).map((c) => {
          const [id, x, y, w, d, h, color] = c;
          const bad = power && FAULTS[fault].bad.includes(id);
          const on = glow && active.includes(id);
          const halo = id === "TR1" ? (hiccup ? 0.2 : 0.4) : id === "OK1" ? iled * 0.13 : 0.3;
          const rim = (c: string, r: number) => `drop-shadow(0 0 ${r}px ${c}) drop-shadow(0 0 ${r}px ${c})`;
          const axial = !!BANDS[id] || id[0] === "D" || /^C[1345]$/.test(id) || id === "R10";
          const moved = LABEL_AT[id];
          const side = !moved && axial && d > w;
          const [lx, ly] = moved ? pr([moved[0], moved[1]], moved[2]) : side ? pr([x + w / 2 + 0.6, y], h) : axial ? pr([x, y - d / 2 - 0.9], h) : pr([x, y], h);
          const absent = power && ((id === "C5" && fault === "c5") || (id === "D5" && fault === "snub"));
          const chosen = focus?.kind === "c" && focus.id === id;
          return (
            <g key={id} className="comp" tabIndex={0} role="button" aria-label={`${id}, ${PARTS[id].name}`} {...hover("c", id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(chosen && !tip ? null : { kind: "c", id }); } }}
              style={{ cursor: "pointer", opacity: fade(id), filter: chosen ? rim("#fff", 0.4) : bad ? rim("#ff5a52", 0.5) : here(id) ? rim("#fff", 0.3)
              : on && halo > 0 ? rim("#f0b661", halo) : undefined }}>
              <g opacity={absent ? 0.25 : 1}>{part([id, x, y, w, d, h, bad ? "#b32626" : color])}</g>
              <text x={lx} y={ly + (axial && !side && !moved ? 0 : 0.6)} fontSize={2.1} fontWeight={600} fill="#fff" stroke="#12241c" strokeWidth={0.5} pointerEvents="none"
                paintOrder="stroke" textAnchor={side ? "start" : "middle"}>{id}</text>
            </g>
          );
        })}
        {loop?.also && live && fault !== "d8" && <g opacity={0.6}>{crossOf(loop.also)}</g>}
        {loop && crossOf(loop)}
        {live && fault !== "d8" && states && Object.entries(states).map(([id, on]) => {
          const c = COMPS.find((q) => q[0] === id)!, [x, y] = pr([c[1], c[2] + c[4] / 2 + (id === "T2" ? 2.6 : 1.8)]);
          return <text key={id} x={x} y={y + 0.8} fontSize={2.2} fontWeight={700} textAnchor="middle" fill={typeof on === "string" ? "#ffd479" : on ? "#8df0a8" : "#ffb3ad"} stroke="#12241c"
            strokeWidth={0.6} paintOrder="stroke" pointerEvents="none">{stateLabel(id, on).slice(id.length + 1)}</text>;
        })}
        {COMPS.flatMap(([id, x, y]) => (SHOW_PINS.includes(id) || (focus?.kind === "c" && focus.id === id) ? Object.entries(PINS[id]).map(([k, p]) => {
          // Borniers : L et N à gauche des vis, OUT1, OUT2 et COM sous les vis
          const conn = id[0] === "J", inside = conn || id === "TR1" || id === "OK1";
          const [tx, ty] = conn ? pr(id === "J1" ? [2.7, p[1]] : [139, p[1] + 3.9], 3.9)
            : pr(inside ? [p[0] + Math.sign(x - p[0]) * 3.1, p[1]] : [p[0] + 1.9, p[1] - 1], inside ? 5 : 0);
          return <text key={id + k} opacity={fade(id)} x={tx} y={ty + (inside ? 0.6 : 0)} fontSize={1.9} fontWeight={600} fill="#ffe9a8" stroke="#12241c" strokeWidth={0.45} paintOrder="stroke"
            textAnchor={conn ? "middle" : inside ? (x > p[0] ? "start" : "end") : pinName(id, k).length > 1 ? "start" : "middle"} pointerEvents="none">{pinName(id, k)}</text>;
        }) : []))}
      </svg>
      <div className="zoom">
        <button aria-label="Zoomer" disabled={box.w <= VW / 8 + 0.01} onClick={() => zoom(1.4)}>+</button>
        <button aria-label="Dézoomer" disabled={!zoomed} onClick={() => zoom(1 / 1.4)}>−</button>
        <button disabled={!zoomed} onClick={() => setBox(HOME)}>Recentrer</button>
      </div>
      </div>
      <aside className="panel" aria-label={trip && !sel ? "Parcours" : "Fiche"} aria-live={trip && !sel ? "off" : "polite"}>
        {trip && !sel ? <ParcoursPanel out={trip.out} step={trip.step} aside={trip.aside} loop={trip.loop} live={live} fault={fault} power={power}
          faultLabel={(f) => FAULTS[f].label} netV={netV} netCol={netCol} levelCol={(l) => VCOL[l]} onGo={goTrip} onLoop={pickLoop} onAside={(i) => setTrip({ ...trip, aside: i })}
          onFault={(f) => { setPower(true); setFault(f); }} onPower={() => setPower(true)}
          onPart={(id) => setSel({ kind: "c", id })} onNet={(id) => setSel({ kind: "n", id })} onClose={quitTrip} />
        : !sel ? <>
          <h3>Mesures de la carte</h3>
          <table><tbody>
            {([["Rail HV", "HV"], ["Collecteur T2", "COL"], ["Sortie OUT1", "OUT1"], ["Sortie OUT2", "OUT2"]] as const).map(([l, n]) => (
              <tr key={n}><td>{l}</td><td>{netV(n)[0]}</td></tr>
            ))}
            <tr><td>Courant LED OK1</td><td>{iled.toFixed(1).replace(".", ",")} mA</td></tr>
          </tbody></table>
          {fault !== "ok" && <p><b>Panne simulée :</b> {FAULTS[fault].label}</p>}
          <p><b>Contrôles au banc :</b> {FAULTS[fault].test}</p>
          <p className="mut">Cliquez sur un composant ou une piste pour ouvrir sa fiche.</p>
        </> : <>
          <button className="close" onClick={() => setSel(null)}>{trip ? "Retour au parcours" : "Fermer la fiche"}</button>
          {sel.kind === "c" ? <>
            <h3>{sel.id} : {PARTS[sel.id].name}</h3>
            <div className="mut">{PARTS[sel.id].val}</div>
            {power && FAULTS[fault].bad.includes(sel.id) && <p className="flt">En cause dans la panne : {FAULTS[fault].label}</p>}
            <p>{PARTS[sel.id].role}</p>
            {!["U1", "C5", "J2"].includes(sel.id) && <p><b>Tension :</b> {volt(sel.id)}</p>}
            <table><tbody>
              {Object.keys(PINS[sel.id]).map((k) => { const n = PIN_NET[`${sel.id}.${k}`]; return (
                <tr key={k}><td>{pinName(sel.id, k)}</td><td><span className="sw" style={{ background: netCol(n) }} /><button className="lnk" onClick={() => setSel({ kind: "n", id: n })}>{NET_NAME[n]}</button></td><td>{netV(n)[0]}</td></tr>
              ); })}
            </tbody></table>
            <p><b>Contrôle hors tension :</b> {PARTS[sel.id].test}</p>
            {PARTS[sel.id].eq && <p><b>Équivalent :</b> {PARTS[sel.id].eq}</p>}
          </> : <>
            <h3><span className="sw" style={{ background: netCol(sel.id) }} />{NET_NAME[sel.id]}</h3>
            <p><b>Tension :</b> {netV(sel.id)[0]}</p>
            <p><b>Sens du courant :</b> {NET_DIR[sel.id]}</p>
            <table><tbody>
              {NETS[sel.id].map((p) => { const [c, k] = p.split("."); return (
                <tr key={p}><td><button className="lnk" onClick={() => setSel({ kind: "c", id: c })}>{c}</button></td><td>{PARTS[c].name}</td><td>{pinName(c, k)}</td></tr>
              ); })}
            </tbody></table>
            <p className="mut">{SECONDARY.includes(sel.id) ? "Mesure par rapport à COM, côté isolé."
              : ["L", "ACF", "N"].includes(sel.id) ? "Danger : potentiel du secteur."
              : "Mesure par rapport à la masse primaire. Danger : non isolé du secteur."}</p>
          </>}
        </>}
      </aside>
      </div></div>
      {tip && !(sel?.id === tip.id && sel.kind === tip.kind) && (
        <div ref={tipRef} role="tooltip" className="tip">
          <b>{tip.kind === "c" ? `${tip.id} : ${PARTS[tip.id].name}` : NET_NAME[tip.id]}</b>
          {tip.kind === "c" && <div className="mut">{PARTS[tip.id].val}</div>}
          <div>{tip.kind === "n" ? netV(tip.id)[0] : tip.id === "J2" ? `OUT1 ${netV("OUT1")[0]}, OUT2 ${netV("OUT2")[0]}`
            : tip.id === "U1" ? `REF ${netV("REF")[0]}` : tip.id === "C5" ? `Cathode du TL431 ${netV("LEDK")[0]}` : volt(tip.id)}</div>
        </div>
      )}
      <div className="legend">
        {["0 V", "Basse tension", "Secteur, tensions intermédiaires", "Haute tension"].map((l, i) => <span key={l}><i style={{ borderColor: VCOL[i] }} />{l}</span>)}
        <span><i style={{ borderTopStyle: "dashed" }} />Face dessous</span>
        <span>▶ Sens conventionnel du courant</span><span>◀▶ Alternatif</span>
        <span>Molette ou pincement pour zoomer, glisser pour déplacer, Échap pour fermer la fiche.</span>
      </div>
    </div>
  );
}
