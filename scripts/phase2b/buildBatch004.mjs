/**
 * Builds and validates `content/phase-2b/batch-004.json` (50 unique items):
 * - General Science (30: MS2B-0151..0180):
 *     Physics (8), Chemistry (8), Biology (8), Human Body / Nutrition / Diseases / Everyday Science (6)
 * - English Language Part 1 (20: MS2B-0181..0200):
 *     Grammar & Error Detection (6), Sentence Improvement (4), Fill in the Blanks (5), Idioms & Phrases (5)
 * Target difficulty mix: 3 easy, 32 medium, 15 hard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createPhase2BQuestion } from './common.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'content/phase-2b/batch-004.json');

const items = [];
const push = (spec) => items.push(createPhase2BQuestion({ batchId: 'batch-004', ...spec }));

// ================= GENERAL SCIENCE (30: MS2B-0151..0180) =================
// Physics (8: 151..158)
{
  // Q151 (medium): Thin lens power dioptre: P = +2.5 D -> focal length f = 100 / 2.5 = +40 cm (Convex lens!)
  push({
    seq: 151, subjectPool: 'science', topic: 'physics', subtopic: 'optics_lenses', difficulty: 'medium',
    question_en: 'An eye specialist prescribes a corrective lens of power +2.5 dioptres (D). What is the focal length and nature of this lens?',
    question_hi: 'एक नेत्र विशेषज्ञ +2.5 डायोप्टर (D) क्षमता का चश्मा निर्धारित करता है। इस लेंस की फोकस दूरी और प्रकृति क्या है?',
    correctEn: '+40 cm, Convex (converging) lens', correctHi: '+40 सेमी, उत्तल (अभिसारी) लेंस',
    distractorsEn: ['-40 cm, Concave lens', '+25 cm, Convex lens', '+4 cm, Plano-concave lens'],
    distractorsHi: ['-40 सेमी, अवतल लेंस', '+25 सेमी, उत्तल लेंस', '+4 सेमी, समतल-अवतल लेंस'],
    explanation_en: 'Power P = 1 / f(in metres) = 100 / f(in cm). Hence f = 100 / (+2.5) = +40 cm. Positive focal length denotes a converging convex lens (used for hypermetropia).',
    explanation_hi: 'लेंस की क्षमता P = 100 / f(सेमी में), अतः f = 100 / 2.5 = +40 सेमी। धनात्मक (+) मान अभिसारी उत्तल लेंस को दर्शाता है (दूरदृष्टि दोष हेतु)।',
    formula_en: 'P (Dioptres) = 1 / f(m) = 100 / f(cm)', formula_hi: 'P (डायोप्टर) = 100 / f(सेमी)',
    shortcut_en: 'Plus (+) sign = Convex; 100 ÷ 2.5 = 40 cm.', shortcut_hi: '+ चिह्न = उत्तल; 100 / 2.5 = +40 सेमी।',
    common_mistakes_en: 'Taking 1/2.5 = 0.4 cm instead of converting metres to centimetres (40 cm).', common_mistakes_hi: 'मीटर को सेंटीमीटर में बदले बिना 0.4 सेमी या 4 सेमी चुन लेना।',
  });

  // Q152 (hard): Parallel resistors: 6 Ω, 12 Ω, and 4 Ω connected in parallel -> 1/R = 1/6 + 1/12 + 1/4 = (2 + 1 + 3)/12 = 6/12 = 1/2 => R = 2 Ω!
  push({
    seq: 152, subjectPool: 'science', topic: 'physics', subtopic: 'electricity_circuits', difficulty: 'medium',
    question_en: 'Three resistors of 6 Ω, 12 Ω, and 4 Ω are connected in parallel across a 12 V battery. What is the equivalent resistance and total circuit current?',
    question_hi: '6 Ω, 12 Ω और 4 Ω के तीन प्रतिरोधक 12 V बैटरी के साथ समानांतर क्रम (Parallel) में जुड़े हैं। समतुल्य प्रतिरोध और कुल परिपथ धारा कितनी होगी?',
    correctEn: '2 Ω and 6 A', correctHi: '2 Ω तथा 6 A',
    distractorsEn: ['22 Ω and 0.55 A', '2 Ω and 24 A', '4 Ω and 3 A'], distractorsHi: ['22 Ω तथा 0.55 A', '2 Ω तथा 24 A', '4 Ω तथा 3 A'],
    explanation_en: '1/R_eq = 1/6 + 1/12 + 1/4 = (2 + 1 + 3)/12 = 6/12 = 1/2 ⇒ R_eq = 2 Ω. By Ohm’s Law, total current I = V / R_eq = 12 / 2 = 6 A.',
    explanation_hi: '1/R_eq = 1/6 + 1/12 + 1/4 = 6/12 = 1/2 ⇒ समतुल्य प्रतिरोध R_eq = 2 Ω। ओम के नियम से कुल धारा I = V/R = 12/2 = 6 A।',
    formula_en: 'Parallel: 1/R_eq = Σ(1/R_i); Ohm’s Law: I = V / R_eq', formula_hi: 'समानांतर क्रम: 1/R_eq = Σ(1/R_i); धारा I = V / R_eq',
    shortcut_en: '1/6 + 1/12 + 1/4 = 1/2 ⇒ R = 2 Ω ⇒ I = 12/2 = 6 A.', shortcut_hi: 'R_eq = 2 Ω ⇒ धारा I = 12/2 = 6 A।',
    common_mistakes_en: 'Taking 1/R_eq = 1/2 directly as R_eq = 0.5 Ω (24 A), or adding series 6+12+4 = 22 Ω.', common_mistakes_hi: '1/R का व्युत्क्रम लेना भूलकर R = 0.5 Ω मान लेना।',
  });

  // Q153 (medium): Commercial unit of electrical energy: 1 kilowatt-hour (1 kWh) = 3.6 * 10^6 Joules! Also ask usage cost/energy? Keep crisp SI equivalence: 1 unit (kWh) = 3.6 × 10^6 J!
  push({
    seq: 153, subjectPool: 'science', topic: 'physics', subtopic: 'work_power_energy', difficulty: 'easy',
    question_en: 'One commercial unit of household electrical energy (1 kilowatt-hour) equals how many Joules?',
    question_hi: 'घरेलू विद्युत ऊर्जा की एक वाणिज्यिक इकाई (1 किलोवाट-घंटा) कितने जूल के बराबर होती है?',
    correctEn: '3.6 × 10⁶ J', correctHi: '3.6 × 10⁶ जूल',
    distractorsEn: ['3.6 × 10⁵ J', '1.0 × 10³ J', '3.6 × 10³ J'], distractorsHi: ['3.6 × 10⁵ जूल', '1.0 × 10³ जूल', '3.6 × 10³ जूल'],
    explanation_en: '1 kWh = 1,000 Watts × 3,600 seconds = 1,000 J/s × 3,600 s = 3,600,000 J = 3.6 × 10⁶ Joules.',
    explanation_hi: '1 किलोवाट-घंटा = 1,000 वाट × 3,600 सेकंड = 36,00,000 जूल = 3.6 × 10⁶ जूल।',
    formula_en: '1 kWh = 1000 J/s × 3600 s = 3.6 × 10⁶ J', formula_hi: '1 kWh = 1000 × 3600 = 3.6 × 10⁶ जूल',
    shortcut_en: '10³ × (3.6 × 10³) = 3.6 × 10⁶ J.', shortcut_hi: '10³ × 3600 = 3.6 × 10⁶ जूल।',
    common_mistakes_en: 'Using 60 seconds instead of 3600 seconds per hour.', common_mistakes_hi: 'एक घंटे में 3600 के बजाय 60 सेकंड लेकर घात कम कर देना।',
  });

  // Q154 (hard): Total Internal Reflection optical fibre/mirage + critical angle condition:
  push({
    seq: 154, subjectPool: 'science', topic: 'physics', subtopic: 'optical_phenomena', difficulty: 'medium',
    question_en: 'Modern telecommunications optical fibres transmit light signals over long distances with minimal energy loss primarily utilizing which physical principle?',
    question_hi: 'आधुनिक दूरसंचार ऑप्टिकल फाइबर (Optical Fibre) न्यूनतम ऊर्जा हानि के साथ प्रकाश संकेतों को लंबी दूरी तक मुख्यतः किस भौतिक सिद्धांत पर संचारित करते हैं?',
    correctEn: 'Total Internal Reflection', correctHi: 'पूर्ण आंतरिक परावर्तन (Total Internal Reflection)',
    distractorsEn: ['Diffraction around bends', 'Dispersion into spectral bands', 'Polarization of transverse waves'],
    distractorsHi: ['मोड़ों पर विवर्तन (Diffraction)', 'वर्ण विक्षेपण (Dispersion)', 'अनुप्रस्थ तरंगों का ध्रुवण (Polarization)'],
    explanation_en: 'When light travelling in a higher-index core (glass/plastic) strikes the lower-index cladding boundary at an angle exceeding the critical angle, it undergoes Total Internal Reflection repeatedly down the fibre.',
    explanation_hi: 'जब प्रकाश सघन कोर माध्यम से विरल क्लैडिंग सीमा पर क्रांतिक कोण से अधिक कोण पर टकराता है, तो वह बार-बार पूर्ण आंतरिक परावर्तन द्वारा फाइबर में आगे बढ़ता है।',
    formula_en: 'Conditions for TIR: (1) Denser → Rarer medium; (2) Angle of incidence i > Critical angle θ_c', formula_hi: 'TIR की शर्तें: सघन से विरल माध्यम व आपतन कोण > क्रांतिक कोण',
    shortcut_en: 'Optical fibres, diamonds’ sparkle, and desert mirages all rely on TIR.', shortcut_hi: 'ऑप्टिकल फाइबर और मरीचिका = पूर्ण आंतरिक परावर्तन।',
    common_mistakes_en: 'Confusing TIR with ordinary external mirror reflection or refraction.', common_mistakes_hi: 'सामान्य अपवर्तन या विवर्तन चुन लेना।',
  });

  // Q155 (medium): SI units magnetism: Tesla (Magnetic flux density / Magnetic field B) vs Weber (Magnetic flux)
  push({
    seq: 155, subjectPool: 'science', topic: 'physics', subtopic: 'electromagnetism_units', difficulty: 'medium',
    question_en: 'Which pair correctly matches each physical quantity with its standard SI unit?',
    question_hi: 'निम्नलिखित में से कौन-सा युग्म प्रत्येक भौतिक राशि को उसकी मानक SI इकाई से सही सुमेलित करता है?',
    correctEn: 'Magnetic Flux: Weber; Magnetic Flux Density (Field B): Tesla',
    correctHi: 'चुंबकीय फ्लक्स: वेबर; चुंबकीय क्षेत्र (B): टेस्ला',
    distractorsEn: [
      'Magnetic Flux: Tesla; Magnetic Field B: Gauss',
      'Inductance: Farad; Capacitance: Henry',
      'Electrical Conductance: Ohm; Resistance: Siemens',
    ],
    distractorsHi: [
      'चुंबकीय फ्लक्स: टेस्ला; चुंबकीय क्षेत्र: गॉस',
      'प्रेरकत्व: फैरड; धारिता: हेनरी',
      'विद्युत चालकता: ओम; प्रतिरोध: सीमेंस',
    ],
    explanation_en: 'Magnetic Flux (Φ) is measured in Weber (Wb), while Magnetic Flux Density / Magnetic Field Strength B (= Φ/A) is measured in Tesla (1 T = 1 Wb/m²). Inductance = Henry, Capacitance = Farad, Conductance = Siemens.',
    explanation_hi: 'चुंबकीय फ्लक्स का SI मात्रक वेबर (Wb) और चुंबकीय क्षेत्र/फ्लक्स घनत्व का टेस्ला (Wb/m²) है। प्रेरकत्व=हेनरी, धारिता=फैरड व चालकता=सीमेंस होता है।',
    formula_en: '1 Tesla = 1 Weber / m²; Capacitance = Farad; Inductance = Henry', formula_hi: '1 टेस्ला = 1 वेबर / मी²',
    shortcut_en: 'Tesla = Weber/m².', shortcut_hi: 'फ्लक्स = वेबर; क्षेत्र = टेस्ला।',
    common_mistakes_en: 'Swapping Farad ↔ Henry or Weber ↔ Tesla.', common_mistakes_hi: 'वेबर व टेस्ला या फैरड व हेनरी को आपस में बदल देना।',
  });

  // Q156 (hard): Kepler / Gravitation: Acceleration due to gravity g inside/above Earth vs Escape velocity! At what height above Earth's surface does g drop to 1/4 of surface g?
  // g' = g * (R / (R + h))^2 = g/4 => R/(R+h) = 1/2 => R + h = 2R => h = R (6,400 km)!
  push({
    seq: 156, subjectPool: 'science', topic: 'physics', subtopic: 'gravitation', difficulty: 'hard',
    question_en: 'At what height h above the Earth’s surface (in terms of Earth’s radius R) does acceleration due to gravity decrease to one-fourth (g/4) of its surface value?',
    question_hi: 'पृथ्वी की सतह से किस ऊँचाई h पर (पृथ्वी की त्रिज्या R के पदों में) गुरुत्वीय त्वरण का मान सतह के मान का एक-चौथाई (g/4) रह जाएगा?',
    correctEn: 'h = R', correctHi: 'h = R',
    distractorsEn: ['h = R / 2', 'h = 2R', 'h = 3R'], distractorsHi: ['h = R / 2', 'h = 2R', 'h = 3R'],
    explanation_en: 'Gravity at altitude h obeys g\' = g · [R / (R + h)]². Setting g\' = g/4 gives [R/(R + h)]² = 1/4 ⇒ R/(R + h) = 1/2 ⇒ R + h = 2R ⇒ h = R.',
    explanation_hi: 'ऊँचाई h पर गुरुत्वीय त्वरण g\' = g[R/(R+h)]²। g\' = g/4 रखने पर R/(R+h) = 1/2 ⇒ R + h = 2R ⇒ h = R।',
    formula_en: 'g\' / g = [R / (R + h)]²', formula_hi: 'g\' / g = [R / (R + h)]²',
    shortcut_en: 'Distance from centre doubles (R → 2R) ⇒ height above surface = R.', shortcut_hi: 'केंद्र से दूरी 2R ⇒ सतह से ऊँचाई h = R।',
    common_mistakes_en: 'Answering 2R (which is total distance from Earth’s centre, corresponding to h = 2R giving g/9).', common_mistakes_hi: 'केंद्र से कुल दूरी 2R को ही सतह से ऊँचाई समझ लेना।',
  });

  // Q157 (medium): Buoyancy / Archimedes: Object floats with 3/4 volume submerged in water -> density = 0.75 * 1000 = 750 kg/m³!
  push({
    seq: 157, subjectPool: 'science', topic: 'physics', subtopic: 'fluid_mechanics', difficulty: 'hard',
    question_en: 'A wooden block floats in pure water (density 1,000 kg/m³) with 75% of its total volume submerged beneath the surface. What is the density of the wooden block?',
    question_hi: 'एक लकड़ी का गुटका शुद्ध जल (घनत्व 1,000 किग्रा/मी³) में अपने कुल आयतन का 75% भाग जल में डुबोकर तैरता है। इस लकड़ी के गुटके का घनत्व क्या है?',
    correctEn: '750 kg/m³', correctHi: '750 किग्रा/मी³',
    distractorsEn: ['250 kg/m³', '800 kg/m³', '1,250 kg/m³'], distractorsHi: ['250 किग्रा/मी³', '800 किग्रा/मी³', '1,250 किग्रा/मी³'],
    explanation_en: 'For a floating body at equilibrium, Weight = Buoyant force: ρ_body · V · g = ρ_liquid · V_sub · g ⇒ ρ_body = ρ_water × (V_sub / V) = 1,000 × 0.75 = 750 kg/m³.',
    explanation_hi: 'आर्किमिडीज के तैरने के सिद्धांत से, वस्तु का घनत्व / द्रव का घनत्व = डूबा आयतन / कुल आयतन। अतः ρ = 1,000 × 0.75 = 750 किग्रा/मी³।',
    formula_en: 'Fraction submerged = ρ_object / ρ_fluid', formula_hi: 'डूबा हुआ भाग = वस्तु का घनत्व / द्रव का घनत्व',
    shortcut_en: '75% submerged ⇒ density = 75% of 1000 = 750 kg/m³.', shortcut_hi: '75% डूबा = 1000 का 75% = 750 किग्रा/मी³।',
    common_mistakes_en: 'Using visible 25% above water to answer 250 kg/m³.', common_mistakes_hi: 'ऊपर निकले 25% भाग से 250 किग्रा/मी³ उत्तर चुनना।',
  });

  // Q158 (medium): Nuclear Fusion vs Fission / Sun energy & moderator in fission reactor:
  push({
    seq: 158, subjectPool: 'science', topic: 'physics', subtopic: 'nuclear_physics', difficulty: 'medium',
    question_en: 'In a pressurized heavy-water nuclear fission reactor, what dual role does Heavy Water (D₂O) primarily serve alongside cooling?',
    question_hi: 'दाबयुक्त भारी जल परमाणु विखंडन रिएक्टर (PHWR) में भारी जल (D₂O) शीतलन के अतिरिक्त मुख्यतः किस भूमिका का निर्वहन करता है?',
    correctEn: 'Moderator (slows down fast neutrons to thermal energies)',
    correctHi: 'मंदक / मॉडरेटर (तीव्र न्यूट्रॉनों की गति धीमी करना)',
    distractorsEn: [
      'Control rod (completely absorbs neutrons to halt chain reaction)',
      'Nuclear fuel fissile isotope source directly',
      'Superconducting magnetic plasma confinement medium',
    ],
    distractorsHi: [
      'नियंत्रक छड़ (अतिरिक्त न्यूट्रॉन सोखकर अभिक्रिया रोकना)',
      'प्रत्यक्ष विखंडनीय ईंधन स्रोत',
      'सुपरकंडक्टिंग प्लाज्मा संधारण माध्यम',
    ],
    explanation_en: 'Heavy water (Deuterium oxide, D₂O) acts as a neutron moderator—elastic collisions with deuterium nuclei slow fast fission neutrons down to thermal speeds without absorbing many neutrons (unlike Boron/Cadmium control rods which absorb excess neutrons).',
    explanation_hi: 'भारी जल (D₂O) विखंडन से निकले तीव्र न्यूट्रॉनों की गति को धीमा करके (तापीय न्यूट्रॉन बनाकर) श्रृंखला अभिक्रिया बनाए रखता है; बोरॉन/कैडमियम नियंत्रक छड़ें न्यूट्रॉन अवशोषित करती हैं।',
    formula_en: 'Moderators (D₂O, Graphite) slow neutrons; Control rods (Cd, B) absorb neutrons.', formula_hi: 'मंदक = D₂O, ग्रेफाइट (गति कम); नियंत्रक = कैडमियम, बोरॉन (अवशोषण)',
    shortcut_en: 'D₂O = Moderator; Boron/Cadmium = Control rods.', shortcut_hi: 'भारी जल = मंदक (Moderator)।',
    common_mistakes_en: 'Confusing Moderator (D₂O/Graphite) with Control Rod absorbers (Cadmium/Boron).', common_mistakes_hi: 'मंदक (मॉडरेटर) और नियंत्रक छड़ों (कैडमियम/बोरॉन) के कार्य मिला देना।',
  });
}

// Chemistry (8: 159..166)
{
  // Q159 (medium): Bleaching powder chemical formula and synthesis reaction (Ca(OH)2 + Cl2 -> CaOCl2 + H2O)
  push({
    seq: 159, subjectPool: 'science', topic: 'chemistry', subtopic: 'acids_bases_salts', difficulty: 'medium',
    question_en: 'Dry slaked lime Ca(OH)₂ reacts with chlorine gas to manufacture Bleaching Powder. What is the chemical formula and chemical name of Bleaching Powder?',
    question_hi: 'शुष्क बुझा चूना Ca(OH)₂ क्लोरीन गैस से अभिक्रिया कर विरंजक चूर्ण (Bleaching Powder) बनाता है। विरंजक चूर्ण का रासायनिक सूत्र व नाम क्या है?',
    correctEn: 'CaOCl₂ (Calcium oxychloride)', correctHi: 'CaOCl₂ (कैल्शियम ऑक्सीक्लोराइड)',
    distractorsEn: ['NaHCO₃ (Sodium bicarbonate)', 'CaSO₄·½H₂O (Calcium sulphate hemihydrate)', 'Na₂CO₃·10H₂O (Washing soda)'],
    distractorsHi: ['NaHCO₃ (सोडियम बाइकार्बोनेट)', 'CaSO₄·½H₂O (प्लास्टर ऑफ पेरिस)', 'Na₂CO₃·10H₂O (धावन सोडा)'],
    explanation_en: 'Ca(OH)₂ + Cl₂ → CaOCl₂ + H₂O. Bleaching powder is Calcium oxychloride (CaOCl₂). (NaHCO₃ = Baking soda; CaSO₄·½H₂O = Plaster of Paris; Na₂CO₃·10H₂O = Washing soda).',
    explanation_hi: 'Ca(OH)₂ + Cl₂ → CaOCl₂ + H₂O। विरंजक चूर्ण कैल्शियम ऑक्सीक्लोराइड (CaOCl₂) है। NaHCO₃ बेकिंग सोडा व CaSO₄·½H₂O प्लास्टर ऑफ पेरिस है।',
    formula_en: 'Ca(OH)₂ + Cl₂ → CaOCl₂ + H₂O', formula_hi: 'Ca(OH)₂ + Cl₂ → CaOCl₂ + H₂O',
    shortcut_en: 'Bleaching powder = CaOCl₂; Baking soda = NaHCO₃.', shortcut_hi: 'विरंजक चूर्ण = CaOCl₂।',
    common_mistakes_en: 'Confusing slaked lime Ca(OH)₂ reactant or CaSO₄·½H₂O (Plaster of Paris) with CaOCl₂.', common_mistakes_hi: 'प्लास्टर ऑफ पेरिस या बुझे चूने का सूत्र चुन लेना।',
  });

  // Q160 (medium): Aqua regia composition: 3 parts conc. HCl + 1 part conc. HNO3 dissolves noble metals like Gold & Platinum!
  push({
    seq: 160, subjectPool: 'science', topic: 'chemistry', subtopic: 'metals_reactivity', difficulty: 'medium',
    question_en: 'Aqua Regia ("royal water"), a freshly prepared fuming mixture capable of dissolving noble metals like gold and platinum, combines concentrated HCl and concentrated HNO₃ in what exact molar/volume ratio?',
    question_hi: 'अम्लराज (Aqua Regia), जो सोना और प्लैटिनम जैसी उत्कृष्ट धातुओं को घोलने में सक्षम है, सांद्र हाइड्रोक्लोरिक अम्ल (HCl) और सांद्र नाइट्रिक अम्ल (HNO₃) को किस अनुपात में मिलाकर बनाया जाता है?',
    correctEn: '3 : 1 (3 parts conc. HCl : 1 part conc. HNO₃)', correctHi: '3 : 1 (3 भाग सांद्र HCl : 1 भाग सांद्र HNO₃)',
    distractorsEn: ['1 : 3 (1 part conc. HCl : 3 parts conc. HNO₃)', '2 : 1 (2 parts conc. H₂SO₄ : 1 part HNO₃)', '1 : 1 (equal volumes of HCl and H₂SO₄)'],
    distractorsHi: ['1 : 3 (1 भाग HCl : 3 भाग HNO₃)', '2 : 1 (2 भाग H₂SO₄ : 1 भाग HNO₃)', '1 : 1 (HCl व H₂SO₄ का समान अनुपात)'],
    explanation_en: 'Aqua Regia is prepared freshly by mixing concentrated Hydrochloric acid (HCl) and concentrated Nitric acid (HNO₃) in the 3 : 1 ratio. Nascent chlorine and nitrosyl chloride (NOCl) oxidize gold into soluble chloroaurate ions.',
    explanation_hi: 'अम्लराज (Aqua Regia) ताजे बने 3 भाग सांद्र HCl और 1 भाग सांद्र HNO₃ का मिश्रण है, जो सोने व प्लैटिनम को घोल देता है।',
    formula_en: 'Aqua Regia = 3 HCl : 1 HNO₃', formula_hi: 'अम्लराज = 3 HCl : 1 HNO₃',
    shortcut_en: 'HCl has 3 letters → 3 parts HCl + 1 part HNO₃.', shortcut_hi: '3 भाग HCl + 1 भाग HNO₃ (3:1)।',
    common_mistakes_en: 'Reversing the ratio as 1 : 3 (1 HCl : 3 HNO₃).', common_mistakes_hi: 'अनुपात को उल्टा कर 1 : 3 (1 HCl : 3 HNO₃) चुन लेना।',
  });

  // Q161 (medium): Galvanization protective zinc sacrificial coating & Solder/Bronze alloys: Wait let's ask Haber process ammonia catalyst & promoter!
  // N2 + 3H2 <-> 2NH3: Finely divided Iron (Fe) catalyst + Molybdenum (Mo) promoter (at ~450°C, 200 atm)!
  push({
    seq: 161, subjectPool: 'science', topic: 'chemistry', subtopic: 'industrial_chemistry', difficulty: 'hard',
    question_en: 'In the industrial Haber–Bosch synthesis of ammonia (N₂ + 3H₂ ⇌ 2NH₃), which substance is traditionally used as the primary catalyst (often promoted by molybdenum / potassium oxide)?',
    question_hi: 'औद्योगिक हैबर-बॉश विधि द्वारा अमोनिया निर्माण (N₂ + 3H₂ ⇌ 2NH₃) में मुख्य उत्प्रेरक (Catalyst) के रूप में प्रायः किसका उपयोग किया जाता है?',
    correctEn: 'Finely divided Iron (Fe)', correctHi: 'सूक्ष्म विभाजित लौह चूर्ण (Iron)',
    distractorsEn: ['Vanadium pentoxide (V₂O₅)', 'Finely divided Nickel (Ni)', 'Platinum–Rhodium gauze'],
    distractorsHi: ['वैनेडियम पेंटाऑक्साइड (V₂O₅)', 'सूक्ष्म विभाजित निकेल (Ni)', 'प्लैटिनम-रोडियम जाली'],
    explanation_en: 'Haber process uses finely divided Iron (Fe) catalyst with Molybdenum (Mo) as promoter at ~450°C and ~200 atm. (V₂O₅ catalyzes the Contact process for H₂SO₄; Nickel catalyzes hydrogenation of vegetable oils; Pt–Rh catalyzes Ostwald nitric acid synthesis.)',
    explanation_hi: 'हैबर विधि में लोहा (Fe) मुख्य उत्प्रेरक तथा मॉलिब्डेनम (Mo) वर्धक होता है। V₂O₅ सल्फ्यूरिक अम्ल (संपर्क विधि) में तथा निकेल वनस्पति तेल के हाइड्रोजनीकरण में प्रयुक्त होता है।',
    formula_en: 'Haber (NH₃): Fe (+ Mo); Contact (H₂SO₄): V₂O₅; Hydrogenation: Ni', formula_hi: 'हैबर: Fe (+Mo); संपर्क विधि: V₂O₅; हाइड्रोजनीकरण: Ni',
    shortcut_en: 'Fe makes NH₃; Ni makes saturated fats; V₂O₅ makes H₂SO₄.', shortcut_hi: 'अमोनिया (हैबर विधि) = लोहा (Fe)।',
    common_mistakes_en: 'Picking Nickel (hydrogenation) or V₂O₅ (Contact process).', common_mistakes_hi: 'हाइड्रोजनीकरण वाले निकेल या संपर्क विधि वाले V₂O₅ से भ्रमित होना।',
  });

  // Q162 (easy): Vinegar acid / Formic acid ant sting / Tartaric tamarind -> Acetic acid (Ethanoic acid, CH3COOH)
  push({
    seq: 162, subjectPool: 'science', topic: 'chemistry', subtopic: 'organic_acids', difficulty: 'easy',
    question_en: 'Red ant stings and nettle leaf hairs inject which organic acid that causes sharp burning pain on skin?',
    question_hi: 'लाल चींटी के डंक और बिच्छू बूटी (नेटल) के रोमों से त्वचा में कौन-सा कार्बनिक अम्ल प्रवेश करता है जिससे तेज जलन होती है?',
    correctEn: 'Methanoic (Formic) acid', correctHi: 'मेथेनॉइक (फॉर्मिक) अम्ल',
    distractorsEn: ['Oxalic acid', 'Citric acid', 'Tartaric acid'], distractorsHi: ['ऑक्सालिक अम्ल', 'सिट्रिक अम्ल', 'टार्टरिक अम्ल'],
    explanation_en: 'Ant stings and nettle leaves contain Methanoic acid (Formic acid, HCOOH). Baking soda (mild base NaHCO₃) neutralizes the sting. Oxalic acid occurs in tomatoes/spinach; Tartaric acid in tamarind.',
    explanation_hi: 'चींटी के डंक व नेटल पत्तियों में मेथेनॉइक (फॉर्मिक) अम्ल (HCOOH) होता है। टमाटर में ऑक्सालिक अम्ल और इमली में टार्टरिक अम्ल पाया जाता है।',
    formula_en: 'Formic / Methanoic acid = HCOOH (named from Latin formica = ant)', formula_hi: 'फॉर्मिक अम्ल (HCOOH) — चींटी डंक',
    shortcut_en: 'Latin "formica" (ant) → Formic acid.', shortcut_hi: 'चींटी का डंक = फॉर्मिक/मेथेनॉइक अम्ल।',
    common_mistakes_en: 'Mixing Acetic acid (vinegar) or Tartaric acid with Formic acid.', common_mistakes_hi: 'एसिटिक अम्ल (सिरका) या ऑक्सालिक अम्ल चुन लेना।',
  });

  // Q163 (hard): Isotopes vs Isobars vs Isotones: Atomic number 6 mass 14 (C-14) and Atomic number 7 mass 14 (N-14) have same Mass Number (A=14) -> Isobars!
  push({
    seq: 163, subjectPool: 'science', topic: 'chemistry', subtopic: 'atomic_structure', difficulty: 'hard',
    question_en: 'Carbon-14 (₆C¹⁴) and Nitrogen-14 (₇N¹⁴) possess different atomic numbers but identical mass number (14). What are such nuclides classified as?',
    question_hi: 'कार्बन-14 (₆C¹⁴) और नाइट्रोजन-14 (₇N¹⁴) के परमाणु क्रमांक भिन्न हैं किंतु द्रव्यमान संख्या समान (14) है। ऐसे न्यूक्लाइड क्या कहलाते हैं?',
    correctEn: 'Isobars', correctHi: 'समभारिक (Isobars)',
    distractorsEn: ['Isotopes', 'Isotones', 'Allotropes'], distractorsHi: ['समस्थानिक (Isotopes)', 'समन्यूट्रॉनिक (Isotones)', 'अपररूप (Allotropes)'],
    explanation_en: 'Isobars have the same Mass Number (A = protons + neutrons) but different Atomic Numbers (Z). Isotopes share the same Z; Isotones share the same neutron count (A − Z).',
    explanation_hi: 'समभारिक (Isobars) वे परमाणु हैं जिनकी द्रव्यमान संख्या (भार) समान किंतु परमाणु क्रमांक भिन्न होते हैं। समस्थानिक में परमाणु क्रमांक Z समान होता है।',
    formula_en: 'Isobars: Same A (Weight), Diff Z | Isotopes: Same Z (Place) | Isotones: Same Neutrons', formula_hi: 'समभारिक: समान A; समस्थानिक: समान Z; समन्यूट्रॉनिक: समान N',
    shortcut_en: 'Bar = pressure/weight (same mass A) ⇒ Isobars.', shortcut_hi: '"भार" समान = समभारिक (Isobars)।',
    common_mistakes_en: 'Calling Carbon-14 and Nitrogen-14 isotopes (whereas Carbon-12 and Carbon-14 are isotopes).', common_mistakes_hi: 'समस्थानिक (Isotopes) और समभारिक (Isobars) में भ्रम होना।',
  });

  // Q164 (medium): Permanent vs Temporary hardness of water + Calgon/Washing Soda removal:
  push({
    seq: 164, subjectPool: 'science', topic: 'chemistry', subtopic: 'water_hardness', difficulty: 'medium',
    question_en: 'Temporary hardness of groundwater, removable by simple boiling, is caused primarily by dissolved:',
    question_hi: 'भूजल की अस्थायी कठोरता, जिसे केवल उबालकर दूर किया जा सकता है, मुख्यतः किसके घुले होने के कारण होती है?',
    correctEn: 'Bicarbonates of Calcium and Magnesium',
    correctHi: 'कैल्शियम और मैग्नीशियम के बाइकार्बोनेट',
    distractorsEn: [
      'Chlorides and Sulphates of Calcium and Magnesium',
      'Nitrates of Sodium and Potassium',
      'Carbonates of Ammonium and Lithium',
    ],
    distractorsHi: [
      'कैल्शियम और मैग्नीशियम के क्लोराइड एवं सल्फेट',
      'सोडियम व पोटैशियम के नाइट्रेट',
      'अमोनियम व लिथियम के कार्बोनेट',
    ],
    explanation_en: 'Temporary hardness arises from soluble Ca(HCO₃)₂ and Mg(HCO₃)₂; boiling precipitates insoluble carbonates/hydroxides. Permanent hardness results from dissolved chlorides and sulphates of Ca²⁺ and Mg²⁺ (not removed by boiling).',
    explanation_hi: 'जल की अस्थायी कठोरता Ca और Mg के हाइड्रोजनकार्बोनेट (बाइकार्बोनेट) के कारण होती है, जो उबालने पर अवक्षेपित हो जाते हैं। क्लोराइड व सल्फेट से स्थायी कठोरता होती है।',
    formula_en: 'Temporary = Ca/Mg Bicarbonates (boilable); Permanent = Ca/Mg Chlorides & Sulphates', formula_hi: 'अस्थायी = बाइकार्बोनेट; स्थायी = क्लोराइड व सल्फेट',
    shortcut_en: 'Bicarbonates decompose on heating ⇒ Temporary hardness.', shortcut_hi: 'उबालने से हटने वाली = बाइकार्बोनेट कठोरता।',
    common_mistakes_en: 'Confusing Chlorides/Sulphates (permanent) with Bicarbonates (temporary).', common_mistakes_hi: 'क्लोराइड/सल्फेट (स्थायी) को अस्थायी कठोरता समझ लेना।',
  });

  // Q165 (medium): Noble gas / Fluorine electronegativity / Periodic table trends -> Electron affinity / Electronegativity highest element:
  push({
    seq: 165, subjectPool: 'science', topic: 'chemistry', subtopic: 'periodic_trends', difficulty: 'medium',
    question_en: 'Which chemical element in the modern periodic table exhibits the highest electronegativity on the Pauling scale?',
    question_hi: 'आधुनिक आवर्त सारणी में पॉलिंग पैमाने पर किस रासायनिक तत्व की विद्युत-ऋणात्मकता (Electronegativity) सर्वाधिक होती है?',
    correctEn: 'Fluorine (F)', correctHi: 'फ्लोरीन (F)',
    distractorsEn: ['Chlorine (Cl)', 'Oxygen (O)', 'Helium (He)'], distractorsHi: ['क्लोरीन (Cl)', 'ऑक्सीजन (O)', 'हीलियम (He)'],
    explanation_en: 'Fluorine (Z = 9, Pauling χ = 3.98) has the highest electronegativity due to small atomic radius and strong nuclear pull for one valence electron. (Note: Chlorine has slightly higher electron gain enthalpy magnitude than Fluorine.)',
    explanation_hi: 'छोटे परमाणु आकार और प्रबल नाभिकीय आकर्षण के कारण फ्लोरीन (F, मान 3.98) सर्वाधिक विद्युत-ऋणात्मक तत्व है। (क्लोरीन की इलेक्ट्रॉन लब्धि एंथैल्पी अधिक होती है।)',
    formula_en: 'Electronegativity order: F (3.98) > O (3.44) > Cl (3.16) ≈ N (3.04)', formula_hi: 'विद्युत-ऋणात्मकता क्रम: F > O > Cl ≈ N',
    shortcut_en: 'FON rule: F > O > N top electronegative elements.', shortcut_hi: 'F सर्वाधिक विद्युत-ऋणात्मक तत्व है।',
    common_mistakes_en: 'Confusing Electronegativity (Fluorine) with Electron Gain Enthalpy (Chlorine).', common_mistakes_hi: 'इलेक्ट्रॉन बंधुता (क्लोरीन) और विद्युत-ऋणात्मकता (फ्लोरीन) में भ्रम होना।',
  });

  // Q166 (hard): Galvanization vs Amalgam vs Stainless Steel alloy constituents: Stainless steel owes corrosion resistance to Chromium (and Nickel):
  push({
    seq: 166, subjectPool: 'science', topic: 'chemistry', subtopic: 'alloys_corrosion', difficulty: 'medium',
    question_en: 'Iron is alloyed primarily with which metallic element (typically ≥10.5% by mass, often along with Nickel) to create corrosion-resistant Stainless Steel?',
    question_hi: 'संक्षारण-रोधी स्टेनलेस स्टील (Stainless Steel) बनाने के लिए लोहे (और कार्बन) के साथ मुख्यतः किस मिश्रधातु तत्व (कम से कम ~10.5%) को मिलाया जाता है?',
    correctEn: 'Chromium', correctHi: 'क्रोमियम',
    distractorsEn: ['Zinc', 'Tin', 'Tungsten'], distractorsHi: ['जस्ता (Zinc)', 'टिन (Tin)', 'टंगस्टन'],
    explanation_en: 'Chromium forms a passive, self-healing microscopic chromium oxide surface layer that prevents rusting in Stainless Steel (Fe + Cr + Ni + tiny C). Galvanization coats Zinc superficially; Brass alloys Cu+Zn.',
    explanation_hi: 'स्टेनलेस स्टील (लोहा + क्रोमियम + निकेल + कार्बन) में क्रोमियम एक अदृश्य ऑक्साइड परत बनाकर लोहे को जंग लगने से बचाता है। जस्ते (Zn) का उपयोग गैल्वनीकरण में होता है।',
    formula_en: 'Stainless Steel = Fe + Cr + Ni (+ C); Galvanization = Zn coating on Fe', formula_hi: 'स्टेनलेस स्टील = Fe + Cr + Ni; गैल्वनीकरण = जस्ता लेपन',
    shortcut_en: 'Cr (Chromium) creates Stainless Steel.', shortcut_hi: 'जंगरोधक स्टील के लिए क्रोमियम आवश्यक है।',
    common_mistakes_en: 'Confusing Stainless Steel alloy (Chromium) with Galvanization (Zinc).', common_mistakes_hi: 'स्टेनलेस स्टील के क्रोमियम को गैल्वनीकरण वाले जस्ते से बदल देना।',
  });
}

// Biology (8: 167..174)
{
  // Q167 (medium): Cell organelles - ATP Mitochondria + semi-autonomous DNA/ribosomes:
  push({
    seq: 167, subjectPool: 'science', topic: 'biology', subtopic: 'cell_biology', difficulty: 'medium',
    question_en: 'Besides the nucleus, which pair of organelles in eukaryotic plant cells contains its own circular DNA and 70S ribosomes (capable of synthesizing some of their own proteins)?',
    question_hi: 'यूकैरियोटिक पादप कोशिकाओं में केंद्रक के अतिरिक्त किन दो कोशिकांगों में अपना स्वयं का DNA और राइबोसोम पाया जाता है?',
    correctEn: 'Mitochondria and Plastids (Chloroplasts)',
    correctHi: 'माइटोकॉन्ड्रिया और लवक (क्लोरोप्लास्ट)',
    distractorsEn: [
      'Golgi apparatus and Lysosomes',
      'Endoplasmic reticulum and Peroxisomes',
      'Centrioles and Vacuoles',
    ],
    distractorsHi: [
      'गॉल्जीकाय और लाइसोसोम',
      'अंतःप्रद्रव्यी जालिका और परॉक्सिसोम',
      'तारककाय और रसधानी (Vacuole)',
    ],
    explanation_en: 'Mitochondria and Plastids (including chloroplasts) are semi-autonomous organelles possessing their own circular DNA and 70S ribosomes (endosymbiotic origin). Animal cells lack plastids and hold extra-nuclear DNA solely in mitochondria.',
    explanation_hi: 'माइटोकॉन्ड्रिया और क्लोरोप्लास्ट अर्ध-स्वायत्त कोशिकांग हैं जिनमें केंद्रक के बाहर स्वयं का वृत्ताकार DNA व 70S राइबोसोम पाया जाता है।',
    formula_en: 'Semi-autonomous DNA organelles in plants = Mitochondria + Plastids', formula_hi: 'अतिरिक्त DNA वाले कोशिकांग = माइटोकॉन्ड्रिया + लवक',
    shortcut_en: 'Energy organelles (Mitochondria + Chloroplast) retain own DNA.', shortcut_hi: 'माइटोकॉन्ड्रिया और प्लास्टिड में स्वयं का DNA होता है।',
    common_mistakes_en: 'Picking Ribosomes themselves (which contain rRNA + protein, not DNA).', common_mistakes_hi: 'राइबोसोम या गॉल्जीकाय को DNA युक्त समझ लेना।',
  });

  // Q168 (medium): Plant vascular transport: Xylem (water/minerals unidirectionally) vs Phloem (sucrose/food bidirectionally)
  push({
    seq: 168, subjectPool: 'science', topic: 'biology', subtopic: 'plant_physiology', difficulty: 'easy',
    question_en: 'In vascular plants, which specialized living tissue performs bidirectional translocation of photosynthesized food (sucrose) from leaves to roots and growing shoots?',
    question_hi: 'संवहनी पौधों में कौन-सा विशिष्ट जीवित ऊतक पत्तियों से जड़ों और वर्धी भागों तक प्रकाश-संश्लेषित भोजन (सुक्रोज़) का द्वि-दिशात्मक परिवहन करता है?',
    correctEn: 'Phloem (sieve tubes & companion cells)',
    correctHi: 'फ्लोएम (चालनी नलिकाएँ व सहकोशिकाएँ)',
    distractorsEn: ['Xylem (tracheids & vessels)', 'Sclerenchyma', 'Collenchyma'],
    distractorsHi: ['जाइलम (वाहिकाएँ)', 'दृढ़ोतक (Sclerenchyma)', 'स्थूलकोणोतक (Collenchyma)'],
    explanation_en: 'Phloem translocates organic nutrients (mainly sucrose) bidirectionally via sieve-tube elements assisted by companion cells. Xylem conducts water and dissolved minerals unidirectionally upward from roots.',
    explanation_hi: 'फ्लोएम पत्तियों में बने भोजन का पौधे के सभी भागों (ऊपर व नीचे) में परिवहन करता है, जबकि जाइलम जड़ों से जल व खनिजों को केवल ऊपर की ओर ले जाता है।',
    formula_en: 'Xylem = Water/Minerals (one-way ↑); Phloem = Food/Sucrose (two-way ↕)', formula_hi: 'जाइलम = जल (एकदिशीय); फ्लोएम = भोजन (द्विदिशीय)',
    shortcut_en: '"Ph" in Phloem ≈ "F" in Food; "Xy" / Xylem carries Water upward.', shortcut_hi: 'फ्लोएम = फूड (भोजन); जाइलम = जल।',
    common_mistakes_en: 'Confusing Xylem (mostly dead water conduits) with Phloem (living food translocation).', common_mistakes_hi: 'जल परिवहन वाले जाइलम और भोजन परिवहन वाले फ्लोएम को बदल देना।',
  });

  // Q169 (hard): Islets of Langerhans beta cells secrete Insulin vs alpha cells Glucagon! Wait: Blood sugar lowering hormone vs Diabetes mellitus:
  push({
    seq: 169, subjectPool: 'science', topic: 'biology', subtopic: 'endocrine_system', difficulty: 'medium',
    question_en: 'Which hormone secreted specifically by the Beta cells of the Pancreatic Islets of Langerhans lowers blood glucose levels by promoting cellular glucose uptake and glycogenesis?',
    question_hi: 'अग्न्याशय के लैंगरहैंस द्वीपों की बीटा (Beta) कोशिकाओं द्वारा स्रावित कौन-सा हार्मोन कोशिकाओं में ग्लूकोज़ अवशोषण बढ़ाकर रक्त शर्करा स्तर को कम करता है?',
    correctEn: 'Insulin', correctHi: 'इंसुलिन',
    distractorsEn: ['Glucagon', 'Thyroxine', 'Adrenaline'], distractorsHi: ['ग्लूकागॉन', 'थायरॉक्सिन', 'एड्रेनालाईन'],
    explanation_en: 'Pancreatic β-cells secrete Insulin to lower blood sugar (promoting liver/muscle glycogen storage); α-cells secrete Glucagon to raise blood sugar during fasting. Insulin deficiency/resistance leads to Diabetes mellitus.',
    explanation_hi: 'बीटा कोशिकाएँ इंसुलिन स्रावित करती हैं जो अतिरिक्त ग्लूकोज़ को ग्लाइकोजन में बदलकर रक्त शर्करा घटाता है। अल्फा कोशिकाएँ ग्लूकागॉन बनाती हैं।',
    formula_en: 'Pancreas: β-cells → Insulin (↓ Glucose); α-cells → Glucagon (↑ Glucose)', formula_hi: 'β-कोशिका → इंसुलिन (शर्करा घटाए); α-कोशिका → ग्लूकागॉन (शर्करा बढ़ाए)',
    shortcut_en: 'Beta → Insulin (deficiency causes Diabetes mellitus).', shortcut_hi: 'बीटा कोशिका = इंसुलिन।',
    common_mistakes_en: 'Confusing Beta-cell Insulin with Alpha-cell Glucagon.', common_mistakes_hi: 'ग्लूकागॉन (अल्फा कोशिका) को चुन लेना।',
  });

  // Q170 (medium): Universal RBC donor (O-negative) vs Universal plasma donor (AB): Focus clearly on Universal Red Blood Cell Donor & Antibodies:
  push({
    seq: 170, subjectPool: 'science', topic: 'biology', subtopic: 'circulatory_blood', difficulty: 'medium',
    question_en: 'Why are individuals with blood group O (specifically O-negative) termed "universal red blood cell donors" in emergency transfusions?',
    question_hi: 'आपातकालीन रक्ताधान में O-निगेटिव रक्त समूह वाले व्यक्तियों को "सार्वभौमिक लाल रक्त कोशिका दाता" (Universal RBC Donor) क्यों कहा जाता है?',
    correctEn: 'Their red blood cells carry neither A, B, nor Rh antigens to trigger recipient antibodies',
    correctHi: 'उनकी लाल रक्त कोशिकाओं की सतह पर न तो A/B और न ही Rh प्रतिजन (Antigen) होते हैं',
    distractorsEn: [
      'Their RBCs carry both A and B surface antigens and all Rh proteins',
      'Their blood plasma lacks anti-A and anti-B antibodies completely',
      'Their white blood cells neutralize foreign antibodies immediately',
    ],
    distractorsHi: [
      'उनकी RBC पर A, B व Rh सभी प्रतिजन उपस्थित होते हैं',
      'उनके प्लाज्मा में कोई प्रतिरक्षी (Antibody) नहीं होता',
      'उनकी श्वेत रक्त कोशिकाएँ विदेशी एंटीबॉडी को नष्ट कर देती हैं',
    ],
    explanation_en: 'Group O-negative packed RBCs lack surface A, B, and Rh(D) antigens, preventing agglutination by recipient plasma antibodies. Conversely, AB-positive individuals lack plasma anti-A/B antibodies and act as universal RBC recipients.',
    explanation_hi: 'O-निगेटिव RBC पर A, B व Rh प्रतिजन (Antigens) अनुपस्थित रहते हैं, इसलिए प्राप्तकर्ता के एंटीबॉडी उनसे प्रतिक्रिया नहीं करते। (AB+ सार्वभौमिक प्राप्तकर्ता होता है।)',
    formula_en: 'O⁻ RBC = Zero surface antigens (Universal Donor); AB⁺ = Zero plasma antibodies (Universal Recipient)', formula_hi: 'O⁻: कोई एंटीजन नहीं (दाता); AB⁺: कोई एंटीबॉडी नहीं (ग्राही)',
    shortcut_en: 'Antigen-free RBCs (O⁻) can enter any host safely.', shortcut_hi: 'O⁻ RBC पर A/B/Rh एंटीजन नहीं होते।',
    common_mistakes_en: 'Confusing RBC antigens with plasma antibodies (O blood plasma actually HAS anti-A & anti-B).', common_mistakes_hi: 'प्लाज्मा एंटीबॉडी न होने का गुण AB का है, इसे O मान लेना।',
  });

  // Q171 (hard): Mitosis vs Meiosis: Reductional division (2n -> n gametes, crossing over in Prophase I):
  push({
    seq: 171, subjectPool: 'science', topic: 'biology', subtopic: 'cell_division', difficulty: 'hard',
    question_en: 'During human gamete formation, which cell division process reduces the chromosome count from diploid (2n = 46) to haploid (n = 23) and enables genetic recombination via crossing over in Pachytene?',
    question_hi: 'मानव युग्मक निर्माण के दौरान कौन-सी कोशिका विभाजन प्रक्रिया गुणसूत्र संख्या को द्विगुणित (46) से अगुणित (23) कर देती है और पैकीटीन चरण में जीन विनिमय (Crossing Over) करती है?',
    correctEn: 'Meiosis (Meiosis I)', correctHi: 'अर्धसूत्री विभाजन (Meiosis)',
    distractorsEn: ['Mitosis (Equational division)', 'Amitosis', 'Binary fission'], distractorsHi: ['समसूत्री विभाजन (Mitosis)', 'असूत्री विभाजन', 'द्वि-विभाजन'],
    explanation_en: 'Meiosis consists of Meiosis I (reductional division: 2n → n with crossing over at Pachytene of Prophase I) followed by Meiosis II, yielding 4 genetically varied haploid gametes. Mitosis keeps 2n → 2n identical somatic copies.',
    explanation_hi: 'अर्धसूत्री विभाजन (Meiosis) में प्रथम विभाजन (Meiosis I) से गुणसूत्र आधे (46 → 23) हो जाते हैं व पैकीटीन अवस्था में क्रॉसिंग ओवर से आनुवंशिक विविधता आती है।',
    formula_en: 'Meiosis: 1 diploid (2n) → 4 haploid (n) gametes; Mitosis: 1 (2n) → 2 identical (2n)', formula_hi: 'अर्धसूत्री (2n → n); समसूत्री (2n → 2n)',
    shortcut_en: 'Halving chromosomes (46→23) + Crossing Over = Meiosis.', shortcut_hi: 'आधे गुणसूत्र + जीन विनिमय = अर्धसूत्री विभाजन।',
    common_mistakes_en: 'Selecting Mitosis (which produces identical diploid somatic cells).', common_mistakes_hi: 'कायिक कोशिकाओं के समसूत्री विभाजन को चुन लेना।',
  });

  // Q172 (medium): Nitrogen fixation in leguminous root nodules: Rhizobium symbiotic bacteria
  push({
    seq: 172, subjectPool: 'science', topic: 'biology', subtopic: 'microbiology_symbiosis', difficulty: 'medium',
    question_en: 'Which symbiotic nitrogen-fixing bacterium colonizes root nodules of leguminous plants (such as peas, gram, and soybean) using oxygen-scavenging leghaemoglobin?',
    question_hi: 'मटर, चना व सोयाबीन जैसे दलहनी पौधों की जड़ ग्रंथियों (Root Nodules) में सहजीवी रूप से नाइट्रोजन स्थिरीकरण करने वाला जीवाणु कौन-सा है?',
    correctEn: 'Rhizobium', correctHi: 'राइजोबियम (Rhizobium)',
    distractorsEn: ['Clostridium tetani', 'Lactobacillus', 'Plasmodium vivax'], distractorsHi: ['क्लोस्ट्रीडियम टिटेनी', 'लैक्टोबैसिलस', 'प्लाज्मोडियम वाइवैक्स'],
    explanation_en: 'Rhizobium forms mutualistic nodules in legume roots converting atmospheric N₂ to ammonia via nitrogenase (protected by pink leghaemoglobin). Azotobacter and Clostridium are free-living nitrogen fixers; Lactobacillus curdles milk.',
    explanation_hi: 'राइजोबियम जीवाणु दलहनी फसलों की जड़ों की गाँठों में सहजीवी रहकर वायुमंडलीय N₂ को अमोनिया/नाइट्रेट में बदलता है।',
    formula_en: 'Legume root nodules = Rhizobium + pink Leghaemoglobin + Nitrogenase enzyme', formula_hi: 'दलहन जड़ ग्रंथि = राइजोबियम',
    shortcut_en: 'Rhizo (root) + bium = root-nodule symbiont.', shortcut_hi: 'दलहन जड़ = राइजोबियम।',
    common_mistakes_en: 'Confusing Lactobacillus (curd fermentation) or protozoan Plasmodium with nitrogen fixers.', common_mistakes_hi: 'लैक्टोबैसिलस चुन लेना।',
  });

  // Q173 (hard): Blood clotting cascade (Platelets -> Thromboplastin -> Prothrombin -> Thrombin + Ca²⁺ + Vitamin K -> Fibrinogen -> Fibrin):
  push({
    seq: 173, subjectPool: 'science', topic: 'biology', subtopic: 'human_body', difficulty: 'hard',
    question_en: 'During blood coagulation following an injury, which soluble plasma protein is converted by the enzyme Thrombin into insoluble mesh-forming threads to trap blood cells?',
    question_hi: 'चोट लगने पर रक्त का थक्का बनते समय, थ्रॉम्बिन (Thrombin) एंजाइम किस घुलनशील प्लाज्मा प्रोटीन को अघुलनशील रेशेदार जाल में परिवर्तित करता है?',
    correctEn: 'Fibrinogen (converted into Fibrin)', correctHi: 'फाइब्रिनोजेन (जो फाइब्रिन में बदलता है)',
    distractorsEn: ['Haemoglobin (converted into Bilirubin)', 'Albumin (converted into Globulin)', 'Caseinogen (converted into Casein)'],
    distractorsHi: ['हीमोग्लोबिन', 'एल्ब्यूमिन', 'कैसीनोजेन'],
    explanation_en: 'Thrombin cleaves soluble plasma Fibrinogen into insoluble Fibrin threads that weave a clot over the wound (assisted by Ca²⁺ ions and Vitamin K-dependent hepatic synthesis of prothrombin). Caseinogen converts during milk digestion/curdling.',
    explanation_hi: 'थ्रॉम्बिन घुलनशील फाइब्रिनोजेन प्रोटीन को अघुलनशील फाइब्रिन तंतुओं में बदलता है, जो रक्त कोशिकाओं को रोककर थक्का बनाते हैं। (विटामिन K व कैल्शियम आयन आवश्यक होते हैं।)',
    formula_en: 'Prothrombin → Thrombin; Fibrinogen (soluble) → Fibrin (clot mesh)', formula_hi: 'फाइब्रिनोजेन → फाइब्रिन (थक्का जाल)',
    shortcut_en: 'Fibrinogen ends in "-gen" (inactive precursor) → Fibrin threads.', shortcut_hi: 'फाइब्रिनोजेन → फाइब्रिन तंतु।',
    common_mistakes_en: 'Mixing Casein (milk protein) or Haemoglobin with plasma Fibrinogen.', common_mistakes_hi: 'दूध प्रोटीन कैसीनोजेन या एल्ब्यूमिन चुन लेना।',
  });

  // Q174 (medium): Nephron & Filtration: Which part of the human kidney performs ultrafiltration of blood plasma under glomerular hydrostatic pressure? Bowman's capsule / Glomerulus!
  push({
    seq: 174, subjectPool: 'science', topic: 'biology', subtopic: 'human_body', difficulty: 'medium',
    question_en: 'What is the basic structural and functional filtration unit of the human kidney responsible for removing nitrogenous waste (urea) via glomerular ultrafiltration?',
    question_hi: 'मानव वृक्क (Kidney) की वह मूल संरचनात्मक और कार्यात्मक निस्यंदन इकाई कौन-सी है जो यूरिया जैसे नाइट्रोजनी अपशिष्ट को रक्त से छानती है?',
    correctEn: 'Nephron', correctHi: 'नेफ्रॉन (वृक्काणु)',
    distractorsEn: ['Neuron', 'Alveolus', 'Hepatocyte'], distractorsHi: ['न्यूरॉन (तंत्रिका कोशिका)', 'कूपिका (Alveolus)', 'हिपैटोसाइट (यकृत कोशिका)'],
    explanation_en: 'Each human kidney contains roughly 1 million Nephrons (renal corpuscle = glomerulus + Bowman’s capsule, plus renal tubules). Neuron belongs to the nervous system; Alveolus is the gas-exchange sac in lungs; Hepatocyte is a liver cell.',
    explanation_hi: 'प्रत्येक मानव गुर्दे में लगभग 10 लाख नेफ्रॉन (वृक्काणु) होते हैं जो परा-निस्यंदन द्वारा मूत्र निर्माण करते हैं। न्यूरॉन तंत्रिका तंत्र व कूपिका फेफड़ों की इकाई है।',
    formula_en: 'Kidney unit = Nephron; Nervous unit = Neuron; Lung unit = Alveolus', formula_hi: 'वृक्क = नेफ्रॉन; तंत्रिका = न्यूरॉन; फेफड़े = कूपिका',
    shortcut_en: '"Nephro-" (Greek nephros = kidney) → Nephron.', shortcut_hi: 'नेफ्रोलॉजी = वृक्क विज्ञान ⇒ इकाई नेफ्रॉन।',
    common_mistakes_en: 'Confusing similar-sounding "Neuron" (nervous system) with "Nephron".', common_mistakes_hi: 'मिलते-जुलते नाम न्यूरॉन और नेफ्रॉन में भ्रम होना।',
  });
}

// Human Body, Nutrition, Diseases & Everyday Science (6: 175..180 — mapped cleanly to biology/chemistry/physics with exact subtopics!)
{
  // Q175 (medium): Nutrition & Deficiency Diseases: Beriberi (B1) / Pellagra (B3) / Rickets (D) -> Vitamin K blood clotting + Fat-soluble A,D,E,K vs Water-soluble B,C!
  push({
    seq: 175, subjectPool: 'science', topic: 'biology', subtopic: 'nutrition', difficulty: 'medium',
    question_en: 'Which group correctly identifies ONLY water-soluble vitamins that are not stored significantly in human adipose tissue and must be replenished regularly in the diet?',
    question_hi: 'निम्नलिखित में से कौन-सा समूह केवल जल-घुलनशील (Water-soluble) विटामिनों को दर्शाता है, जो शरीर में अधिक संचित नहीं होते?',
    correctEn: 'Vitamin B-complex and Vitamin C',
    correctHi: 'विटामिन B-समूह और विटामिन C',
    distractorsEn: [
      'Vitamin A and Vitamin D',
      'Vitamin E and Vitamin K',
      'Vitamin B12 and Vitamin D',
    ],
    distractorsHi: [
      'विटामिन A और विटामिन D',
      'विटामिन E और विटामिन K',
      'विटामिन B12 और विटामिन D',
    ],
    explanation_en: 'Vitamins B-complex and C are water-soluble (excess is excreted in urine), whereas Vitamins A, D, E, and K are fat-soluble and stored in liver/adipose tissues.',
    explanation_hi: 'विटामिन B-कॉम्प्लेक्स और विटामिन C जल में घुलनशील हैं। इसके विपरीत विटामिन A, D, E और K वसा में घुलनशील होते हैं।',
    formula_en: 'Water-soluble = B, C; Fat-soluble = K, E, D, A ("KEDA")', formula_hi: 'जल-घुलनशील = B, C; वसा-घुलनशील = A, D, E, K',
    shortcut_en: 'Remember "KEDA" is fat-soluble ⇒ B and C are water-soluble.', shortcut_hi: 'K, E, D, A वसा-घुलनशील ⇒ B व C जल-घुलनशील।',
    common_mistakes_en: 'Pairing B12 with fat-soluble Vitamin D (though B12 is stored in liver longer than other B-vitamins, it remains water-soluble while D is fat-soluble).', common_mistakes_hi: 'विटामिन D को जल-घुलनशील समूह में चुन लेना।',
  });

  // Q176 (medium): Vector-borne & Bacterial vs Viral diseases: Tuberculosis bacterium vs Kala-azar Leishmania protozoa vs Dengue virus Aedes mosquito!
  push({
    seq: 176, subjectPool: 'science', topic: 'biology', subtopic: 'diseases', difficulty: 'medium',
    question_en: 'Kala-azar (Visceral Leishmaniasis) is transmitted to humans by the bite of infected female sandflies and is caused by which type of pathogen?',
    question_hi: 'काला-जार (Kala-azar) रोग संक्रमित मादा बालू मक्खी (Sandfly) के काटने से फैलता है और यह किस प्रकार के रोगाणु के कारण होता है?',
    correctEn: 'Protozoan parasite (Leishmania donovani)',
    correctHi: 'प्रोटोज़ोआ परजीवी (लीशमैनिया डोनोवानी)',
    distractorsEn: [
      'Rod-shaped bacterium (Mycobacterium)',
      'RNA flavivirus (Flaviviridae)',
      'Parasitic roundworm (Wuchereria bancrofti)',
    ],
    distractorsHi: [
      'जीवाणु (माइकोबैक्टीरियम)',
      'आरएनए विषाणु (फ्लैविवायरस)',
      'गोलकृमि (वुचेरेरिया बैंक्रोफ्टी)',
    ],
    explanation_en: 'Kala-azar is caused by the protozoan Leishmania donovani transmitted by Phlebotomus sandflies. (Malaria = Plasmodium protozoan/Anopheles mosquito; Dengue = virus/Aedes mosquito; Lymphatic Filariasis = Wuchereria helminth/Culex mosquito.)',
    explanation_hi: 'काला-जार प्रोटोज़ोआ परजीवी लीशमैनिया डोनोवानी से होता है जिसका वाहक बालू मक्खी (Sandfly) है। मलेरिया भी प्रोटोज़ोआ (प्लाज्मोडियम) से होता है; फाइलेरिया कृमि से होता है।',
    formula_en: 'Kala-azar = Leishmania (Protozoa) via Sandfly', formula_hi: 'काला-जार = प्रोटोज़ोआ (बालू मक्खी)',
    shortcut_en: 'Sandfly → Leishmania (Protozoa).', shortcut_hi: 'काला-जार = लीशमैनिया प्रोटोज़ोआ।',
    common_mistakes_en: 'Classifying Kala-azar as bacterial or viral.', common_mistakes_hi: 'काला-जार को जीवाणु या विषाणु जनित रोग समझ लेना।',
  });

  // Q177 (medium): Eye refraction defect Myopia correction -> Concave (diverging) lens because image forms BEFORE retina!
  push({
    seq: 177, subjectPool: 'science', topic: 'physics', subtopic: 'human_body', difficulty: 'medium',
    question_en: 'In Myopia (near-sightedness), light from distant objects focuses in front of the retina. Which spectacle lens is prescribed to diverge incoming rays back onto the retina?',
    question_hi: 'निकट दृष्टि दोष (Myopia) में दूर की वस्तु का प्रतिबिंब रेटिना के सामने (आगे) बन जाता है। इसे ठीक करने के लिए किस लेंस का उपयोग किया जाता है?',
    correctEn: 'Concave (diverging) lens', correctHi: 'अवतल (अपसारी) लेंस',
    distractorsEn: ['Convex (converging) lens', 'Bifocal convex cylinder only', 'Simple plane glass'], distractorsHi: ['उत्तल (अभिसारी) लेंस', 'केवल बेलनाकार उत्तल लेंस', 'समतल काँच'],
    explanation_en: 'In myopia, eyeball elongation or excessive lens curvature converges distant rays prematurely before the retina; a Concave (diverging, negative power) lens diverges rays so they focus cleanly on the retina. Hypermetropia uses a Convex lens; Astigmatism uses cylindrical lenses.',
    explanation_hi: 'निकट दृष्टि दोष में लेंस की क्षमता बढ़ जाती है व प्रतिबिंब रेटिना से पहले बनता है; इसे फैलाने के लिए अवतल (Concave) लेंस लगाया जाता है। दूरदृष्टि दोष में उत्तल लेंस लगता है।',
    formula_en: 'Myopia = Concave lens (−); Hypermetropia = Convex lens (+); Astigmatism = Cylindrical lens', formula_hi: 'निकट दृष्टि = अवतल लेंस; दूर दृष्टि = उत्तल लेंस; अबिंदुकता = बेलनाकार लेंस',
    shortcut_en: 'Myopia (Nearsighted) = Negative/Concave lens.', shortcut_hi: 'निकट दृष्टि (Myopia) → अवतल लेंस।',
    common_mistakes_en: 'Mixing Myopia (near clear, far blurry → Concave) with Hypermetropia (far clear, near blurry → Convex).', common_mistakes_hi: 'निकट व दूर दृष्टि दोष के लेंसों को आपस में बदल देना।',
  });

  // Q178 (easy): LPG leakage odorant everyday science: Ethyl Mercaptan (Ethanethiol, C2H5SH) added to odourless butane/propane!
  push({
    seq: 178, subjectPool: 'science', topic: 'chemistry', subtopic: 'everyday_science', difficulty: 'easy',
    question_en: 'Domestic Liquefied Petroleum Gas (LPG, composed mainly of odourless propane and butane) is mixed with a trace amount of which pungent sulphur compound to make gas leaks easily detectable?',
    question_hi: 'घरेलू LPG (मुख्यतः गंधहीन प्रोपेन व ब्यूटेन) के रिसाव का तुरंत पता लगाने के लिए उसमें किस तीक्ष्ण गंध वाले सल्फर यौगिक की अल्प मात्रा मिलाई जाती है?',
    correctEn: 'Ethyl mercaptan (Ethanethiol)', correctHi: 'एथिल मरकैप्टन (एथेनथायोल)',
    distractorsEn: ['Carbon monoxide', 'Methyl isocyanate', 'Chlorofluorocarbon'], distractorsHi: ['कार्बन मोनोऑक्साइड', 'मिथाइल आइसोसाइनेट', 'क्लोरोफ्लोरोकार्बन'],
    explanation_en: 'Propane and butane are naturally odourless, so Ethyl mercaptan (C₂H₅SH) is added as an odorant giving the unmistakable warning smell during leaks.',
    explanation_hi: 'प्रोपेन व ब्यूटेन प्राकृतिक रूप से गंधहीन होते हैं; रिसाव की पहचान हेतु उनमें तीव्र गंध वाला एथिल मरकैप्टन (C₂H₅SH) मिलाया जाता है।',
    formula_en: 'LPG main gases = Butane + Propane; Odorant = Ethyl mercaptan (C₂H₅SH)', formula_hi: 'LPG गंध कारक = एथिल मरकैप्टन',
    shortcut_en: 'Mercaptan = leak odorant in LPG.', shortcut_hi: 'एथिल मरकैप्टन = LPG गंध यौगिक।',
    common_mistakes_en: 'Confusing harmless odorant Ethyl mercaptan with toxic MIC (Methyl isocyanate).', common_mistakes_hi: 'विषैली गैस मिथाइल आइसोसाइनेट से भ्रमित होना।',
  });

  // Q179 (medium): Everyday Science & Refrigeration/Pressure cooker boiling point: Why does food cook faster in a pressure cooker?
  push({
    seq: 179, subjectPool: 'science', topic: 'physics', subtopic: 'everyday_science', difficulty: 'medium',
    question_en: 'Why does food cook significantly faster inside a sealed pressure cooker than in an open vessel at atmospheric pressure?',
    question_hi: 'खुले बर्तन की तुलना में बंद प्रेशर कुकर में भोजन काफी तेजी से क्यों पक जाता है?',
    correctEn: 'Trapped steam raises internal pressure, increasing water’s boiling point above 100°C',
    correctHi: 'बंद भाप से आंतरिक दाब बढ़ जाता है, जिससे जल का क्वथनांक 100°C से ऊपर चला जाता है',
    distractorsEn: [
      'Increased pressure lowers water’s boiling point below 80°C',
      'Latent heat of vaporization drops to zero at high pressure',
      'Trapped air reacts chemically with starches to tenderize food faster',
    ],
    distractorsHi: [
      'बढ़ा हुआ दाब जल के क्वथनांक को 80°C से नीचे गिरा देता है',
      'उच्च दाब पर वाष्पन की गुप्त ऊष्मा शून्य हो जाती है',
      'बंद वायु भोजन के स्टार्च से रासायनिक अभिक्रिया करती है',
    ],
    explanation_en: 'Liquid boils when vapour pressure equals ambient pressure. Inside a sealed cooker, steam increases pressure (~2 atm), raising water’s boiling point to ~120°C so heat transfers much faster to food.',
    explanation_hi: 'प्रेशर कुकर में भाप बाहर न निकलने से दाब बढ़ता है; उच्च दाब पर जल का क्वथनांक ~120°C हो जाता है जिससे भोजन अधिक तापमान पर शीघ्र पकता है।',
    formula_en: 'Higher external Pressure ↑ ⇒ Higher Boiling Point ↑', formula_hi: 'उच्च दाब ↑ ⇒ उच्च क्वथनांक ↑',
    shortcut_en: 'Pressure ↑ ⇒ Boiling point ↑ (opposite happens on high mountains).', shortcut_hi: 'दाब बढ़ने से क्वथनांक बढ़ता है।',
    common_mistakes_en: 'Thinking higher pressure lowers the boiling point.', common_mistakes_hi: 'उच्च दाब से क्वथनांक घटने वाला विपरीत कथन चुन लेना।',
  });

  // Q180 (hard): Vaccine & Immunity / ELISA / Widal diagnostic tests in everyday medical science:
  push({
    seq: 180, subjectPool: 'science', topic: 'biology', subtopic: 'diseases', difficulty: 'hard',
    question_en: 'The standard Widal agglutination blood test is clinically performed to assist in diagnosing which bacterial infectious disease?',
    question_hi: 'मानक "विडाल परीक्षण" (Widal Test) चिकित्सीय रूप से किस जीवाणु जनित संक्रामक रोग के निदान हेतु किया जाता है?',
    correctEn: 'Typhoid fever (caused by Salmonella Typhi)',
    correctHi: 'टाइफाइड / मियादी बुखार (साल्मोनेला टाइफी)',
    distractorsEn: [
      'Tuberculosis (caused by Mycobacterium tuberculosis)',
      'Cholera (caused by Vibrio cholerae)',
      'Dengue fever (caused by Flavivirus)',
    ],
    distractorsHi: [
      'क्षय रोग (तपेदिक)',
      'हैजा (कॉलरा)',
      'डेंगू बुखार',
    ],
    explanation_en: 'The Widal test detects serum agglutinating antibodies against O and H antigens of Salmonella enterica serotype Typhi (Typhoid fever). Tuberculosis uses Mantoux / sputum AFB / CBNAAT; AIDS screening uses ELISA/Western blot.',
    explanation_hi: 'विडाल परीक्षण साल्मोनेला टाइफी (टाइफाइड बुखार) के O और H प्रतिजनों के विरुद्ध एंटीबॉडी की पहचान करता है। तपेदिक के लिए मैन्टॉक्स व एड्स के लिए एलिसा (ELISA) परीक्षण होता है।',
    formula_en: 'Widal = Typhoid; Mantoux = TB; ELISA = HIV/Antibodies', formula_hi: 'विडाल = टाइफाइड; मैन्टॉक्स = तपेदिक; एलिसा = HIV/एंटीबॉडी',
    shortcut_en: 'Widal → Typhoid (Salmonella Typhi).', shortcut_hi: 'विडाल टेस्ट = टाइफाइड।',
    common_mistakes_en: 'Confusing Widal (Typhoid) with Mantoux (TB) or ELISA (HIV).', common_mistakes_hi: 'विडाल को तपेदिक (मैन्टॉक्स) या एड्स (ELISA) से मिला देना।',
  });
}

// ================= ENGLISH LANGUAGE PART 1 (20: MS2B-0181..0200) =================
// Strict Purity Note: question_hi keeps only neutral Hindi exam instruction (NEVER translates tested English phrases/answers!).
// Grammar & Error Detection (6: 181..186)
{
  push({
    seq: 181, subjectPool: 'english', topic: 'grammar_error', subtopic: 'subject_verb_agreement', difficulty: 'medium',
    question_en: 'Identify the grammatically erroneous segment:\n"Neither the project manager / (A) nor the senior engineers / (B) was informed about / (C) the revised deadline. / (D) No error"',
    question_hi: 'नीचे दिए गए अंग्रेज़ी वाक्य के किस भाग में व्याकरणिक त्रुटि है?\n"Neither the project manager / (A) nor the senior engineers / (B) was informed about / (C) the revised deadline. / (D) No error"',
    correctEn: '(C) was informed about', correctHi: '(C) was informed about',
    distractorsEn: ['(A) Neither the project manager', '(B) nor the senior engineers', '(D) No error'],
    distractorsHi: ['(A) Neither the project manager', '(B) nor the senior engineers', '(D) No error'],
    explanation_en: 'Under the proximity rule for correlative conjunctions ("Neither... nor", "Either... or"), the verb agrees with the nearer subject ("the senior engineers", plural), so "was informed" must be replaced with "were informed".',
    explanation_hi: '"Neither... nor" से जुड़े वाक्यों में क्रिया नजदीकी कर्ता (the senior engineers — बहुवचन) के अनुसार आती है, अतः "was" के स्थान पर "were" प्रयुक्त होगा।',
    formula_en: 'Neither S₁ nor S₂ (plural) + plural verb ("were")', formula_hi: 'नजदीकी कर्ता के वचन के अनुसार क्रिया लगाएँ।',
    shortcut_en: 'Closer subject "engineers" (plural) rejects "was".', shortcut_hi: 'नजदीकी कर्ता "engineers" बहुवचन है, अतः "were" आएगा।',
    common_mistakes_en: 'Agreeing the verb with the first noun "manager" (singular) instead of the nearer noun "engineers".', common_mistakes_hi: 'पहले कर्ता "manager" के अनुसार "was" को सही मान लेना।',
  });

  push({
    seq: 182, subjectPool: 'english', topic: 'grammar_error', subtopic: 'inversion_conjunctions', difficulty: 'hard',
    question_en: 'Spot the grammatical error in the sentence:\n"Scarcely had the train / (A) left the station / (B) than the heavy downpour / (C) flooded the tracks. / (D) No error"',
    question_hi: 'दिए गए अंग्रेज़ी वाक्य में त्रुटिपूर्ण भाग चुनिए:\n"Scarcely had the train / (A) left the station / (B) than the heavy downpour / (C) flooded the tracks. / (D) No error"',
    correctEn: '(C) than the heavy downpour', correctHi: '(C) than the heavy downpour',
    distractorsEn: ['(A) Scarcely had the train', '(B) left the station', '(D) No error'],
    distractorsHi: ['(A) Scarcely had the train', '(B) left the station', '(D) No error'],
    explanation_en: 'Negative adverbs "Hardly" and "Scarcely" always pair with the conjunction "when" (or "before"), never "than". Thus "than the heavy downpour" must become "when the heavy downpour". ("No sooner" pairs with "than".)',
    explanation_hi: '"Hardly" या "Scarcely" के साथ सदैव "when" का प्रयोग होता है, "than" का नहीं ("No sooner" के साथ "than" आता है)। अतः (C) में "when" होना चाहिए।',
    formula_en: 'Hardly/Scarcely + had + S + V3 ... WHEN ... | No sooner + had/did ... THAN ...', formula_hi: 'Hardly/Scarcely ... when | No sooner ... than',
    shortcut_en: 'Scarcely → when (NOT than).', shortcut_hi: 'Scarcely के साथ "than" की जगह "when" आएगा।',
    common_mistakes_en: 'Accepting "than" by mixing the rule for "No sooner... than".', common_mistakes_hi: '"No sooner... than" के नियम से भ्रमित होकर (D) No error चुन लेना।',
  });

  push({
    seq: 183, subjectPool: 'english', topic: 'grammar_error', subtopic: 'conditionals', difficulty: 'hard',
    question_en: 'Identify the error segment:\n"Had she applied / (A) for the scholarship before Monday, / (B) she would receive / (C) the merit grant easily. / (D) No error"',
    question_hi: 'अंग्रेज़ी वाक्य में व्याकरण की दृष्टि से अशुद्ध भाग पहचानिए:\n"Had she applied / (A) for the scholarship before Monday, / (B) she would receive / (C) the merit grant easily. / (D) No error"',
    correctEn: '(C) she would receive', correctHi: '(C) she would receive',
    distractorsEn: ['(A) Had she applied', '(B) for the scholarship before Monday,', '(D) No error'],
    distractorsHi: ['(A) Had she applied', '(B) for the scholarship before Monday,', '(D) No error'],
    explanation_en: 'Inverted third conditional "Had she applied..." (= "If she had applied...") requires the result clause to take "would have + V3": replace "she would receive" with "she would have received".',
    explanation_hi: 'Third Conditional ("Had she applied...") के परिणाम उपवाक्य में "would + V1" के स्थान पर "would have + V3" ("she would have received") का प्रयोग होता है।',
    formula_en: 'Type-3 Conditional: Had + S + V3, S + would have + V3', formula_hi: 'Had + S + V3 ... S + would have + V3',
    shortcut_en: 'Had + V3 calls for "would have + V3".', shortcut_hi: 'Had applied के साथ "would have received" आएगा।',
    common_mistakes_en: 'Mixing Type-2 ("would + V1") with a past-perfect Type-3 condition ("Had + V3").', common_mistakes_hi: 'Type-2 व Type-3 शर्तीय वाक्यों की संरचना मिला देना।',
  });

  push({
    seq: 184, subjectPool: 'english', topic: 'grammar_error', subtopic: 'prepositions', difficulty: 'medium',
    question_en: 'Find the grammatical error in the sentence:\n"Despite of working relentlessly / (A) for twelve consecutive hours, / (B) the artisan refused to / (C) compromise on quality. / (D) No error"',
    question_hi: 'दिए गए अंग्रेज़ी वाक्य का त्रुटिपूर्ण अंश चुनिए:\n"Despite of working relentlessly / (A) for twelve consecutive hours, / (B) the artisan refused to / (C) compromise on quality. / (D) No error"',
    correctEn: '(A) Despite of working relentlessly', correctHi: '(A) Despite of working relentlessly',
    distractorsEn: ['(B) for twelve consecutive hours,', '(C) the artisan refused to', '(D) No error'],
    distractorsHi: ['(B) for twelve consecutive hours,', '(C) the artisan refused to', '(D) No error'],
    explanation_en: '"Despite" itself carries the meaning of "in spite of" and NEVER takes the preposition "of" after it. Remove "of" ("Despite working relentlessly...") or write "In spite of working...".',
    explanation_hi: '"Despite" के बाद कभी भी "of" नहीं लगता (या तो केवल "Despite" लिखें या "In spite of")। अतः भाग (A) त्रुटिपूर्ण है।',
    formula_en: 'In spite of = Despite (no "of" after Despite)', formula_hi: 'Despite = In spite of (Despite के साथ of वर्जित है)',
    shortcut_en: 'Delete redundant "of" after Despite.', shortcut_hi: 'Despite के साथ "of" गलत है।',
    common_mistakes_en: 'Accepting "despite of" because "in spite of" is idiomatic.', common_mistakes_hi: '"In spite of" के समान "Despite of" को सही समझ लेना।',
  });

  push({
    seq: 185, subjectPool: 'english', topic: 'grammar_error', subtopic: 'number_noun_agreement', difficulty: 'medium',
    question_en: 'Choose the segment containing a grammatical error:\n"The number of applicants / (A) appearing for the preliminary exam / (B) have risen sharply / (C) this academic cycle. / (D) No error"',
    question_hi: 'अंग्रेज़ी वाक्य में अशुद्ध भाग पहचानिए:\n"The number of applicants / (A) appearing for the preliminary exam / (B) have risen sharply / (C) this academic cycle. / (D) No error"',
    correctEn: '(C) have risen sharply', correctHi: '(C) have risen sharply',
    distractorsEn: ['(A) The number of applicants', '(B) appearing for the preliminary exam', '(D) No error'],
    distractorsHi: ['(A) The number of applicants', '(B) appearing for the preliminary exam', '(D) No error'],
    explanation_en: '"The number of + plural noun" denotes a single count/figure and takes a singular verb ("has risen sharply"). By contrast, "A number of + plural noun" means "several" and takes a plural verb.',
    explanation_hi: '"The number of + बहुवचन संज्ञा" के साथ सदैव एकवचन क्रिया ("has risen") आती है ("A number of" के साथ बहुवचन)। अतः (C) में "has" होगा।',
    formula_en: 'The number of + N(pl) + Verb(singular); A number of + N(pl) + Verb(plural)', formula_hi: 'The number of → एकवचन क्रिया; A number of → बहुवचन क्रिया',
    shortcut_en: '"The number" = single metric ⇒ "has".', shortcut_hi: '"The number" एकवचन है ⇒ "has" आएगा।',
    common_mistakes_en: 'Matching "have" to the adjacent plural noun "applicants" rather than head noun "The number".', common_mistakes_hi: 'समीपस्थ "applicants" को देख कर बहुवचन क्रिया मान लेना।',
  });

  push({
    seq: 186, subjectPool: 'english', topic: 'grammar_error', subtopic: 'comparative_prepositions', difficulty: 'medium',
    question_en: 'Identify the error in the following sentence:\n"Senior executives generally prefer / (A) long-term capital stability / (B) than volatile short-term / (C) speculative gains. / (D) No error"',
    question_hi: 'निम्नलिखित अंग्रेज़ी वाक्य में अशुद्ध खंड बताइए:\n"Senior executives generally prefer / (A) long-term capital stability / (B) than volatile short-term / (C) speculative gains. / (D) No error"',
    correctEn: '(B) than volatile short-term', correctHi: '(B) than volatile short-term',
    distractorsEn: ['(A) Senior executives generally prefer', '(C) speculative gains.', '(D) No error'],
    distractorsHi: ['(A) Senior executives generally prefer', '(C) speculative gains.', '(D) No error'],
    explanation_en: 'Latinate adjectives/verbs of preference ("prefer", "preferable", "senior", "junior", "superior", "inferior") take "to" between two nouns/gerunds, never "than": replace "than" with "to".',
    explanation_hi: '"Prefer", "senior", "junior", "superior" आदि के साथ तुलना के लिए "than" नहीं बल्कि "to" का प्रयोग होता है। अतः (B) में "than" के स्थान पर "to" होगा।',
    formula_en: 'prefer / senior / junior / superior + to (not "than")', formula_hi: 'prefer + संज्ञा + to + संज्ञा',
    shortcut_en: 'Prefer Noun A TO Noun B.', shortcut_hi: 'prefer के साथ "to" आता है, "than" नहीं।',
    common_mistakes_en: 'Thinking comparison with "prefer" permits "than" between nouns.', common_mistakes_hi: 'तुलना देखकर "than" को सही मान लेना।',
  });
}

// Sentence Improvement (4: 187..190)
{
  push({
    seq: 187, subjectPool: 'english', topic: 'grammar_error', subtopic: 'sentence_improvement', difficulty: 'medium',
    question_en: 'Improve the bracketed phrase if needed:\n"It is high time the municipal department [repaired] the leaking water pipelines."',
    question_hi: 'कोष्ठक में दिए गए वाक्यांश को सुधारने के लिए उपयुक्त विकल्प चुनिए:\n"It is high time the municipal department [repaired] the leaking water pipelines."',
    correctEn: 'No improvement required', correctHi: 'No improvement required',
    distractorsEn: ['repairs', 'has repaired', 'will repair'], distractorsHi: ['repairs', 'has repaired', 'will repair'],
    explanation_en: 'Expressions like "It is time", "It is high time", and "It is about time" followed by a subject always take the past subjunctive / V2 form ("repaired") to express overdue action.',
    explanation_hi: '"It is time" या "It is high time + Subject" के बाद सदैव क्रिया का दूसरा रूप (V2 — यहाँ "repaired") आता है। अतः दिया गया वाक्य बिल्कुल शुद्ध है।',
    formula_en: 'It is high time + Subject + V2 (Simple Past)', formula_hi: 'It is high time + Subject + V2',
    shortcut_en: '"It is high time + subject" takes V2 cleanly.', shortcut_hi: 'Subject के बाद V2 (repaired) सही है।',
    common_mistakes_en: 'Changing V2 "repaired" to present "repairs" because of "It is".', common_mistakes_hi: 'प्रारंभ में "It is" देखकर वर्तमान काल "repairs" चुन लेना।',
  });

  push({
    seq: 188, subjectPool: 'english', topic: 'grammar_error', subtopic: 'sentence_improvement', difficulty: 'medium',
    question_en: 'Select the best replacement for the bracketed portion:\n"Ten years have passed [since my uncle has returned] from overseas."',
    question_hi: 'कोष्ठक वाले भाग का शुद्ध विकल्प चुनिए:\n"Ten years have passed [since my uncle has returned] from overseas."',
    correctEn: 'since my uncle returned', correctHi: 'since my uncle returned',
    distractorsEn: ['since my uncle returns', 'from my uncle returned', 'since my uncle had been returning'],
    distractorsHi: ['since my uncle returns', 'from my uncle returned', 'since my uncle had been returning'],
    explanation_en: 'In time constructions "[Duration] + Present Perfect (have passed) + since + [Past event clause]", the clause after "since" marks a completed past point and uses Simple Past V2 ("returned"), not Present Perfect.',
    explanation_hi: 'जब "since" के पहले Present Perfect ("have passed") हो, तो "since" के बाद वाले उपवाक्य में भूतकाल का निश्चित बिंदु दिखाने हेतु Simple Past (V2 — "returned") प्रयुक्त होता है।',
    formula_en: 'Present Perfect + since + Simple Past (V2)', formula_hi: 'Present Perfect + since + Simple Past (V2)',
    shortcut_en: 'Point in past after "since" takes V2 ("returned").', shortcut_hi: 'Since के बाद Simple Past ("returned") आएगा।',
    common_mistakes_en: 'Retaining "has returned" thinking both clauses need Present Perfect.', common_mistakes_hi: 'दोनों तरफ Present Perfect ही सही समझ लेना।',
  });

  push({
    seq: 189, subjectPool: 'english', topic: 'grammar_error', subtopic: 'sentence_improvement', difficulty: 'hard',
    question_en: 'Choose the correct improvement for the bracketed segment:\n"Not only did the audit uncover clerical errors, [but also revealed] systemic policy gaps."',
    question_hi: 'कोष्ठक में दिए गए भाग हेतु व्याकरणिक रूप से शुद्ध सुधार चुनिए:\n"Not only did the audit uncover clerical errors, [but also revealed] systemic policy gaps."',
    correctEn: 'but it also revealed', correctHi: 'but it also revealed',
    distractorsEn: ['but also did reveal', 'yet revealed also', 'but also revealing'],
    distractorsHi: ['but also did reveal', 'yet revealed also', 'but also revealing'],
    explanation_en: 'Notice "Not only did the audit uncover..." starts an inverted full clause with auxiliary "did"; maintaining parallel clause structure after "but" requires a matching subject ("but it also revealed" or "but also" after placing "not only" right before verb "uncovered"). Among the options, only "but it also revealed" forms a grammatically complete parallel clause.',
    explanation_hi: 'यहाँ "Not only did the audit uncover..." एक पूर्ण उपवाक्य है, अतः समानांतरता के लिए "but" के बाद कर्ता सहित पूर्ण उपवाक्य ("but it also revealed") आवश्यक है।',
    formula_en: 'Maintain grammatical parallelism across "Not only ... but also ..." clauses.', formula_hi: '"Not only ... but also" के दोनों भागों में समानांतर उपवाक्य संरचना बनाए रखें।',
    shortcut_en: '"Not only did S + V..." pairs cleanly with complete clause "but it also + V...".', shortcut_hi: '"but it also revealed" पूर्ण समानांतर उपवाक्य बनाता है।',
    common_mistakes_en: 'Leaving out the subject "it" after an inverted auxiliary opening.', common_mistakes_hi: 'दूसरे खंड में कर्ता की आवश्यकता को अनदेखा करना।',
  });

  push({
    seq: 190, subjectPool: 'english', topic: 'grammar_error', subtopic: 'sentence_improvement', difficulty: 'medium',
    question_en: 'Improve the bracketed section cleanly:\n"The committee selected the candidate [whom they felt was] most qualified for the research post."',
    question_hi: 'कोष्ठक वाले भाग को शुद्ध करने हेतु सही विकल्प चुनिए:\n"The committee selected the candidate [whom they felt was] most qualified for the research post."',
    correctEn: 'who they felt was', correctHi: 'who they felt was',
    distractorsEn: ['which they felt was', 'whom was felt', 'whose they felt was'],
    distractorsHi: ['which they felt was', 'whom was felt', 'whose they felt was'],
    explanation_en: '"They felt" is an inserted parenthetical clause; removing it leaves "...the candidate ___ was most qualified", which clearly serves as the subject of "was", requiring nominative "who" (not objective "whom").',
    explanation_hi: '"they felt" एक मध्यवर्ती वाक्यांश है; इसे हटाकर देखने पर "___ was most qualified" में कर्ता कारक चाहिए, अतः "whom" की जगह "who" प्रयुक्त होगा।',
    formula_en: 'Temporarily ignore parenthetical "they felt / I think": Subject of verb takes "who".', formula_hi: '"they felt" हटाकर जाँचें: क्रिया "was" के कर्ता हेतु "who" लगेगा।',
    shortcut_en: 'Match pronoun to "was most qualified" ⇒ "who".', shortcut_hi: '"was" का कर्ता = who।',
    common_mistakes_en: 'Picking "whom" thinking "they felt" makes it the object.', common_mistakes_hi: '"they felt" के कारण कर्म कारक "whom" चुन लेना।',
  });
}

// Fill in the Blanks (5: 191..195)
{
  push({
    seq: 191, subjectPool: 'english', topic: 'grammar_error', subtopic: 'fill_blanks', difficulty: 'medium',
    question_en: 'Choose the most appropriate phrasal verb to complete the sentence:\n"Due to dense coastal fog, the aviation authorities had to ______ the morning flight until visibility improved."',
    question_hi: 'दिए गए अंग्रेज़ी वाक्य में रिक्त स्थान भरने हेतु उपयुक्त विकल्प चुनिए:\n"Due to dense coastal fog, the aviation authorities had to ______ the morning flight until visibility improved."',
    correctEn: 'put off', correctHi: 'put off',
    distractorsEn: ['put up with', 'call in', 'break out'], distractorsHi: ['put up with', 'call in', 'break out'],
    explanation_en: '"Put off" means to postpone or delay until later ("until visibility improved"). "Put up with" means tolerate; "call in" means summon help/cancel shift; "break out" means erupt suddenly.',
    explanation_hi: '"put off" का अर्थ स्थगित/देरी करना है (दृश्यता सुधरने तक)। "put up with" अर्थात सहन करना व "break out" अर्थात अचानक फैलना।',
    formula_en: 'put off = postpone; call off = cancel permanently', formula_hi: 'put off = टालना; call off = रद्द करना',
    shortcut_en: '"until visibility improved" signals postponement → put off.', shortcut_hi: 'सुधार होने तक टालना → put off।',
    common_mistakes_en: 'Using "put up with" (tolerate) or confusing "call off" (cancel).', common_mistakes_hi: '"put up with" (सहन करना) को स्थगित समझ लेना।',
  });

  push({
    seq: 192, subjectPool: 'english', topic: 'grammar_error', subtopic: 'fill_blanks', difficulty: 'medium',
    question_en: 'Fill in the blank with the contextually accurate word:\n"While solar storms are short-lived and ______, their impact on satellite communication networks can be severe."',
    question_hi: 'वाक्य के संदर्भानुसार रिक्त स्थान में सटीक शब्द चुनिए:\n"While solar storms are short-lived and ______, their impact on satellite communication networks can be severe."',
    correctEn: 'ephemeral', correctHi: 'ephemeral',
    distractorsEn: ['perpetual', 'ubiquitous', 'indispensable'], distractorsHi: ['perpetual', 'ubiquitous', 'indispensable'],
    explanation_en: '"Ephemeral" means lasting for a very short time, reinforcing "short-lived" in contrast to severe downstream effects. "Perpetual" means everlasting; "ubiquitous" means present everywhere; "indispensable" means essential.',
    explanation_hi: '"Ephemeral" का अर्थ क्षणभंगुर/अल्पकालिक होता है जो "short-lived" के अनुरूप है।',
    formula_en: 'ephemeral = short-lived / transitory; perpetual = endless', formula_hi: 'ephemeral = अल्पकालिक; perpetual = निरंतर',
    shortcut_en: 'Paired synonym cue right before comma: "short-lived and ephemeral".', shortcut_hi: '"short-lived" का समानांतर शब्द ephemeral है।',
    common_mistakes_en: 'Choosing "ubiquitous" (everywhere) instead of a duration adjective.', common_mistakes_hi: 'अवधि के स्थान पर "ubiquitous" (सर्वव्यापी) चुन लेना।',
  });

  push({
    seq: 193, subjectPool: 'english', topic: 'grammar_error', subtopic: 'fill_blanks', difficulty: 'easy',
    question_en: 'Choose the correct preposition:\n"Strict quarantine protocols prevented the contagious fungus ______ spreading across neighbouring orchards."',
    question_hi: 'रिक्त स्थान हेतु उपयुक्त प्रीपोज़िशन चुनिए:\n"Strict quarantine protocols prevented the contagious fungus ______ spreading across neighbouring orchards."',
    correctEn: 'from', correctHi: 'from',
    distractorsEn: ['to', 'for', 'against'], distractorsHi: ['to', 'for', 'against'],
    explanation_en: 'The verb "prevent" always takes the fixed preposition "from" followed by a gerund (-ing): "prevent + object + from + V-ing".',
    explanation_hi: '"prevent" क्रिया के साथ सदैव "from + V-ing" (prevent someone/something from doing) का प्रयोग होता है।',
    formula_en: 'prevent / stop / prohibit / refrain + Object + FROM + V-ing', formula_hi: 'prevent + object + from + V-ing',
    shortcut_en: 'prevent ... from spreading.', shortcut_hi: 'prevent के साथ "from" निश्चित है।',
    common_mistakes_en: 'Using "to" or "against" before the -ing gerund.', common_mistakes_hi: '"against" या "to" का प्रयोग कर देना।',
  });

  push({
    seq: 194, subjectPool: 'english', topic: 'grammar_error', subtopic: 'fill_blanks', difficulty: 'hard',
    question_en: 'Select the precise word to complete the sentence:\n"To ______ the economic distress caused by erratic monsoon rains, the state announced targeted crop-insurance payouts."',
    question_hi: 'दिए गए अंग्रेज़ी वाक्य को पूर्ण करने हेतु सटीक शब्द चुनिए:\n"To ______ the economic distress caused by erratic monsoon rains, the state announced targeted crop-insurance payouts."',
    correctEn: 'mitigate', correctHi: 'mitigate',
    distractorsEn: ['aggravate', 'proliferate', 'exacerbate'], distractorsHi: ['aggravate', 'proliferate', 'exacerbate'],
    explanation_en: '"Mitigate" means to make less severe or painful (alleviate distress). Conversely, "aggravate" and "exacerbate" mean to worsen a problem, while "proliferate" means to multiply rapidly.',
    explanation_hi: '"Mitigate" का अर्थ कष्ट या गंभीरता को कम करना है, जबकि "aggravate" और "exacerbate" समस्या को और गंभीर बनाने को कहते हैं।',
    formula_en: 'mitigate / alleviate = reduce severity; exacerbate / aggravate = worsen', formula_hi: 'mitigate = कम करना; exacerbate = बढ़ाना',
    shortcut_en: 'Payouts reduce distress ⇒ positive relief verb "mitigate".', shortcut_hi: 'आर्थिक संकट कम करने हेतु "mitigate" उपयुक्त है।',
    common_mistakes_en: 'Picking formal-sounding "exacerbate" without checking polarity (worsen vs relieve).', common_mistakes_hi: 'नकारात्मक शब्द "exacerbate" का अर्थ बिना जाँचे चुन लेना।',
  });

  push({
    seq: 195, subjectPool: 'english', topic: 'grammar_error', subtopic: 'fill_blanks', difficulty: 'medium',
    question_en: 'Complete the conditional sentence accurately:\n"If you had spoken politely to the clerk, the entire verification process ______ smoothly yesterday."',
    question_hi: 'रिक्त स्थान में व्याकरणिक रूप से शुद्ध रूप चुनिए:\n"If you had spoken politely to the clerk, the entire verification process ______ smoothly yesterday."',
    correctEn: 'would have concluded', correctHi: 'would have concluded',
    distractorsEn: ['will conclude', 'would conclude', 'had concluded'], distractorsHi: ['will conclude', 'would conclude', 'had concluded'],
    explanation_en: '"If you had spoken..." is an unfulfilled past condition (Type 3). The main clause requires "would have + past participle (V3)" ⇒ "would have concluded".',
    explanation_hi: '"If + had + V3" वाले भूतकालिक शर्तीय वाक्य के मुख्य उपवाक्य में "would have + V3" (would have concluded) का प्रयोग होता है।',
    formula_en: 'If + S + had + V3, S + would have + V3', formula_hi: 'If + had + V3 ⇒ would have + V3',
    shortcut_en: '"had spoken" + "yesterday" ⇒ "would have concluded".', shortcut_hi: 'had spoken व yesterday से "would have concluded" निश्चित है।',
    common_mistakes_en: 'Picking "would conclude" (present hypothetical Type 2).', common_mistakes_hi: 'भूतकाल होने के बावजूद "would conclude" चुन लेना।',
  });
}

// Idioms & Phrases (5: 196..200)
{
  push({
    seq: 196, subjectPool: 'english', topic: 'vocabulary', subtopic: 'idioms_phrases', difficulty: 'medium',
    question_en: 'Select the most accurate meaning of the idiom "burn the midnight oil":',
    question_hi: 'दिए गए अंग्रेज़ी मुहावरे "burn the midnight oil" का सटीक अर्थ चुनिए:',
    correctEn: 'To work or study diligently late into the night',
    correctHi: 'देर रात तक कठिन परिश्रम या अध्ययन करना',
    distractorsEn: [
      'To waste scarce household fuel recklessly',
      'To anger someone deliberately at the last moment',
      'To quit a difficult undertaking out of exhaustion',
    ],
    distractorsHi: [
      'अनावश्यक रूप से ईंधन या संसाधन बर्बाद करना',
      'अंतिम समय में किसी को जानबूझकर क्रोधित करना',
      'थकान के कारण कठिन कार्य बीच में छोड़ देना',
    ],
    explanation_en: 'Originally referring to staying awake studying by an oil lamp at night, "burn the midnight oil" means working or studying late into the night.',
    explanation_hi: 'प्राचीन काल में रात को दीये/तेल के लैंप की रोशनी में पढ़ाई करने से प्रचलित इस मुहावरे का अर्थ देर रात तक मेहनत या पढ़ाई करना है।',
    formula_en: 'Idiom figurative sense ≠ literal fuel burning', formula_hi: 'लाक्षणिक अर्थ: देर रात तक परिश्रम करना',
    shortcut_en: 'Midnight oil = late-night study/work.', shortcut_hi: 'देर रात तक अध्ययन/कार्य।',
    common_mistakes_en: 'Taking the literal wording ("waste fuel").', common_mistakes_hi: 'शाब्दिक अर्थ "ईंधन जलाना/बर्बाद करना" चुन लेना।',
  });

  push({
    seq: 197, subjectPool: 'english', topic: 'vocabulary', subtopic: 'idioms_phrases', difficulty: 'medium',
    question_en: 'What does the English idiom "bite the bullet" mean?',
    question_hi: 'अंग्रेज़ी मुहावरे "bite the bullet" का सही अर्थ क्या है?',
    correctEn: 'To face an unavoidable difficult or unpleasant situation bravely',
    correctHi: 'किसी कठिन या अप्रिय परिस्थिति का साहसपूर्वक सामना करना',
    distractorsEn: [
      'To act hastily without verifying any facts',
      'To reveal a closely guarded confidential secret',
      'To complain bitterly after minor setbacks',
    ],
    distractorsHi: [
      'बिना जाँच किए जल्दबाजी में कार्य करना',
      'कोई गोपनीय रहस्य उजागर कर देना',
      'छोटी-सी असफलता पर लगातार शिकायत करना',
    ],
    explanation_en: '"Bite the bullet" means forcing yourself to endure or confront an unavoidable, painful, or tough task with courage (historically linked to wounded soldiers biting a lead bullet during field surgery).',
    explanation_hi: '"bite the bullet" का अर्थ किसी अनिवार्य किंतु कठिन या कष्टदायक कार्य को हिम्मत के साथ स्वीकार कर सामना करना है।',
    formula_en: 'bite the bullet = accept & face hardship courageously', formula_hi: 'साहसपूर्वक कठिन स्थिति का सामना करना',
    shortcut_en: 'Not secret-spilling ("spill the beans") — facing hardship bravely.', shortcut_hi: 'कठिन परिस्थिति का साहसी सामना = bite the bullet।',
    common_mistakes_en: 'Confusing with "bite off more than one can chew" or "spill the beans".', common_mistakes_hi: 'रहस्य खोलने (let the cat out of the bag) से भ्रमित होना।',
  });

  push({
    seq: 198, subjectPool: 'english', topic: 'vocabulary', subtopic: 'idioms_phrases', difficulty: 'medium',
    question_en: 'Choose the correct meaning of the idiom "let the cat out of the bag":',
    question_hi: 'अंग्रेज़ी मुहावरे "let the cat out of the bag" का उपयुक्त अर्थ चुनिए:',
    correctEn: 'To reveal a secret unintentionally or prematurely',
    correctHi: 'अनजाने में या समय से पहले किसी रहस्य को उजागर कर देना',
    distractorsEn: [
      'To set free an innocent suspect falsely charged',
      'To abandon an important project before completion',
      'To exaggerate a trivial complaint needlessly',
    ],
    distractorsHi: [
      'किसी निर्दोष व्यक्ति को झूठे आरोप से मुक्त करना',
      'किसी महत्वपूर्ण कार्य को अधूरा छोड़ देना',
      'किसी छोटी शिकायत को बढ़ा-चढ़ाकर पेश करना',
    ],
    explanation_en: '"Let the cat out of the bag" means disclosing a hidden secret or surprise (often accidentally), synonymous with "spill the beans".',
    explanation_hi: '"let the cat out of the bag" का अर्थ किसी छिपे हुए रहस्य या योजना को (अक्सर अनजाने में) प्रकट कर देना है।',
    formula_en: 'let the cat out of the bag ≈ spill the beans (expose a secret)', formula_hi: 'रहस्य खोल देना',
    shortcut_en: 'Cat out of bag = secret exposed.', shortcut_hi: 'रहस्य उजागर करना।',
    common_mistakes_en: 'Selecting literal animal-release options.', common_mistakes_hi: 'शाब्दिक "मुक्त करना" अर्थ चुन लेना।',
  });

  push({
    seq: 199, subjectPool: 'english', topic: 'vocabulary', subtopic: 'idioms_phrases', difficulty: 'easy',
    question_en: 'What is the meaning of the phrase "a blessing in disguise"?',
    question_hi: '"a blessing in disguise" वाक्यांश का सही अर्थ क्या है?',
    correctEn: 'An apparent misfortune or setback that ultimately brings good results',
    correctHi: 'एक ऐसी घटना जो प्रारंभ में बुरी लगे किंतु अंततः लाभकारी सिद्ध हो',
    distractorsEn: [
      'A hypocritical friend who conceals hostile intentions',
      'A sudden windfall achieved through sheer luck',
      'A trivial flaw spoiling an otherwise excellent achievement',
    ],
    distractorsHi: [
      'एक कपटी मित्र जो अपने शत्रुतापूर्ण इरादे छिपाए',
      'केवल भाग्य से प्राप्त अचानक धनलाभ',
      'एक छोटी कमी जो बड़ी उपलब्धि को खराब कर दे',
    ],
    explanation_en: '"A blessing in disguise" refers to something that initially appears unfavourable or disappointing ("disguise") yet turns out to be beneficial later. ("Fly in the ointment" means a small flaw spoiling success; "wolf in sheep’s clothing" is a hypocritical friend.)',
    explanation_hi: '"a blessing in disguise" का अर्थ छुपे हुए वरदान से है — अर्थात जो पहले नुकसान जैसा प्रतीत हो लेकिन बाद में अत्यंत लाभदायक निकले।',
    formula_en: 'Bad at first sight → Good in the end = Blessing in disguise', formula_hi: 'प्रारंभ में कठिन, अंततः वरदान',
    shortcut_en: 'Blessing hidden inside bad appearance.', shortcut_hi: 'छुपा हुआ वरदान।',
    common_mistakes_en: 'Confusing with "wolf in sheep’s clothing" (hidden danger).', common_mistakes_hi: 'छुपे हुए खतरे या कपटी मित्र वाले मुहावरे से भ्रमित होना।',
  });

  push({
    seq: 200, subjectPool: 'english', topic: 'vocabulary', subtopic: 'idioms_phrases', difficulty: 'medium',
    question_en: 'Identify the meaning of the idiom "throw in the towel":',
    question_hi: 'अंग्रेज़ी मुहावरे "throw in the towel" का सटीक अर्थ पहचानिए:',
    correctEn: 'To admit defeat or surrender after struggling',
    correctHi: 'संघर्ष के बाद हार मान लेना या समर्पण कर देना',
    distractorsEn: [
      'To clean up a messy dispute amicably',
      'To provoke an opponent into an unnecessary fight',
      'To start preparations enthusiastically from scratch',
    ],
    distractorsHi: [
      'किसी विवाद को शांतिपूर्वक सुलझा लेना',
      'विरोधी को अनावश्यक लड़ाई के लिए उकसाना',
      'शुरुआत से उत्साहपूर्वक तैयारी प्रारंभ करना',
    ],
    explanation_en: 'Derived from boxing where a fighter’s corner tosses a towel into the ring to stop the bout, "throw in the towel" means to concede defeat or give up an effort.',
    explanation_hi: 'मुक्केबाजी से उत्पन्न इस मुहावरे (मुकाबला रोकने हेतु रिंग में तौलिया फेंकना) का अर्थ हार स्वीकार करना या प्रयास छोड़ देना है।',
    formula_en: 'throw in the towel = give up / concede defeat', formula_hi: 'हार मान लेना / समर्पण करना',
    shortcut_en: 'Boxing ring towel toss = surrender/quit.', shortcut_hi: 'मुक्केबाजी में तौलिया फेंकना = हार स्वीकारना।',
    common_mistakes_en: 'Confusing with "throw down the gauntlet" (which means to ISSUE a challenge, the opposite!).', common_mistakes_hi: '"throw down the gauntlet" (चुनौती देना) से भ्रमित होना।',
  });
}

if (items.length !== 50) throw new Error(`Expected 50 items, got ${items.length}`);
const diffCounts = items.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
const byPool = items.reduce((a, q) => { a[q.subjectPool] = (a[q.subjectPool] || 0) + 1; return a; }, {});
fs.writeFileSync(OUT, JSON.stringify({ batchId: 'batch-004', subjectBreakdown: byPool, count: items.length, difficultyMix: diffCounts, questions: items }, null, 2) + '\n', 'utf8');
console.log('Wrote batch-004.json:', items.length, byPool, diffCounts);
