import { db, isLiveFirebase } from './firebaseAuth';
import { 
  collection, 
  addDoc, 
  getDocs, 
  deleteDoc, 
  doc, 
  query, 
  where,
  setDoc,
  getDoc
} from 'firebase/firestore';

const LOCAL_STORAGE_PROJECTS_KEY = 'ntd_projects';

// Default project screening data
const DEFAULT_PROJECTS = [
  {
    name: 'Cruzipain Protease Target Screen',
    disease: 'Chagas disease',
    uniprotId: 'P25779',
    description: 'AlphaFold structure pocket screen on Cruzipain cysteine protease of Trypanosoma cruzi. Identifying selective inhibitors with low host cross-reactivity.',
    plddtThreshold: 80,
    status: 'Completed',
    createdAt: '2026-06-15T10:30:00.000Z',
    avgPlddt: 86.4,
    pocketsFound: [
      { id: 'pkt-1', volume: 820, confidence: 92.5, residueCount: 24, status: 'High Confidence' },
      { id: 'pkt-2', volume: 410, confidence: 68.2, residueCount: 12, status: 'Moderate Confidence' }
    ],
    candidates: [
      { rank: 1, id: 'CHEMBL332356', affinity: 8.4, safety: 'High', toxicity: 'None', status: 'Approved Lead' },
      { rank: 2, id: 'Benznidazole (Reference)', affinity: 7.1, safety: 'High', toxicity: 'Mild (Known)', status: 'Reference Drug' },
      { rank: 3, id: 'CHEMBL120401', affinity: 6.9, safety: 'Medium', toxicity: 'Low', status: 'Candidate' }
    ]
  },
  {
    name: 'Trypanothione Reductase Inhibitors',
    disease: 'Leishmaniasis',
    uniprotId: 'P39050',
    description: 'Targeting Trypanothione reductase (TR) of Leishmania donovani. GNN confidence scoring is used to evaluate binding pocket stability near redox-active cysteines.',
    plddtThreshold: 75,
    status: 'Completed',
    createdAt: '2026-06-20T14:45:00.000Z',
    avgPlddt: 91.2,
    pocketsFound: [
      { id: 'pkt-1', volume: 940, confidence: 96.1, residueCount: 28, status: 'High Confidence' }
    ],
    candidates: [
      { rank: 1, id: 'CHEMBL290543', affinity: 9.1, safety: 'High', toxicity: 'None', status: 'Approved Lead' },
      { rank: 2, id: 'Miltefosine (Reference)', affinity: 7.4, safety: 'Medium', toxicity: 'Gastrointestinal', status: 'Reference Drug' },
      { rank: 3, id: 'CHEMBL482190', affinity: 7.2, safety: 'High', toxicity: 'None', status: 'Candidate' }
    ]
  },
  {
    name: 'Ornithine Decarboxylase Interface Docking',
    disease: 'Sleeping Sickness',
    uniprotId: 'P07803',
    description: 'Scanning homodimer interface of Ornithine Decarboxylase in Trypanosoma brucei. Evaluating pocket reliability using pLDDT as a learnable spatial feature in GNN.',
    plddtThreshold: 70,
    status: 'Completed',
    createdAt: '2026-06-25T09:15:00.000Z',
    avgPlddt: 79.5,
    pocketsFound: [
      { id: 'pkt-1', volume: 710, confidence: 84.3, residueCount: 19, status: 'High Confidence' },
      { id: 'pkt-2', volume: 320, confidence: 45.1, residueCount: 8, status: 'Low Confidence (Loop)' }
    ],
    candidates: [
      { rank: 1, id: 'CHEMBL488219', affinity: 8.0, safety: 'Medium', toxicity: 'Low', status: 'Approved Lead' },
      { rank: 2, id: 'Fexinidazole (Reference)', affinity: 6.8, safety: 'High', toxicity: 'None', status: 'Reference Drug' },
      { rank: 3, id: 'CHEMBL512399', affinity: 6.5, safety: 'High', toxicity: 'None', status: 'Candidate' }
    ]
  }
];

// Default Disease Platform details with chemical SVG structures
const DEFAULT_DISEASES = {
  chagas: {
    id: 'chagas',
    name: 'Chagas Disease',
    scientificName: 'American Trypanosomiasis',
    pathogen: 'Trypanosoma cruzi (Protozoan parasite)',
    vector: 'Triatomine bug (also known as kissing bug)',
    transmission: 'Contact with feces/urine of infected triatomine bugs, blood transfusions, congenital transmission.',
    globalImpact: 'Affects 6-7 million people worldwide, mostly in Latin America. Causes chronic cardiac and digestive disorders.',
    topDrug: {
      name: 'Benznidazole',
      formula: 'C12H12N4O3',
      molecularWeight: '260.25 g/mol',
      mechanism: 'Acts as a prodrug. Undergoes intracellular nitroreduction by parasitic nitroreductase enzymes, producing reactive nitrogen species and free radicals that damage parasite DNA, RNA, and proteins, leading to cell death.',
      dockingAffinity: '7.1 pKd (cruzipain protease active pocket)',
      sideEffects: 'Allergic dermatitis, peripheral neuropathy, anorexia, bone marrow depression (rare).'
    },
    svgMarkup: `
      <g stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <polygon points="40,60 55,35 85,35 100,60 85,85 55,85" />
        <line x1="57" y1="40" x2="83" y2="40" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="45" y1="60" x2="57" y2="80" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="95" y1="60" x2="83" y2="80" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="100" y1="60" x2="120" y2="60" />
        <line x1="120" y1="60" x2="135" y2="45" />
        <line x1="135" y1="45" x2="155" y2="45" />
        <line x1="153" y1="45" x2="153" y2="30" stroke="var(--plddt-very-low)" stroke-width="2" />
        <line x1="157" y1="45" x2="157" y2="30" stroke="var(--plddt-very-low)" stroke-width="2" />
        <line x1="155" y1="45" x2="170" y2="65" />
        <line x1="170" y1="65" x2="165" y2="85" />
        <line x1="165" y1="85" x2="145" y2="85" />
        <line x1="145" y1="85" x2="140" y2="65" />
        <line x1="140" y1="65" x2="155" y2="45" />
        <line x1="145" y1="85" x2="135" y2="100" />
        <line x1="135" y1="100" x2="120" y2="100" stroke="var(--plddt-very-low)" stroke-width="2" />
        <line x1="133" y1="99" x2="138" y2="114" stroke="var(--plddt-very-low)" stroke-width="2" />
        <line x1="137" y1="101" x2="142" y2="116" stroke="var(--plddt-very-low)" stroke-width="2" />
      </g>
      <g fill="var(--text-primary)" font-size="9" font-family="var(--font-mono)">
        <text x="127" y="40">NH</text>
        <text x="151" y="25" fill="var(--plddt-very-low)">O</text>
        <text x="110" y="103" fill="var(--plddt-very-low)">O</text>
        <text x="126" y="104">N</text>
        <text x="140" y="117" fill="var(--plddt-very-low)">O</text>
        <text x="166" y="80">N</text>
        <text x="135" y="62">N</text>
      </g>
    `,
    targets: [
      { name: 'Cruzipain Protease', uniprot: 'P25779', function: 'Lysosomal cysteine protease vital for cellular invasion and replication within host tissues.', avgPlddt: 86.4 },
      { name: 'Trans-Sialidase', uniprot: 'Q26966', function: 'Enzyme transferring sialic acid from host cells, aiding immune evasion and virulence.', avgPlddt: 74.2 }
    ],
    history: [
      { investigator: 'Dr. Carlos Chagas (1909)', compound: 'Arsenic salts & thyroid hormones', effectiveness: 'Negligible (< 5%)', status: 'Failed', notes: 'Discovered the pathogen. Tested arsenical compounds which caused severe systemic toxicity and were abandoned.' },
      { investigator: 'Dr. Emanuel Dias (1940s)', compound: 'Early Nitrofurans', effectiveness: 'Low (~ 15%)', status: 'Failed', notes: 'Noticed some reduction in parasitemia, but the molecules caused gastrointestinal ulcers and tissue necrosis.' },
      { investigator: 'Bayer Labs (1969)', compound: 'Nifurtimox', effectiveness: 'Moderate (~ 55% cure)', status: 'Approved', notes: 'First drug showing clinical success. However, severe neurological side effects lead to high patient discontinuation rates.' },
      { investigator: 'Roche Labs (1972)', compound: 'Benznidazole', effectiveness: 'High (~ 75% cure in acute)', status: 'Preferred Gold-Standard', notes: 'More effective and safer than Nifurtimox. Showed high antiparasitic clearance and fewer side effects, making it the top active drug.' },
      { investigator: 'Group DSA 2 (2026 - AI Screen)', compound: 'CHEMBL332356 (Cruzipain Lead)', effectiveness: 'Predicted Superior (8.4 pKd)', status: 'In-Silico Validated', notes: 'Identified via confidence-aware AlphaFold GNN pocket screening. Outperforms Benznidazole in predicted affinity with zero host toxicity.' }
    ]
  },
  leishmaniasis: {
    id: 'leishmaniasis',
    name: 'Leishmaniasis',
    scientificName: 'Visceral / Cutaneous Leishmaniasis',
    pathogen: 'Leishmania donovani / L. infantum / L. major',
    vector: 'Phlebotomine sandfly',
    transmission: 'Bite of infected female phlebotomine sandflies.',
    globalImpact: 'Prevalent in tropical/subtropical regions, affecting 1 million people. Visceral form (kala-azar) is fatal if untreated.',
    topDrug: {
      name: 'Miltefosine',
      formula: 'C21H46NO4P',
      molecularWeight: '407.57 g/mol',
      mechanism: 'An alkylphosphocholine analog. Interacts with lipids in the parasite cell membrane, disrupting phospholipid metabolism, cell signaling, and calcium homeostasis, ultimately inducing apoptosis-like cell death in Leishmania.',
      dockingAffinity: '7.4 pKd (trypanothione reductase active pocket)',
      sideEffects: 'Nausea, vomiting, diarrhea, elevation of creatinine levels (nephrotoxicity), teratogenic (contraindicated in pregnancy).'
    },
    svgMarkup: `
      <g stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M10,80 L20,70 L30,80 L40,70 L50,80 L60,70 L70,80 L80,70 L90,80 L100,70 L110,80 L120,70 L130,80 L140,70" />
        <line x1="140" y1="70" x2="148" y2="70" />
        <circle cx="156" cy="70" r="6" stroke="#c084fc" stroke-width="1.5" />
        <line x1="154" y1="64" x2="154" y2="52" stroke="var(--plddt-very-low)" />
        <line x1="158" y1="64" x2="158" y2="52" stroke="var(--plddt-very-low)" />
        <line x1="162" y1="70" x2="172" y2="70" stroke="var(--plddt-very-low)" />
        <line x1="156" y1="76" x2="156" y2="88" />
        <line x1="156" y1="88" x2="170" y2="98" />
        <circle cx="178" cy="98" r="4" stroke="var(--primary)" />
        <line x1="178" y1="94" x2="178" y2="86" />
        <line x1="182" y1="98" x2="192" y2="98" />
        <line x1="178" y1="102" x2="178" y2="110" />
      </g>
      <g fill="var(--text-primary)" font-size="9" font-family="var(--font-mono)">
        <text x="144" y="63" fill="var(--plddt-confident)">O</text>
        <text x="153" y="73" fill="#c084fc" font-size="8">P</text>
        <text x="153" y="49" fill="var(--plddt-very-low)">O</text>
        <text x="173" y="74" fill="var(--plddt-very-low)">O-</text>
        <text x="151" y="93" fill="var(--plddt-confident)">O</text>
        <text x="175" y="101" font-size="8">N+</text>
      </g>
    `,
    targets: [
      { name: 'Trypanothione Reductase', uniprot: 'P39050', function: 'Vital redox enzyme keeping thiols reduced, defending the parasite against host oxidative bursts.', avgPlddt: 91.2 },
      { name: 'Lanosterol 14-alpha-demethylase', uniprot: 'Q51187', function: 'Enzyme involved in cell membrane sterol synthesis, critical for membrane structure integrity.', avgPlddt: 82.5 }
    ],
    history: [
      { investigator: 'Dr. Gaspar Vianna (1912)', compound: 'Tartar Emetic (Antimony salts)', effectiveness: 'Low-Medium (~ 35%)', status: 'Obsolete', notes: 'First drug treatment. Cured cutaneous ulcers but caused severe cardiac arrhythmias and renal toxicity.' },
      { investigator: 'Wellcome Labs (1945)', compound: 'Sodium Stibogluconate (SSG)', effectiveness: 'Moderate (~ 60%)', status: 'Approved (Limited)', notes: 'Antimony formulation. Highly active but requires painful intramuscular courses and causes high cardiotoxicity.' },
      { investigator: 'Clinicians (1980s)', compound: 'Amphotericin B', effectiveness: 'High (~ 90%)', status: 'Approved (Staging)', notes: 'Fungal antibiotic repurposed. Extremely effective but requires slow IV drip under hospital supervision due to kidney toxicity.' },
      { investigator: 'WHO & Zentaris (2002)', compound: 'Miltefosine', effectiveness: 'High (~ 80-85% cure)', status: 'Preferred Gold-Standard', notes: 'First oral drug for visceral leishmaniasis. Highly effective, convenient, and now the preferred first-line clinical choice.' },
      { investigator: 'Group DSA 2 (2026 - AI Screen)', compound: 'CHEMBL290543 (Reductase Lead)', effectiveness: 'Predicted Superior (9.1 pKd)', status: 'In-Silico Validated', notes: 'Discovered using GNN rescoring on Trypanothione Reductase structure. High affinity, low computed toxicity.' }
    ]
  },
  sleeping_weakness: {
    id: 'sleeping_weakness',
    name: 'Sleeping Sickness',
    scientificName: 'Human African Trypanosomiasis',
    pathogen: 'Trypanosoma brucei (T. b. gambiense / T. b. rhodesiense)',
    vector: 'Tsetse fly (Glossina genus)',
    transmission: 'Bite of infected tsetse flies. Crosses the blood-brain barrier in second stage.',
    globalImpact: 'Endemic in Sub-Saharan Africa. Untreated parasites infect the central nervous system, disrupting sleep cycles and causing lethargy/death.',
    topDrug: {
      name: 'Fexinidazole',
      formula: 'C12H13N3O3S',
      molecularWeight: '279.32 g/mol',
      mechanism: 'A 5-nitroimidazole derivative. Bioactivated by bacterial-like nitroreductase enzymes inside Trypanosoma brucei, creating reactive nitro intermediates that cause DNA mutations, strand breaks, and ribosome degradation.',
      dockingAffinity: '6.8 pKd (ornithine decarboxylase interface active pocket)',
      sideEffects: 'Insomnia, headache, dizziness, nausea, vomiting, QT interval prolongation (electrocardiogram risk).'
    },
    svgMarkup: `
      <g stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <line x1="40" y1="60" x2="58" y2="46" />
        <line x1="58" y1="46" x2="72" y2="60" />
        <line x1="72" y1="60" x2="62" y2="78" />
        <line x1="62" y1="78" x2="44" y2="70" />
        <line x1="44" y1="70" x2="40" y2="60" stroke-width="1.5" />
        <line x1="44" y1="70" x2="30" y2="82" />
        <line x1="30" y1="82" x2="16" y2="82" stroke="var(--plddt-very-low)" />
        <line x1="30" y1="82" x2="30" y2="94" stroke="var(--plddt-very-low)" />
        <line x1="58" y1="46" x2="58" y2="30" />
        <line x1="72" y1="60" x2="90" y2="60" />
        <circle cx="96" cy="60" r="5" stroke="#ffd600" />
        <line x1="102" y1="60" x2="114" y2="60" />
        <polygon points="114,60 126,38 150,38 162,60 150,82 126,82" />
        <line x1="128" y1="42" x2="148" y2="42" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="118" y1="60" x2="128" y2="78" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="158" y1="60" x2="148" y2="78" stroke="var(--primary)" stroke-width="1.5" />
        <line x1="162" y1="60" x2="174" y2="60" />
        <line x1="180" y1="60" x2="192" y2="60" />
      </g>
      <g fill="var(--text-primary)" font-size="9" font-family="var(--font-mono)">
        <text x="26" y="85">N</text>
        <text x="6" y="86" fill="var(--plddt-very-low)">O</text>
        <text x="26" y="103" fill="var(--plddt-very-low)">O</text>
        <text x="35" y="56">N</text>
        <text x="63" y="73">N</text>
        <text x="93" y="63" fill="#ffd600">S</text>
        <text x="174" y="63" fill="var(--plddt-very-low)">O</text>
      </g>
    `,
    targets: [
      { name: 'Ornithine Decarboxylase', uniprot: 'P07803', function: 'Dimeric enzyme controlling polyamine synthesis; its inhibition blocks parasite cell replication.', avgPlddt: 79.5 },
      { name: 'Glyceraldehyde-3-phosphate dehydrogenase', uniprot: 'P22512', function: 'Glycolytic enzyme vital for parasite energy production in bloodstream form.', avgPlddt: 84.8 }
    ],
    history: [
      { investigator: 'Dr. Paul Ehrlich (1905)', compound: 'Atoxyl (Organoarsenical)', effectiveness: 'Low (~ 10%)', status: 'Obsolete', notes: 'First chemotherapy trial. Highly active against parasites but caused permanent optic nerve blindness in 15% of patients.' },
      { investigator: 'Bayer Labs (1920)', compound: 'Suramin', effectiveness: 'Moderate (~ 50%)', status: 'Approved (Stage 1 only)', notes: 'Effective only in early stages before parasites cross the blood-brain barrier. High nephrotoxicity risk.' },
      { investigator: 'WHO & Aventis (2009)', compound: 'NECT (Nifurtimox + Eflornithine)', effectiveness: 'High (~ 95% cure)', status: 'Approved (Complex)', notes: 'Combo therapy that stops late-stage infections. However, requires complex IV infusions and hospital stays.' },
      { investigator: 'DNDi & Sanofi (2018)', compound: 'Fexinidazole', effectiveness: 'High (~ 91% cure)', status: 'Preferred Gold-Standard', notes: 'First oral, all-in-one treatment for both Stage 1 and Stage 2 disease. Highly effective, easy to administer, and requires no hospitalization.' },
      { investigator: 'Group DSA 2 (2026 - AI Screen)', compound: 'CHEMBL488219 (ODC Dimer Lead)', effectiveness: 'Predicted Superior (8.0 pKd)', status: 'In-Silico Validated', notes: 'Discovered using dimeric interface binding pocket GNN models. Predicted highly stable with zero ADMET safety warnings.' }
    ]
  }
};

// Default AL Proposal Profile details
const DEFAULT_PROPOSAL = {
  title: 'Confidence-Aware Drug Target Discovery',
  subtitle: 'Neglected Tropical Diseases Drug Discovery using AlphaFold Structures and Graph Neural Networks (GNNs).',
  group: 'Group DSA 2',
  badgeType: 'Action Learning Project Proposal',
  members: [
    { name: 'Yogesh S. J.', role: 'Principal Researcher', color: 'rgba(0, 242, 254, 0.1)', iconColor: 'var(--primary)' },
    { name: 'Kishore Ganesan', role: 'Lead Software Engineer', color: 'rgba(127, 0, 255, 0.1)', iconColor: '#c084fc' },
    { name: 'Nithya N. K.', role: 'Lead ML Scientist', color: 'rgba(16, 185, 129, 0.1)', iconColor: 'var(--plddt-very-high)' }
  ],
  overview: {
    problem: 'Neglected Tropical Diseases (NTD) like Chagas disease and Leishmaniasis affect over 20 million people worldwide, yet they receive minimal pharmaceutical investment. Current researchers utilize 3D protein structures from AlphaFold blindly, often ignoring local prediction confidence (pLDDT scores). Flexible loops and disordered regions are flagged with low pLDDT scores, signaling structurally unreliable domains. There is no existing drug discovery pipeline that handles pLDDT as a learnable parameter in neural binding pocket identification.',
    objectives: [
      'Extract structural PDB coordinates and local residue-level pLDDT confidence scores from the AlphaFold DB for target pathogen organisms.',
      'Develop a Graph Neural Network (GNN) model that utilizes pLDDT as a learnable spatial input channel to identify stable drug-binding cavities.',
      'Re-score detected pockets to verify geometric stability, filtering out flexible loops that lead to docking false positives.',
      'Predict protein-ligand binding affinity utilizing deep cross-attention layers.',
      'Filter candidates against ADMET safety criteria to export ranked therapeutic compounds.'
    ],
    outcomes: 'A deployable end-to-end 5-model deep learning pipeline producing ranked drug candidates for Neglected Tropical Diseases. This provides an empirical validation of whether pLDDT-aware filtering outperforms classical structure-based docking protocols, bridging the gap between structure prediction accuracy and functional biological docking reliability.'
  },
  originality: {
    registries: [
      { name: '1. AlphaFold Protein Structure Database', desc: 'Source for 3D coordinates and residue-level pLDDT confidence channels for target pathogen species.' },
      { name: '2. ChEMBL NTD Bioactivity Registry', desc: 'Active assays, molecular chemical structures, and dose-response data for Neglected Tropical Diseases.' },
      { name: '3. PubChem HTS Assays', desc: 'High-throughput screening bioassays to construct negative/active molecular profiles.' },
      { name: '4. RSCB Protein Data Bank (PDB)', desc: 'Ground-truth physical crystallographic target files to validate computational models.' }
    ],
    highlights: [
      { label: 'Spatial pLDDT Learning', desc: 'pLDDT is mapped as a learnable spatial weight factor inside pocket node clusters, rather than applying a simplistic hard-threshold filter.' },
      { label: 'GNN-based Reliability scoring', desc: 'Pockets are scored utilizing graph convolution networks analyzing neighbor distances, filtering out cavities supported only by unstable, high-variance loop coordinates.' },
      { label: 'End-to-End Pipeline', desc: 'Combines structural model accuracy, binding pocket confidence, attention-based affinity modeling, and ADMET toxicity filtering into a cohesive user portal.' }
    ]
  },
  references: [
    { title: 'The power and pitfalls of AlphaFold2 for structure prediction beyond rigid globular proteins', link: 'https://www.nature.com/articles/s41589-024-01638-w', badge: 'Nature Chem Bio (2024)', author: 'Vinayak Agarwal & Andrew C. McShan.', relevance: 'Proves that high pLDDT values do not guarantee physical accuracy near target catalytic active sites, presenting the scientific gap this project aims to tackle.' },
    { title: 'Recent advances in machine learning predictions of protein-ligand binding affinities', link: 'https://pubmed.ncbi.nlm.nih.gov/41317487/', badge: 'PubMed (Nov 2025)', author: 'Jian Jiang, Daixin Li, Guilin Wang, Guo-Wei Wei.', relevance: 'Identifies three critical gaps in modern structural docking models: poor generalizability, data bias, and lack of mathematical explainability.' },
    { title: 'AI-powered drug discovery for neglected diseases: accelerating public health solutions in the developing world', link: 'https://jogh.org/2025/jogh-15-03002', badge: 'Journal of Global Health (2025)', author: 'MD Nahid Hassan Nishan.', relevance: 'Identifies current drug target pipelines for NTDs as too primitive, establishing Chagas and Leishmaniasis as high-priority research pathogens.' }
  ],
  timeline: [
    { month: 'Month 1', title: 'Data & Preprocessing', status: 'Completed', percent: 100, desc: 'Fetch AlphaFold structure files, parse pLDDT scores, compile bioactivity datasets from ChEMBL and PubChem assays.' },
    { month: 'Month 2', title: 'Models 1 & 2 Development', status: 'In Progress', percent: 60, desc: 'Train spatial-pLDDT pocket detection and GNN-based pocket confidence re-scoring model. Validate against PDB ground truth structures.' },
    { month: 'Month 3', title: 'Models 3 & 4 Training', status: 'Upcoming', percent: 0, desc: 'Train deep cross-attention networks for binding affinity prediction. Evaluate on testing subsets and benchmark validation.' },
    { month: 'Month 4', title: 'Integration & App Release', status: 'Upcoming', percent: 0, desc: 'Model 5 safety filters integration, pipeline packaging, and release of the discovery application portal.' }
  ]
};

export const getProjects = async (userId) => {
  if (isLiveFirebase) {
    try {
      const q = query(
        collection(db, 'projects'), 
        where('userId', '==', userId)
      );
      
      const querySnapshot = await getDocs(q);
      const results = [];
      querySnapshot.forEach((doc) => {
        results.push({ id: doc.id, ...doc.data() });
      });

      results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      if (results.length === 0) {
        console.log('No projects in Firestore, seeding default projects...');
        const seedPromises = DEFAULT_PROJECTS.map(proj => {
          const newProj = { ...proj, userId, createdAt: new Date().toISOString() };
          return addDoc(collection(db, 'projects'), newProj).then(docRef => ({
            id: docRef.id,
            ...newProj
          }));
        });
        const seeded = await Promise.all(seedPromises);
        return seeded;
      }

      return results;
    } catch (error) {
      console.error('Error fetching from Firestore', error);
      throw error;
    }
  } else {
    return new Promise((resolve) => {
      setTimeout(() => {
        const saved = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
        if (saved) {
          try {
            resolve(JSON.parse(saved));
          } catch (e) {
            resolve(DEFAULT_PROJECTS);
          }
        } else {
          const withIds = DEFAULT_PROJECTS.map((p, idx) => ({ ...p, id: `proj-${idx + 1}` }));
          localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(withIds));
          resolve(withIds);
        }
      }, 300);
    });
  }
};

export const addProject = async (userId, projectData) => {
  if (isLiveFirebase) {
    try {
      const docData = {
        ...projectData,
        userId,
        createdAt: new Date().toISOString()
      };
      const docRef = await addDoc(collection(db, 'projects'), docData);
      return { id: docRef.id, ...docData };
    } catch (error) {
      console.error('Error adding document to Firestore', error);
      throw error;
    }
  } else {
    return new Promise((resolve) => {
      setTimeout(() => {
        const saved = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
        let list = [];
        if (saved) {
          try {
            list = JSON.parse(saved);
          } catch (e) {
            list = [];
          }
        }
        
        const newProj = {
          id: 'proj-' + Date.now(),
          ...projectData,
          userId,
          createdAt: new Date().toISOString()
        };

        const updated = [newProj, ...list];
        localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(updated));
        resolve(newProj);
      }, 500);
    });
  }
};

export const deleteProject = async (projectId) => {
  if (isLiveFirebase) {
    try {
      await deleteDoc(doc(db, 'projects', projectId));
      return projectId;
    } catch (error) {
      console.error('Error deleting document from Firestore', error);
      throw error;
    }
  } else {
    return new Promise((resolve) => {
      setTimeout(() => {
        const saved = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
        if (saved) {
          try {
            const list = JSON.parse(saved);
            const filtered = list.filter(p => p.id !== projectId);
            localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(filtered));
          } catch (e) {
            console.error('Error parsing projects on delete', e);
          }
        }
        resolve(projectId);
      }, 300);
    });
  }
};

// Fetch disease platform references from Firestore (with automatic seeding)
export const getDiseases = async () => {
  if (isLiveFirebase) {
    try {
      const querySnapshot = await getDocs(collection(db, 'diseases'));
      const results = {};
      querySnapshot.forEach((doc) => {
        results[doc.id] = { id: doc.id, ...doc.data() };
      });

      // If Firestore collection is empty, seed it!
      if (Object.keys(results).length === 0) {
        console.log('No disease documents in Firestore, seeding collection...');
        const seedPromises = Object.entries(DEFAULT_DISEASES).map(([id, data]) => {
          return setDoc(doc(db, 'diseases', id), data).then(() => {
            results[id] = data;
          });
        });
        await Promise.all(seedPromises);
      }

      return results;
    } catch (error) {
      console.error('Error fetching diseases from Firestore', error);
      // Fallback in case of database read failures
      return DEFAULT_DISEASES;
    }
  } else {
    // Local simulation fallback with local storage persistence
    return new Promise((resolve) => {
      const saved = localStorage.getItem('ntd_diseases');
      if (saved) {
        try {
          resolve(JSON.parse(saved));
        } catch (e) {
          resolve(DEFAULT_DISEASES);
        }
      } else {
        localStorage.setItem('ntd_diseases', JSON.stringify(DEFAULT_DISEASES));
        resolve(DEFAULT_DISEASES);
      }
    });
  }
};

// NEW: Fetch proposal profile data from Firestore (with automatic seeding)
export const getProposalData = async () => {
  if (isLiveFirebase) {
    try {
      const docRef = doc(db, 'proposals', 'dsa2_proposal');
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return docSnap.data();
      } else {
        console.log('No proposal document in Firestore, seeding...');
        await setDoc(docRef, DEFAULT_PROPOSAL);
        return DEFAULT_PROPOSAL;
      }
    } catch (error) {
      console.error('Error fetching proposal from Firestore', error);
      return DEFAULT_PROPOSAL;
    }
  } else {
    return new Promise((resolve) => {
      const saved = localStorage.getItem('ntd_proposal');
      if (saved) {
        try {
          resolve(JSON.parse(saved));
        } catch (e) {
          resolve(DEFAULT_PROPOSAL);
        }
      } else {
        localStorage.setItem('ntd_proposal', JSON.stringify(DEFAULT_PROPOSAL));
        resolve(DEFAULT_PROPOSAL);
      }
    });
  }
};

// NEW: Fetch user profile data from Firestore
export const getUserProfile = async (userId) => {
  if (isLiveFirebase) {
    try {
      const docRef = doc(db, 'users', userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data();
      } else {
        const defaultProfile = {
          role: 'Lead Investigator',
          institution: 'DSA 2 Research Group',
          bio: 'Deep learning and structural docking researcher.'
        };
        await setDoc(docRef, defaultProfile);
        return defaultProfile;
      }
    } catch (e) {
      console.error('Failed to get user profile', e);
      return { role: 'Lead Investigator', institution: 'DSA 2 Research Group', bio: '' };
    }
  } else {
    return new Promise((resolve) => {
      const saved = localStorage.getItem(`ntd_user_profile_${userId}`);
      if (saved) {
        resolve(JSON.parse(saved));
      } else {
        const defaultProfile = {
          role: 'Lead Investigator',
          institution: 'DSA 2 Research Group',
          bio: 'Deep learning and structural docking researcher.'
        };
        localStorage.setItem(`ntd_user_profile_${userId}`, JSON.stringify(defaultProfile));
        resolve(defaultProfile);
      }
    });
  }
};

// NEW: Save user profile data to Firestore
export const saveUserProfile = async (userId, profileData) => {
  if (isLiveFirebase) {
    try {
      const docRef = doc(db, 'users', userId);
      await setDoc(docRef, profileData, { merge: true });
      return profileData;
    } catch (e) {
      console.error('Failed to save user profile', e);
      throw e;
    }
  } else {
    return new Promise((resolve) => {
      localStorage.setItem(`ntd_user_profile_${userId}`, JSON.stringify(profileData));
      resolve(profileData);
    });
  }
};

// NEW: Protein drugs reference database (seed data)
const PROTEIN_DRUGS_SEED = [
  {
    name: "Abatacept",
    brandName: "Orencia",
    class: "Recombinant Fusion Protein (CTLA-4 / Fc)",
    disease: "Rheumatoid Arthritis, Psoriatic Arthritis",
    targetProtein: "CD80 and CD86 receptors",
    description: "Abatacept is a selective co-stimulation modulator composed of the extracellular domain of human CTLA-4 linked to the modified Fc portion of human IgG1. It binds to CD80 and CD86 on antigen-presenting cells, blocking their interaction with CD28 on T-cells, thereby inhibiting T-cell activation and downregulating autoimmune inflammation.",
    source: "FDA Center for Drug Evaluation and Research (Application No. 125118) / DrugBank DB01281"
  },
  {
    name: "Adalimumab",
    brandName: "Humira",
    class: "Anti-TNF Monoclonal Antibody (IgG1)",
    disease: "Rheumatoid Arthritis, Crohn's Disease, Plaque Psoriasis, Ankylosing Spondylitis",
    targetProtein: "Tumor Necrosis Factor-alpha (TNF-α)",
    description: "Adalimumab is a recombinant human IgG1 monoclonal antibody that binds specifically to tumor necrosis factor-alpha (TNF-α). By neutralizing soluble and transmembrane TNF-α, it blocks interaction with p55 and p75 TNF receptors, halting downstream inflammatory cytokine cascades.",
    source: "FDA Approved Label Reference (BLA 125057) / DrugBank DB00051"
  },
  {
    name: "Aflibercept",
    brandName: "Eylea / Zaltrap",
    class: "Recombinant Fusion Protein (VEGFR domains / Fc)",
    disease: "Neovascular Macular Degeneration, Metastatic Colorectal Cancer",
    targetProtein: "VEGF-A, VEGF-B, and Placental Growth Factor (PlGF)",
    description: "Aflibercept is a recombinant fusion protein consisting of portions of the human VEGF receptor 1 and receptor 2 extracellular domains fused to the Fc portion of human IgG1. It acts as a soluble decoy receptor that binds VEGF-A, VEGF-B, and PlGF, inhibiting binding and activation of cognate VEGF receptors.",
    source: "FDA Center for Drug Evaluation (Application BLA 125387) / DrugBank DB08885"
  },
  {
    name: "Aldesleukin",
    brandName: "Proleukin",
    class: "Recombinant Interleukin-2 (Cytokine)",
    disease: "Metastatic Renal Cell Carcinoma, Metastatic Melanoma",
    targetProtein: "Interleukin-2 Receptor complex (IL2R)",
    description: "Aldesleukin is a recombinant human interleukin-2 (IL-2) analog. It binds to the IL-2 receptor complex to stimulate immunological cascades, increasing T-cell and natural killer (NK) cell proliferation, enhancing cytolytic activity against cancer cells.",
    source: "FDA Oncology Therapeutics Database / DrugBank DB00041"
  },
  {
    name: "Alemtuzumab",
    brandName: "Lemtrada / Campath",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "B-cell Chronic Lymphocytic Leukemia, Relapsing Multiple Sclerosis",
    targetProtein: "CD52 antigen",
    description: "Alemtuzumab is a recombinant DNA-derived humanized monoclonal IgG1 kappa antibody that targets the CD52 cell-surface antigen on B and T lymphocytes, monocytes, macrophages, and NK cells. Binding induces antibody-dependent lysis, leading to targeted cell depletion.",
    source: "FDA Approved Drug Labeling (BLA 103974) / DrugBank DB00087"
  },
  {
    name: "Alglucosidase alfa",
    brandName: "Myozyme / Lumizyme",
    class: "Recombinant Lysosomal Glycoprotein (Enzyme)",
    disease: "Pompe Disease (Acid Maltase Deficiency)",
    targetProtein: "Lysosomal Acid alpha-Glucosidase (GAA)",
    description: "Alglucosidase alfa is a recombinant human acid alpha-glucosidase enzyme. It provides enzyme replacement therapy to degrade lysosomal glycogen, preventing glycogen accumulation in cardiac and skeletal muscle tissue.",
    source: "FDA Orphan Drug Approval (BLA 125141) / DrugBank DB01278"
  },
  {
    name: "Alteplase",
    brandName: "Activase",
    class: "Recombinant Tissue Plasminogen Activator (t-PA)",
    disease: "Acute Ischemic Stroke, Acute Myocardial Infarction, Pulmonary Embolism",
    targetProtein: "Plasminogen",
    description: "Alteplase is a recombinant human tissue plasminogen activator glycoprotein. It binds selectively to fibrin inside thrombi and converts plasminogen to active plasmin, leading to targeted fibrin degradation and clot dissolution.",
    source: "FDA Medical Review (BLA 103172) / DrugBank DB00009"
  },
  {
    name: "Anakinra",
    brandName: "Kineret",
    class: "Recombinant IL-1 Receptor Antagonist",
    disease: "Rheumatoid Arthritis, Neonatal-Onset Multisystem Inflammatory Disease",
    targetProtein: "Interleukin-1 Receptor Type I (IL-1R1)",
    description: "Anakinra is a recombinant, non-glycosylated form of the human interleukin-1 receptor antagonist (IL-1Ra). It binds competitively to the IL-1 receptor, blocking both IL-1 alpha and IL-1 beta signaling to control inflammatory joint destruction.",
    source: "FDA CDER Drug Database (Application No. 103950) / DrugBank DB00026"
  },
  {
    name: "Avelumab",
    brandName: "Bavencio",
    class: "Human Monoclonal Antibody (IgG1 / Checkpoint)",
    disease: "Merkel Cell Carcinoma, Urothelial Carcinoma",
    targetProtein: "Programmed Death-Ligand 1 (PD-L1)",
    description: "Avelumab is a human IgG1 monoclonal antibody that binds to PD-L1, blocking its interaction with PD-1 and B7.1 receptors on T-cells. This inhibits tumor-mediated immunosuppression and restores antitumor cytotoxic T-cell activity.",
    source: "FDA Hematology/Oncology Approval Database (BLA 761049) / DrugBank DB11795"
  },
  {
    name: "Basiliximab",
    brandName: "Simulect",
    class: "Chimeric Monoclonal Antibody (IgG1)",
    disease: "Prophylaxis of Acute Organ Rejection in Renal Transplantation",
    targetProtein: "IL-2 Receptor alpha subunit (CD25)",
    description: "Basiliximab is a chimeric monoclonal IgG1 antibody that binds specifically to the IL-2 receptor alpha chain (CD25) on activated T-lymphocytes. This competitively blocks IL-2-mediated T-cell proliferation, preventing acute graft rejection.",
    source: "FDA Approved Product Labeling (BLA 103764) / DrugBank DB00074"
  },
  {
    name: "Belatacept",
    brandName: "Nulojix",
    class: "Recombinant Fusion Protein (CTLA-4 / Fc Variant)",
    disease: "Prophylaxis of Kidney Transplant Rejection",
    targetProtein: "CD80 and CD86 ligands",
    description: "Belatacept is a soluble recombinant fusion protein consisting of the extracellular domain of human CTLA-4 linked to the Fc portion of IgG1, modified with two amino acid substitutions to increase binding affinity to CD80 and CD86 relative to parent abatacept.",
    source: "FDA CDER Approval (BLA 125288) / DrugBank DB01282"
  },
  {
    name: "Belimumab",
    brandName: "Benlysta",
    class: "Human Monoclonal Antibody (IgG1 lambda)",
    disease: "Systemic Lupus Erythematosus (SLE), Lupus Nephritis",
    targetProtein: "B-lymphocyte Stimulator (BAFF / BLyS)",
    description: "Belimumab is a human IgG1 lambda monoclonal antibody that binds specifically to soluble human B-lymphocyte stimulator protein (BLyS). By preventing BLyS binding to its receptors, it inhibits B-cell survival and reduces autoantibody production.",
    source: "FDA Approved Labeling (BLA 125370) / DrugBank DB08879"
  },
  {
    name: "Bevacizumab",
    brandName: "Avastin",
    class: "Humanized Monoclonal Antibody (IgG1 / VEGF)",
    disease: "Colorectal Cancer, Non-Small Cell Lung Cancer, Glioblastoma",
    targetProtein: "Vascular Endothelial Growth Factor A (VEGF-A)",
    description: "Bevacizumab is a recombinant humanized monoclonal antibody that binds to VEGF-A. It prevents VEGF-A from interacting with its receptors (Flt-1 and KDR) on endothelial cells, inhibiting tumor angiogenesis and vascular proliferation.",
    source: "FDA Approved Biologics Catalog (BLA 125085) / DrugBank DB00112"
  },
  {
    name: "Brentuximab vedotin",
    brandName: "Adcetris",
    class: "Antibody-Drug Conjugate (ADC)",
    disease: "Hodgkin Lymphoma, Systemic Anaplastic Large Cell Lymphoma",
    targetProtein: "CD30 antigen (fused to Monomethyl Auristatin E)",
    description: "Brentuximab vedotin is an ADC comprising a chimeric IgG1 anti-CD30 antibody conjugated to the microtubule-disrupting agent monomethyl auristatin E (MMAE). Upon internalization, MMAE is cleaved, binding tubulin and inducing G2/M cell cycle arrest.",
    source: "FDA Oncology Drug Database (BLA 125388) / DrugBank DB08880"
  },
  {
    name: "Brovalumab",
    brandName: "Siliq",
    class: "Human Monoclonal Antibody (IgG2)",
    disease: "Moderate-to-Severe Plaque Psoriasis",
    targetProtein: "Interleukin-17 Receptor A (IL-17RA)",
    description: "Brovalumab is a human IgG2 monoclonal antibody that binds with high affinity to IL-17RA, blocking the biological activity of IL-17A, IL-17F, and IL-17A/F heterodimers, inhibiting the inflammatory pathways that drive plaque psoriasis.",
    source: "FDA Approved Drug Products (BLA 761032) / DrugBank DB11574"
  },
  {
    name: "Canakinumab",
    brandName: "Ilaris",
    class: "Human Monoclonal Antibody (IgG1 / Cytokine)",
    disease: "Cryopyrin-Associated Periodic Syndromes, Juvenile Idiopathic Arthritis",
    targetProtein: "Interleukin-1 beta (IL-1β)",
    description: "Canakinumab is a fully human IgG1 monoclonal antibody that binds specifically to human interleukin-1 beta (IL-1β). It neutralizes IL-1β to block its interaction with IL-1 receptors, dampening systemic inflammatory cascades.",
    source: "FDA CDER Biologics Review (BLA 125319) / DrugBank DB06168"
  },
  {
    name: "Certolizumab pegol",
    brandName: "Cimzia",
    class: "Pegylated Fab' Monoclonal Antibody Fragment",
    disease: "Crohn's Disease, Rheumatoid Arthritis, Ankylosing Spondylitis",
    targetProtein: "Tumor Necrosis Factor-alpha (TNF-α)",
    description: "Certolizumab pegol is a recombinant humanized Fab' antibody fragment conjugated to polyethylene glycol (PEG). It neutralizes membrane-bound and soluble TNF-alpha without inducing antibody-dependent cellular cytotoxicity due to the lack of an Fc region.",
    source: "FDA Approved Drug Database (BLA 125160) / DrugBank DB08904"
  },
  {
    name: "Cetuximab",
    brandName: "Erbitux",
    class: "Chimeric Monoclonal Antibody (IgG1 / EGFR)",
    disease: "Colorectal Cancer, Head and Neck Squamous Cell Carcinoma",
    targetProtein: "Epidermal Growth Factor Receptor (EGFR / ErbB-1)",
    description: "Cetuximab is a chimeric monoclonal antibody that binds specifically to the extracellular domain of EGFR. This blocks ligand binding and receptor dimerization, inhibiting downstream cell survival and cell proliferation signaling.",
    source: "FDA Approved Therapeutics (BLA 103979) / DrugBank DB00002"
  },
  {
    name: "Darbepoetin alfa",
    brandName: "Aranesp",
    class: "Erythropoiesis-Stimulating Agent (Recombinant Protein)",
    disease: "Anemia of Chronic Kidney Disease or Chemotherapy",
    targetProtein: "Erythropoietin Receptor (EPOR)",
    description: "Darbepoetin alfa is an erythropoietin-stimulating protein containing five N-linked carbohydrate chains (two more than recombinant erythropoietin), resulting in an increased terminal half-life and greater in vivo activity.",
    source: "FDA Reference Label (BLA 103951) / DrugBank DB00012"
  },
  {
    name: "Denosumab",
    brandName: "Prolia / Xgeva",
    class: "Human Monoclonal Antibody (IgG2)",
    disease: "Osteoporosis, Giant Cell Tumor of Bone, Bone Metastases prevention",
    targetProtein: "RANK Ligand (RANKL)",
    description: "Denosumab is a human IgG2 monoclonal antibody that binds to RANKL. By blocking RANKL from binding to its receptor RANK on osteoclasts, it inhibits osteoclast formation, function, and survival, reducing bone resorption.",
    source: "FDA Oncology and Bone Products (BLA 125320) / DrugBank DB06643"
  },
  {
    name: "Dornase alfa",
    brandName: "Pulmozyme",
    class: "Recombinant Human Deoxyribonuclease I (rhDNase)",
    disease: "Pulmonary Management in Cystic Fibrosis",
    targetProtein: "Extracellular DNA polymers in sputum",
    description: "Dornase alfa is a recombinant human deoxyribonuclease I enzyme that selectively cleaves extracellular DNA in the purulent pulmonary secretions of cystic fibrosis patients, reducing sputum viscosity and improving lung function.",
    source: "FDA Drug Approval Files (BLA 103756) / DrugBank DB00003"
  },
  {
    name: "Dupilumab",
    brandName: "Dupixent",
    class: "Human Monoclonal Antibody (IgG4)",
    disease: "Atopic Dermatitis, Moderate-to-Severe Asthma, Chronic Rhinosinusitis",
    targetProtein: "IL-4 Receptor alpha subunit (IL-4Rα)",
    description: "Dupilumab is a human IgG4 monoclonal antibody that binds to IL-4Rα. It inhibits IL-4 and IL-13 signaling pathways, downregulating the Type 2 helper T-cell (Th2) inflammatory responses associated with atopic diseases.",
    source: "FDA Approved Biologics List (BLA 761055) / DrugBank DB11602"
  },
  {
    name: "Eculizumab",
    brandName: "Soliris",
    class: "Humanized Monoclonal Antibody (IgG2/4 hybrid)",
    disease: "Paroxysmal Nocturnal Hemoglobinuria (PNH), Atypical Hemolytic Uremic Syndrome",
    targetProtein: "Complement Protein C5",
    description: "Eculizumab is a recombinant humanized monoclonal antibody that binds specifically to the complement protein C5. This prevents its cleavage to C5a and C5b, halting the assembly of the terminal membrane attack complex (MAC) and preventing intravascular hemolysis.",
    source: "FDA Orphan Drug Database (BLA 125156) / DrugBank DB01257"
  },
  {
    name: "Elotuzumab",
    brandName: "Empliciti",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "Multiple Myeloma",
    targetProtein: "SLAM Family Member 7 (SLAMF7 / CS1)",
    description: "Elotuzumab is a humanized IgG1 monoclonal antibody targeting SLAMF7, a glycoprotein highly expressed on myeloma cells and natural killer (NK) cells. It activates NK cells directly and tags myeloma cells for ADCC-mediated destruction.",
    source: "FDA Approved Drug Labeling (BLA 125550) / DrugBank DB11575"
  },
  {
    name: "Emapalumab",
    brandName: "Gamifant",
    class: "Human Monoclonal Antibody (IgG1 / Cytokine)",
    disease: "Primary Hemophagocytic Lymphohistiocytosis (HLH)",
    targetProtein: "Interferon gamma (IFN-γ)",
    description: "Emapalumab is a fully human IgG1 monoclonal antibody that binds to and neutralizes interferon gamma (IFN-γ). It is designed to control hyper-inflammatory immune cascades and tissue destruction in patients with HLH.",
    source: "FDA Center for Drug Evaluation and Research (BLA 761107) / DrugBank DB14566"
  },
  {
    name: "Epoetin alfa",
    brandName: "Epogen / Procrit",
    class: "Recombinant Human Erythropoietin (Glycoprotein)",
    disease: "Anemia due to Chronic Kidney Disease or Chemotherapy",
    targetProtein: "Erythropoietin Receptor (EPOR)",
    description: "Epoetin alfa is a recombinant 165-amino acid glycoprotein produced in mammalian cell culture. It binds to the erythropoietin receptor on bone marrow erythroid progenitor cells, stimulating cell proliferation and red blood cell production.",
    source: "FDA Drug Database (BLA 103234) / DrugBank DB00016"
  },
  {
    name: "Erenumab",
    brandName: "Aimovig",
    class: "Human Monoclonal Antibody (IgG2)",
    disease: "Preventative Treatment of Migraine",
    targetProtein: "Calcitonin Gene-Related Peptide (CGRP) Receptor",
    description: "Erenumab is a human IgG2 monoclonal antibody that binds to the CGRP receptor. It competitively blocks CGRP binding and receptor activation, inhibiting vasodilatory pathways implicated in migraine pathology.",
    source: "FDA Approved Therapeutics (BLA 761077) / DrugBank DB14041"
  },
  {
    name: "Etanercept",
    brandName: "Enbrel",
    class: "Recombinant Receptor-Fc Fusion Protein",
    disease: "Rheumatoid Arthritis, Plaque Psoriasis, Ankylosing Spondylitis",
    targetProtein: "Tumor Necrosis Factor alpha and beta (TNF-α and TNF-β)",
    description: "Etanercept is a dimeric fusion protein composed of the extracellular ligand-binding domain of human p75 TNF receptor linked to the Fc portion of human IgG1. It acts as a decoy receptor, preventing TNF binding and downstream signaling.",
    source: "FDA BLA Approved Labels (BLA 103777) / DrugBank DB00005"
  },
  {
    name: "Evolocumab",
    brandName: "Repatha",
    class: "Human Monoclonal Antibody (IgG2)",
    disease: "Hyperlipidemia, Homozygous Familial Hypercholesterolemia",
    targetProtein: "Proprotein Convertase Subtilisin/Kexin Type 9 (PCSK9)",
    description: "Evolocumab is a human IgG2 monoclonal antibody that binds to PCSK9. By preventing PCSK9-mediated degradation of LDL receptors (LDLR) on hepatocytes, it increases LDLR availability to clear systemic LDL cholesterol.",
    source: "FDA Approved Biologics Database (BLA 125522) / DrugBank DB09035"
  },
  {
    name: "Filgrastim",
    brandName: "Neupogen",
    class: "Recombinant Granulocyte Colony-Stimulating Factor",
    disease: "Chemotherapy-Induced Neutropenia, Myeloid Reconstitution",
    targetProtein: "Granulocyte Colony-Stimulating Factor Receptor (CSF3R)",
    description: "Filgrastim is a recombinant, non-glycosylated 175-amino acid protein. It binds to the G-CSF receptor on neutrophil progenitor cells in the bone marrow, stimulating cell proliferation, differentiation, and end-cell activation.",
    source: "FDA Approved Products Database (BLA 103353) / DrugBank DB00099"
  },
  {
    name: "Follitropin alfa",
    brandName: "Gonal-F",
    class: "Recombinant Follicle-Stimulating Hormone (Hormone)",
    disease: "Infertility, Induction of Ovulation, Spermatogenesis",
    targetProtein: "Follicle-Stimulating Hormone Receptor (FSHR)",
    description: "Follitropin alfa is a recombinant human FSH glycoprotein. It binds to FSH receptors on ovarian granulosa cells (or testicular Sertoli cells), stimulating follicular development, estrogen secretion, and spermatogenesis.",
    source: "FDA Center for Drug Evaluation (NDA 020378) / DrugBank DB00066"
  },
  {
    name: "Galsulfase",
    brandName: "Naglazyme",
    class: "Recombinant Lysosomal Glycoprotein (Enzyme)",
    disease: "Mucopolysaccharidosis VI (Maroteaux-Lamy Syndrome)",
    targetProtein: "N-acetylgalactosamine 4-sulfatase (Arylsulfatase B)",
    description: "Galsulfase is a recombinant form of Arylsulfatase B. It acts as enzyme replacement therapy to degrade lysosomal glycosaminoglycans, preventing progressive multiorgan storage pathologies.",
    source: "FDA Orphan Drug Registries (BLA 125046) / DrugBank DB01279"
  },
  {
    name: "Glucagon",
    brandName: "GlucaGen",
    class: "Recombinant Polypeptide Hormone",
    disease: "Severe Hypoglycemia in Patients with Diabetes",
    targetProtein: "Glucagon Receptor (GCGR)",
    description: "Glucagon is a recombinant 29-amino acid polypeptide hormone identical to human pancreatic glucagon. It binds to the glucagon receptor, activating adenylate cyclase to promote hepatic glycogenolysis and gluconeogenesis, elevating blood glucose.",
    source: "FDA Approved Label Database (NDA 020928) / DrugBank DB00040"
  },
  {
    name: "Guselkumab",
    brandName: "Tremfya",
    class: "Human Monoclonal Antibody (IgG1)",
    disease: "Moderate-to-Severe Plaque Psoriasis, Psoriatic Arthritis",
    targetProtein: "Interleukin-23 p19 subunit",
    description: "Guselkumab is a human IgG1 monoclonal antibody that binds to the p19 subunit of interleukin-23 (IL-23). It blocks IL-23 interaction with the IL-23 receptor, preventing downstream release of pro-inflammatory cytokines like IL-17 and IL-22.",
    source: "FDA Approved Biologics Registry (BLA 761061) / DrugBank DB12802"
  },
  {
    name: "Idarucizumab",
    brandName: "Praxbind",
    class: "Humanized Monoclonal Antibody Fab Fragment",
    disease: "Reversal of the Anticoagulant Effects of Dabigatran",
    targetProtein: "Dabigatran",
    description: "Idarucizumab is a humanized monoclonal antibody Fab fragment that binds specifically to dabigatran with an affinity approximately 350 times greater than that of dabigatran for thrombin. It neutralizes the anticoagulant effect of dabigatran.",
    source: "FDA Center for Drug Evaluation (BLA 125584) / DrugBank DB09138"
  },
  {
    name: "Imiglucerase",
    brandName: "Cerezyme",
    class: "Recombinant Lysosomal Glucocerebrosidase (Enzyme)",
    disease: "Gaucher Disease Type 1",
    targetProtein: "Lysosomal beta-Glucocerebrosidase (GBA)",
    description: "Imiglucerase is an analog of the human enzyme beta-glucocerebrosidase produced by recombinant DNA technology. It acts as enzyme replacement therapy to hydrolyze glucocerebroside into glucose and ceramide, preventing lipid accumulation in macrophages.",
    source: "FDA Approved Drug Products (NDA 020367) / DrugBank DB00053"
  },
  {
    name: "Infliximab",
    brandName: "Remicade",
    class: "Chimeric Monoclonal Antibody (IgG1)",
    disease: "Crohn's Disease, Ulcerative Colitis, Rheumatoid Arthritis",
    targetProtein: "Tumor Necrosis Factor-alpha (TNF-α)",
    description: "Infliximab is a chimeric IgG1 monoclonal antibody that binds with high affinity to both soluble and transmembrane forms of TNF-α. It neutralizes TNF-α to downregulate autoimmune mucosal and joint tissue damage.",
    source: "FDA CDER Approval (BLA 103772) / DrugBank DB00065"
  },
  {
    name: "Insulin aspart",
    brandName: "NovoLog",
    class: "Recombinant Fast-Acting Human Insulin Analogue",
    disease: "Diabetes Mellitus (Type 1 and Type 2)",
    targetProtein: "Insulin Receptor (INSR)",
    description: "Insulin aspart is a fast-acting insulin analogue created by substituting proline at position B28 with aspartic acid. This reduces hexamer formation, leading to rapid absorption and quicker postprandial glucose regulation.",
    source: "FDA Approved Product Catalog (NDA 020986) / DrugBank DB00130"
  },
  {
    name: "Insulin detemir",
    brandName: "Levemir",
    class: "Recombinant Long-Acting Human Insulin Analogue",
    disease: "Diabetes Mellitus (Type 1 and Type 2)",
    targetProtein: "Insulin Receptor (INSR)",
    description: "Insulin detemir is a long-acting insulin analogue where threonine at B30 is omitted and a C14 fatty acid chain (myristic acid) is attached to lysine B29, promoting self-association and albumin binding for a prolonged action profile.",
    source: "FDA CDER Drug Database (NDA 021536) / DrugBank DB01306"
  },
  {
    name: "Insulin glargine",
    brandName: "Lantus",
    class: "Recombinant Long-Acting Human Insulin Analogue",
    disease: "Diabetes Mellitus (Type 1 and Type 2)",
    targetProtein: "Insulin Receptor (INSR)",
    description: "Insulin glargine is designed by substituting asparagine at A21 with glycine and adding two arginines to the B-chain terminus. This shifts the isoelectric point, causing microprecipitation at physiological pH for slow release.",
    source: "FDA CDER Drug Approval Database (NDA 021081) / DrugBank DB00047"
  },
  {
    name: "Insulin lispro",
    brandName: "Humalog",
    class: "Recombinant Fast-Acting Human Insulin Analogue",
    disease: "Diabetes Mellitus (Type 1 and Type 2)",
    targetProtein: "Insulin Receptor (INSR)",
    description: "Insulin lispro is a rapid-acting analogue in which the proline at position B28 and lysine at B29 are reversed, destabilizing hexamer formation to accelerate absorption and glucose clearance.",
    source: "FDA CDER Reference (NDA 020563) / DrugBank DB00046"
  },
  {
    name: "Interferon alfa-2b",
    brandName: "Intron A",
    class: "Recombinant Interferon (Cytokine)",
    disease: "Hairy Cell Leukemia, Melanoma, Chronic Hepatitis B and C",
    targetProtein: "Interferon alpha/beta Receptor (IFNAR1/2)",
    description: "Interferon alfa-2b is a recombinant, non-glycosylated 165-amino acid cytokine. It binds to heterodimeric cell-surface interferon receptors, activating JAK-STAT signaling to induce antiproliferative, antiviral, and immunomodulatory gene transcription.",
    source: "FDA approved labeling (BLA 103385) / DrugBank DB00019"
  },
  {
    name: "Interferon beta-1a",
    brandName: "Avonex / Rebif",
    class: "Recombinant Glycoprotein (Cytokine)",
    disease: "Relapsing Forms of Multiple Sclerosis (MS)",
    targetProtein: "Interferon alpha/beta Receptor (IFNAR1/2)",
    description: "Interferon beta-1a is a 166-amino acid glycoprotein produced in mammalian cells. It binds to the interferon alpha/beta receptor, initiating immunomodulatory cascades that downregulate inflammatory cytokines and restrict leukocyte blood-brain barrier migration.",
    source: "FDA Approved Biologics List (BLA 103628) / DrugBank DB00060"
  },
  {
    name: "Interferon beta-1b",
    brandName: "Betaseron / Extavia",
    class: "Recombinant Interferon (Cytokine)",
    disease: "Relapsing-Remitting Multiple Sclerosis (MS)",
    targetProtein: "Interferon alpha/beta Receptor (IFNAR1/2)",
    description: "Interferon beta-1b is a purified 165-amino acid recombinant protein produced in E. coli. It is engineered with a serine substitution at position 17 to maintain structural stability, and binds to cell-surface IFNAR receptors to regulate interferon-responsive gene networks.",
    source: "FDA CDER Approval Database (BLA 103471) / DrugBank DB00068"
  },
  {
    name: "Interferon gamma-1b",
    brandName: "Actimmune",
    class: "Recombinant Interferon (Cytokine)",
    disease: "Infections Reduction in Chronic Granulomatous Disease",
    targetProtein: "Interferon gamma Receptor complex (IFNGR1/2)",
    description: "Interferon gamma-1b is a recombinant, non-glycosylated 140-amino acid homodimeric protein. It binds to cell-surface interferon-gamma receptors, activating macrophage phagocytic clearance and oxidative burst function.",
    source: "FDA Approved Biologics Registry (BLA 103393) / DrugBank DB00078"
  },
  {
    name: "Ipilimumab",
    brandName: "Yervoy",
    class: "Human Monoclonal Antibody (IgG1 / Checkpoint)",
    disease: "Unresectable or Metastatic Melanoma",
    targetProtein: "Cytotoxic T-Lymphocyte-Associated Antigen 4 (CTLA-4)",
    description: "Ipilimumab is a recombinant human IgG1 monoclonal antibody that binds to CTLA-4. By blocking CTLA-4 interactions with CD80/CD86 ligands, it prevents inhibitory signaling in T-cells, enhancing immune-mediated anti-tumor action.",
    source: "FDA Oncology Drug Approval Files (BLA 125377) / DrugBank DB06186"
  },
  {
    name: "Laronidase",
    brandName: "Aldurazyme",
    class: "Recombinant Lysosomal Glycoprotein (Enzyme)",
    disease: "Mucopolysaccharidosis I (Hurler / Scheie Syndrome)",
    targetProtein: "Alpha-L-iduronidase (IDUA)",
    description: "Laronidase is a recombinant form of the human enzyme alpha-L-iduronidase. It acts as enzyme replacement therapy to degrade lysosomal dermatan sulfate and heparan sulfate, alleviating disease manifestations in viscera and connective tissues.",
    source: "FDA Orphan Drug designations (BLA 125075) / DrugBank DB00090"
  },
  {
    name: "Mepolizumab",
    brandName: "Nucala",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "Severe Eosinophilic Asthma",
    targetProtein: "Interleukin-5 (IL-5)",
    description: "Mepolizumab is a humanized IgG1 kappa monoclonal antibody that binds specifically to IL-5, blocking its interaction with the IL-5 receptor complex on eosinophils. This reduces eosinophil production, survival, and tissue infiltration.",
    source: "FDA Approved Drug Products (BLA 125526) / DrugBank DB09289"
  },
  {
    name: "Natalizumab",
    brandName: "Tysabri",
    class: "Humanized Monoclonal Antibody (IgG4)",
    disease: "Relapsing Multiple Sclerosis, Crohn's Disease",
    targetProtein: "Alpha-4 integrin (α4β1 / α4β7)",
    description: "Natalizumab is a recombinant humanized monoclonal antibody that binds to the alpha-4 integrin subunit. This blocks leukocyte adhesion to vascular cell adhesion molecule-1 (VCAM-1), preventing inflammatory cell extravasation into the CNS.",
    source: "FDA Approved Product Labeling (BLA 125104) / DrugBank DB00128"
  },
  {
    name: "Necitumumab",
    brandName: "Portrazza",
    class: "Human Monoclonal Antibody (IgG1)",
    disease: "Squamous Non-Small Cell Lung Cancer (NSCLC)",
    targetProtein: "Epidermal Growth Factor Receptor (EGFR)",
    description: "Necitumumab is a recombinant human IgG1 monoclonal antibody that binds to EGFR. It blocks EGFR ligand binding and receptor internalization, triggering downstream growth arrest and antibody-dependent cellular cytotoxicity.",
    source: "FDA Approved Drugs Catalog (BLA 125547) / DrugBank DB09054"
  },
  {
    name: "Nivolumab",
    brandName: "Opdivo",
    class: "Human Monoclonal Antibody (IgG4 / Checkpoint)",
    disease: "Melanoma, Non-Small Cell Lung Cancer, Renal Cell Carcinoma",
    targetProtein: "Programmed Death-1 (PD-1) Receptor",
    description: "Nivolumab is a human IgG4 monoclonal antibody that targets PD-1. It blocks receptor interaction with ligands PD-L1 and PD-L2, preventing inhibitory checkpoint signals in T-cells and enabling adaptive anti-tumor clearance.",
    source: "FDA approved oncology labels (BLA 125554) / DrugBank DB09035"
  },
  {
    name: "Nonacog alfa",
    brandName: "BeneFix",
    class: "Recombinant Coagulation Factor IX (Glycoprotein)",
    disease: "Hemophilia B (Christmas Disease)",
    targetProtein: "Coagulation Factor IX",
    description: "Nonacog alfa is a recombinant human coagulation factor IX glycoprotein. It replaces missing factor IX to activate coagulation factor X in the intrinsic pathway, promoting fibrin clot formation and controlling bleeding.",
    source: "FDA approved labeling (BLA 103674) / DrugBank DB00104"
  },
  {
    name: "Obinutuzumab",
    brandName: "Gazyva",
    class: "Glycoengineered Monoclonal Antibody (IgG1)",
    disease: "Chronic Lymphocytic Leukemia, Follicular Lymphoma",
    targetProtein: "CD20 antigen on B-cells",
    description: "Obinutuzumab is a glycoengineered, Type II anti-CD20 monoclonal antibody. It binds to CD20 to induce direct non-apoptotic cell death and enhanced antibody-dependent cellular cytotoxicity (ADCC) relative to rituximab.",
    source: "FDA Center for Drug Evaluation (BLA 125407) / DrugBank DB08906"
  },
  {
    name: "Ocrelizumab",
    brandName: "Ocrevus",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "Relapsing or Primary Progressive Multiple Sclerosis",
    targetProtein: "CD20 antigen on B-cells",
    description: "Ocrelizumab is a humanized IgG1 monoclonal antibody targeting CD20 on B-lymphocytes. By binding to CD20, it triggers antibody-dependent cellular cytolysis and complement-dependent lysis to deplete circulating B-cells driving MS pathology.",
    source: "FDA CDER Approval Database (BLA 761038) / DrugBank DB11579"
  },
  {
    name: "Octocog alfa",
    brandName: "Kogenate / Recombinate",
    class: "Recombinant Coagulation Factor VIII (Glycoprotein)",
    disease: "Hemophilia A (Factor VIII Deficiency)",
    targetProtein: "Coagulation Factor VIII",
    description: "Octocog alfa is a recombinant human coagulation factor VIII. It acts as an essential cofactor for Factor IXa in activating Factor X to Factor Xa in the blood clotting cascade, maintaining systemic hemostasis.",
    source: "FDA approved labeling (BLA 103592) / DrugBank DB00105"
  },
  {
    name: "Omalizumab",
    brandName: "Xolair",
    class: "Humanized Monoclonal Antibody (IgG1 kappa)",
    disease: "Allergic Asthma, Chronic Spontaneous Urticaria",
    targetProtein: "Immunoglobulin E (IgE)",
    description: "Omalizumab is a humanized IgG1 monoclonal antibody that binds specifically to the Fc region of free IgE. This prevents IgE from binding to the high-affinity IgE receptor on mast cells and basophils, suppressing immediate hypersensitivity cascades.",
    source: "FDA Approved Biologics List (BLA 103976) / DrugBank DB00100"
  },
  {
    name: "Palivizumab",
    brandName: "Synagis",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "RSV Lower Respiratory Tract Disease Prophylaxis",
    targetProtein: "Respiratory Syncytial Virus (RSV) F Protein",
    description: "Palivizumab is a humanized monoclonal IgG1 antibody that binds to the A antigenic site of the fusion (F) protein of RSV, neutralizing the virus and inhibiting cell fusion to prevent lower respiratory tract infections in high-risk infants.",
    source: "FDA CDER Drug Database (BLA 103770) / DrugBank DB00084"
  },
  {
    name: "Panitumumab",
    brandName: "Vectibix",
    class: "Human Monoclonal Antibody (IgG2)",
    disease: "EGFR-Expressing Metastatic Colorectal Cancer",
    targetProtein: "Epidermal Growth Factor Receptor (EGFR)",
    description: "Panitumumab is a fully human IgG2 monoclonal antibody that binds with high affinity to EGFR. It inhibits receptor phosphorylation and downstream signaling cascades, slowing tumor cell proliferation and survival.",
    source: "FDA Approved Product Listings (BLA 125147) / DrugBank DB01269"
  },
  {
    name: "Pegademase bovine",
    brandName: "Adagen",
    class: "Modified Bovine Enzyme conjugate",
    disease: "Adenosine Deaminase Deficiency SCID",
    targetProtein: "Adenosine Deaminase (ADA)",
    description: "Pegademase bovine is a conjugate of monomethoxypolyethylene glycol (PEG) and adenosine deaminase (ADA) extracted from bovine intestine. It provides exogenous ADA activity to hydrolyze toxic metabolites in lymphocytes, restoring cell viability.",
    source: "FDA Approved Drug Products / DrugBank DB00017"
  },
  {
    name: "Pegaspargase",
    brandName: "Oncaspar",
    class: "PEGylated Recombinant L-Asparaginase (Enzyme)",
    disease: "Acute Lymphoblastic Leukemia (ALL)",
    targetProtein: "L-Asparagine amino acid",
    description: "Pegaspargase is L-asparaginase covalently conjugated to monomethoxypolyethylene glycol (PEG). It degrades circulating L-asparagine, depriving leukemic lymphoblasts of an essential amino acid and inducing tumor cell apoptosis.",
    source: "FDA Oncology Drug Database (BLA 103416) / DrugBank DB00023"
  },
  {
    name: "Pegfilgrastim",
    brandName: "Neulasta",
    class: "PEGylated Recombinant G-CSF",
    disease: "Chemotherapy-Induced Neutropenia",
    targetProtein: "Granulocyte Colony-Stimulating Factor Receptor (CSF3R)",
    description: "Pegfilgrastim is a covalent conjugate of recombinant human G-CSF (filgrastim) and monomethoxypolyethylene glycol. The PEG moiety reduces renal clearance, prolonging clinical half-life and extending myeloid progenitor cell stimulation.",
    source: "FDA Approved Drugs Registry (BLA 125031) / DrugBank DB00010"
  },
  {
    name: "Pembrolizumab",
    brandName: "Keytruda",
    class: "Humanized Monoclonal Antibody (IgG4 / Checkpoint)",
    disease: "Melanoma, Non-Small Cell Lung Cancer, Head and Neck Cancer",
    targetProtein: "Programmed Death-1 (PD-1) Receptor",
    description: "Pembrolizumab is a humanized monoclonal IgG4 antibody that blocks PD-1 receptor activation, preventing tumor-mediated inactivation of circulating cytotoxic T-cells.",
    source: "FDA Center for Drug Evaluation (BLA 125514) / DrugBank DB09037"
  },
  {
    name: "Ranibizumab",
    brandName: "Lucentis",
    class: "Humanized Monoclonal Antibody Fab Fragment",
    disease: "Neovascular Macular Degeneration (AMD), Diabetic Retinopathy",
    targetProtein: "Vascular Endothelial Growth Factor A (VEGF-A)",
    description: "Ranibizumab is a recombinant humanized IgG1 monoclonal antibody Fab fragment. It binds to VEGF-A to prevent receptor activation on vascular endothelial cells, limiting choroidal neovascularization.",
    source: "FDA Approved Biologics Catalog (BLA 125156) / DrugBank DB01270"
  },
  {
    name: "Rasburicase",
    brandName: "Elitek",
    class: "Recombinant Urate Oxidase (Enzyme)",
    disease: "Hyperuricemia due to Tumor Lysis Syndrome",
    targetProtein: "Uric acid",
    description: "Rasburicase is a recombinant urate-oxidase enzyme. It catalyzes enzymatic oxidation of uric acid into allantoin, a highly soluble metabolite easily excreted by the kidneys, protecting oncology patients from renal failure.",
    source: "FDA Center for Drug Evaluation (NDA 021281) / DrugBank DB00080"
  },
  {
    name: "Rilonacept",
    brandName: "Arcalyst",
    class: "Recombinant Receptor-Fc Fusion Protein",
    disease: "Cryopyrin-Associated Periodic Syndromes (CAPS)",
    targetProtein: "Interleukin-1 alpha and Interleukin-1 beta (IL-1α / IL-1β)",
    description: "Rilonacept is a dimeric fusion protein containing ligand-binding domains of the human IL-1 receptor and IL-1 receptor accessory protein linked to human IgG1 Fc. It acts as an IL-1 trap decoy receptor, neutralizing systemic cytokine signaling.",
    source: "FDA CDER Approval Database (BLA 125248) / DrugBank DB04865"
  },
  {
    name: "Rituximab",
    brandName: "Rituxan",
    class: "Chimeric Monoclonal Antibody (IgG1)",
    disease: "Non-Hodgkin Lymphoma, Chronic Lymphocytic Leukemia, Rheumatoid Arthritis",
    targetProtein: "CD20 antigen on B-cells",
    description: "Rituximab is a chimeric IgG1 anti-CD20 monoclonal antibody. It binds to CD20 on pre-B and mature B lymphocytes, recruiting complement-dependent cytotoxicity (CDC) and ADCC to deplete circulating B-cell populations.",
    source: "FDA Approved Biologics Database (BLA 103705) / DrugBank DB00073"
  },
  {
    name: "Sacrosidase",
    brandName: "Sucraid",
    class: "Purified Saccharomyces cerevisiae beta-fructofuranosidase",
    disease: "Congenital Sucrase-Isomaltase Deficiency (CSID)",
    targetProtein: "Dietary sucrose substrate",
    description: "Sacrosidase is a recombinant sucrase enzyme replacement derived from yeast. It breaks down sucrose into glucose and fructose in the gut, alleviating chronic malabsorptive diarrhea.",
    source: "FDA approved drugs database (NDA 020772) / DrugBank DB00095"
  },
  {
    name: "Sargramostim",
    brandName: "Leukine",
    class: "Recombinant Granulocyte-Macrophage Colony-Stimulating Factor",
    disease: "Myeloid Reconstitution, Fungal Infection Prophylaxis",
    targetProtein: "GM-CSF Receptor (CSF2R)",
    description: "Sargramostim is a recombinant human GM-CSF glycoprotein containing 127 amino acids. It binds to the GM-CSF receptor to stimulate bone marrow progenitor cells to divide and differentiate into granulocytes and macrophages.",
    source: "FDA CDER Drug Database (BLA 103478) / DrugBank DB00020"
  },
  {
    name: "Secukinumab",
    brandName: "Cosentyx",
    class: "Human Monoclonal Antibody (IgG1)",
    disease: "Moderate-to-Severe Plaque Psoriasis, Ankylosing Spondylitis",
    targetProtein: "Interleukin-17A (IL-17A)",
    description: "Secukinumab is a human IgG1 monoclonal antibody that binds to IL-17A. By neutralizing IL-17A, it prevents binding to the IL-17 receptor, blocking the release of pro-inflammatory cytokines and chemokines that drive psoriasis plaque formation.",
    source: "FDA Approved Drug Products (BLA 125504) / DrugBank DB09029"
  },
  {
    name: "Somatropin",
    brandName: "Genotropin / Humatrope",
    class: "Recombinant Growth Hormone (rHGH)",
    disease: "Growth Failure in Children, Growth Hormone Deficiency in Adults",
    targetProtein: "Growth Hormone Receptor (GHR)",
    description: "Somatropin is a recombinant 191-amino acid growth hormone identical to endogenous pituitary growth hormone. It binds to GHR dimer complexes, activating JAK-STAT signaling to stimulate muscle and skeletal growth.",
    source: "FDA approved drug product labels (NDA 020280) / DrugBank DB00052"
  },
  {
    name: "Teriparatide",
    brandName: "Forteo",
    class: "Recombinant Human Parathyroid Hormone Fragment (PTH 1-34)",
    disease: "Osteoporosis Treatment in Postmenopausal Women and Men",
    targetProtein: "Parathyroid Hormone Receptor 1 (PTH1R)",
    description: "Teriparatide is a recombinant protein comprising the active 34-amino acid N-terminal domain of parathyroid hormone. Intermittent administration stimulates osteoblastic bone formation, improving trabecular bone mass.",
    source: "FDA CDER Drug Listings (NDA 021197) / DrugBank DB00103"
  },
  {
    name: "Thyrotropin alfa",
    brandName: "Thyrogen",
    class: "Recombinant Thyroid-Stimulating Hormone (Hormone)",
    disease: "Diagnostic Tool for Thyroid Cancer Monitoring",
    targetProtein: "Thyrotropin Receptor (TSHR)",
    description: "Thyrotropin alfa is a recombinant human TSH glycoprotein. It binds to TSH receptors on thyroid epithelial cells, stimulating iodine uptake and release of thyroglobulin, facilitating metastatic thyroid tissue detection.",
    source: "FDA approved endocrinology products (NDA 020898) / DrugBank DB00062"
  },
  {
    name: "Tocilizumab",
    brandName: "Actemra",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "Rheumatoid Arthritis, Giant Cell Arteritis, Cytokine Release Syndrome",
    targetProtein: "Interleukin-6 Receptor (IL-6R)",
    description: "Tocilizumab is a recombinant humanized monoclonal antibody targeting the IL-6 receptor. It inhibits both soluble and membrane-bound IL-6 receptor signaling, mitigating autoimmune inflammatory joint and vascular destruction.",
    source: "FDA Approved Biologics List (BLA 125276) / DrugBank DB06273"
  },
  {
    name: "Trastuzumab",
    brandName: "Herceptin",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "HER2-Overexpressing Breast and Gastric Cancers",
    targetProtein: "HER2 / neu Receptor (ERBB2)",
    description: "Trastuzumab is a humanized monoclonal IgG1 antibody that binds extracellular domain IV of the HER2 receptor, blocking proliferation signaling and marking cells for ADCC clearance.",
    source: "FDA Approved Label Reference (BLA 103792) / DrugBank DB00072"
  },
  {
    name: "Ustekinumab",
    brandName: "Stelara",
    class: "Human Monoclonal Antibody (IgG1)",
    disease: "Plaque Psoriasis, Psoriatic Arthritis, Crohn's Disease",
    targetProtein: "Interleukin-12 and Interleukin-23 p40 subunit",
    description: "Ustekinumab is a human IgG1 monoclonal antibody targeting the shared p40 subunit of IL-12 and IL-23 cytokines. It prevents interactions with IL-12Rβ1 receptors, blocking helper T-cell activation.",
    source: "FDA CDER Approval listings (BLA 125261) / DrugBank DB05812"
  },
  {
    name: "Vedolizumab",
    brandName: "Entyvio",
    class: "Humanized Monoclonal Antibody (IgG1)",
    disease: "Moderate-to-Severe Ulcerative Colitis and Crohn's Disease",
    targetProtein: "Alpha-4 beta-7 integrin (α4β7)",
    description: "Vedolizumab is a humanized IgG1 monoclonal antibody targeting the gut-specific α4β7 integrin. By blocking α4β7 binding to mucosal addressin cell adhesion molecule-1 (MAdCAM-1), it restricts T-cell infiltration into mucosal tissue.",
    source: "FDA Approved Biologics Database (BLA 125477) / DrugBank DB09033"
  }
];

// NEW: Fetch all protein drugs from Firestore (seeding if empty)
export const getProteinDrugs = async () => {
  if (isLiveFirebase) {
    try {
      const qSnapshot = await getDocs(collection(db, 'protein_drugs'));
      const results = [];
      qSnapshot.forEach((doc) => {
        results.push({ id: doc.id, ...doc.data() });
      });

      if (results.length === 0) {
        console.log('No protein drugs in Firestore, seeding default protein drugs database...');
        const seedPromises = PROTEIN_DRUGS_SEED.map(drug => {
          return addDoc(collection(db, 'protein_drugs'), drug).then(docRef => ({
            id: docRef.id,
            ...drug
          }));
        });
        const seeded = await Promise.all(seedPromises);
        return seeded;
      }
      return results;
    } catch (error) {
      console.error('Error fetching protein drugs from Firestore', error);
      throw error;
    }
  } else {
    return new Promise((resolve) => {
      const saved = localStorage.getItem('ntd_protein_drugs');
      if (saved) {
        try {
          resolve(JSON.parse(saved));
        } catch (e) {
          resolve(PROTEIN_DRUGS_SEED.map((d, i) => ({ ...d, id: `drug-${i + 1}` })));
        }
      } else {
        const withIds = PROTEIN_DRUGS_SEED.map((d, i) => ({ ...d, id: `drug-${i + 1}` }));
        localStorage.setItem('ntd_protein_drugs', JSON.stringify(withIds));
        resolve(withIds);
      }
    });
  }
};

// Default sandbox configuration (editable via developer-admin)
export const DEFAULT_SANDBOX_CONFIG = {
  presetCompounds: [
    { name: 'Benznidazole (Reference)', smiles: 'O=C(NCC1=CC=CC=C1)CN2C=C(N=N2)[N+](=O)[O-]', description: 'Chagas disease WHO approved reference drug.' },
    { name: 'Miltefosine (Reference)', smiles: 'CCCCCCCCCCCCCO[P@@](=O)([O-])OCC[N+](C)(C)C', description: 'First oral drug for Leishmaniasis.' },
    { name: 'Fexinidazole (Reference)', smiles: 'CC1=NC=C(S1)C=NC2=CC=C(C=C2)S(=O)C', description: 'All-oral treatment for Sleeping Sickness.' },
    { name: 'CHEMBL332356 (AI Lead)', smiles: 'CNC(=O)C1=CC=C(C=C1)S(=O)(=O)NC2=NC=CC=N2', description: 'GNN predicted Cruzipain inhibitor.' }
  ],
  targetProteins: [
    { id: 'cruzipain', name: 'Cruzipain Protease (T. cruzi)', disease: 'Chagas disease', uniprot: 'P25779' },
    { id: 'reductase', name: 'Trypanothione Reductase (L. donovani)', disease: 'Leishmaniasis', uniprot: 'P39050' },
    { id: 'decarboxylase', name: 'Ornithine Decarboxylase (T. brucei)', disease: 'Sleeping Sickness', uniprot: 'P07803' },
    { id: 'cathepsin', name: 'Cathepsin L (Human Host Control)', disease: 'Host Safety', uniprot: 'P07711' }
  ],
  initialMatrix: [
    { name: 'Benznidazole', smiles: 'O=C(NCC...', cruzipain: 7.1, reductase: 4.8, decarboxylase: 4.2, cathepsin: 4.0 },
    { name: 'Miltefosine', smiles: 'CCCCCCC...', cruzipain: 5.0, reductase: 7.4, decarboxylase: 5.1, cathepsin: 4.5 },
    { name: 'Fexinidazole', smiles: 'CC1=NC...', cruzipain: 5.4, reductase: 5.0, decarboxylase: 6.8, cathepsin: 4.2 },
    { name: 'CHEMBL332356 (AI Lead)', smiles: 'CNC(=O)...', cruzipain: 8.4, reductase: 5.2, decarboxylase: 4.5, cathepsin: 3.8 },
    { name: 'CHEMBL290543 (AI Lead)', smiles: 'O=C(NC1...', cruzipain: 5.5, reductase: 9.1, decarboxylase: 5.0, cathepsin: 4.1 }
  ]
};

// Default app settings (navigation labels, hero text, etc.)
export const DEFAULT_APP_SETTINGS = {
  appName: 'NTD-Target',
  appTagline: 'AI Discovery Portal',
  navItems: [
    { path: '/', label: 'Dashboard', icon: 'LayoutDashboard' },
    { path: '/platform', label: 'Disease Platform', icon: 'Microscope' },
    { path: '/sandbox', label: 'Tools Sandbox', icon: 'FlaskConical' },
    { path: '/biologics', label: 'Biologics Registry', icon: 'BookOpen' },
    { path: '/profile', label: 'Profile', icon: 'User' }
  ],
  homeTitle: 'Screening Dashboard',
  homeSubtitle: 'Confidence-aware AlphaFold GNN pipeline for Neglected Tropical Diseases',
  platformTitle: 'NTD Disease Repository',
  platformSubtitle: 'Browse pathogen profiles, molecular structures, and drug discovery history',
  sandboxTitle: 'Computational Docking Sandbox',
  sandboxSubtitle: 'Interactive SMILES-based affinity simulation and selectivity heatmap',
  biologicsTitle: 'FDA Protein & Biologics Directory',
  biologicsSubtitle: 'Comprehensive registry of approved recombinant proteins and monoclonal antibodies'
};

const LOCAL_STORAGE_SANDBOX_KEY = 'ntd_sandbox_config';
const LOCAL_STORAGE_APP_SETTINGS_KEY = 'ntd_app_settings';

// --- ADMIN CRUD: Diseases ---
export const saveDisease = async (id, diseaseData) => {
  const data = { ...diseaseData, id };
  if (isLiveFirebase) {
    await setDoc(doc(db, 'diseases', id), data);
    return data;
  }
  const saved = localStorage.getItem('ntd_diseases');
  let map = saved ? JSON.parse(saved) : { ...DEFAULT_DISEASES };
  map[id] = data;
  localStorage.setItem('ntd_diseases', JSON.stringify(map));
  return data;
};

export const deleteDisease = async (id) => {
  if (isLiveFirebase) {
    await deleteDoc(doc(db, 'diseases', id));
  } else {
    const saved = localStorage.getItem('ntd_diseases');
    if (saved) {
      const map = JSON.parse(saved);
      delete map[id];
      localStorage.setItem('ntd_diseases', JSON.stringify(map));
    }
  }
  return id;
};

// --- ADMIN CRUD: Protein Drugs ---
export const saveProteinDrug = async (id, drugData) => {
  if (isLiveFirebase) {
    if (id) {
      await setDoc(doc(db, 'protein_drugs', id), drugData);
      return { id, ...drugData };
    }
    const docRef = await addDoc(collection(db, 'protein_drugs'), drugData);
    return { id: docRef.id, ...drugData };
  }
  const saved = localStorage.getItem('ntd_protein_drugs');
  let list = saved ? JSON.parse(saved) : [];
  if (id) {
    list = list.map(d => d.id === id ? { id, ...drugData } : d);
  } else {
    const newId = 'drug-' + Date.now();
    list.push({ id: newId, ...drugData });
    localStorage.setItem('ntd_protein_drugs', JSON.stringify(list));
    return { id: newId, ...drugData };
  }
  localStorage.setItem('ntd_protein_drugs', JSON.stringify(list));
  return { id, ...drugData };
};

export const deleteProteinDrug = async (id) => {
  if (isLiveFirebase) {
    await deleteDoc(doc(db, 'protein_drugs', id));
  } else {
    const saved = localStorage.getItem('ntd_protein_drugs');
    if (saved) {
      const list = JSON.parse(saved).filter(d => d.id !== id);
      localStorage.setItem('ntd_protein_drugs', JSON.stringify(list));
    }
  }
  return id;
};

// --- ADMIN CRUD: Proposal ---
export const saveProposal = async (proposalData) => {
  if (isLiveFirebase) {
    await setDoc(doc(db, 'proposals', 'dsa2_proposal'), proposalData);
    return proposalData;
  }
  localStorage.setItem('ntd_proposal', JSON.stringify(proposalData));
  return proposalData;
};

// --- ADMIN CRUD: Projects ---
export const getAllProjects = async () => {
  if (isLiveFirebase) {
    const querySnapshot = await getDocs(collection(db, 'projects'));
    const results = [];
    querySnapshot.forEach((d) => results.push({ id: d.id, ...d.data() }));
    results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return results;
  }
  const saved = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
  return saved ? JSON.parse(saved) : DEFAULT_PROJECTS.map((p, i) => ({ ...p, id: `proj-${i + 1}` }));
};

export const updateProject = async (projectId, projectData) => {
  if (isLiveFirebase) {
    await setDoc(doc(db, 'projects', projectId), projectData, { merge: true });
    return { id: projectId, ...projectData };
  }
  const saved = localStorage.getItem(LOCAL_STORAGE_PROJECTS_KEY);
  let list = saved ? JSON.parse(saved) : [];
  list = list.map(p => p.id === projectId ? { ...p, ...projectData } : p);
  localStorage.setItem(LOCAL_STORAGE_PROJECTS_KEY, JSON.stringify(list));
  return { id: projectId, ...projectData };
};

// --- ADMIN CRUD: Sandbox Config ---
export const getSandboxConfig = async () => {
  if (isLiveFirebase) {
    try {
      const docRef = doc(db, 'sandbox_config', 'default');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) return docSnap.data();
      await setDoc(docRef, DEFAULT_SANDBOX_CONFIG);
      return DEFAULT_SANDBOX_CONFIG;
    } catch (error) {
      console.error('Error fetching sandbox config', error);
      return DEFAULT_SANDBOX_CONFIG;
    }
  }
  const saved = localStorage.getItem(LOCAL_STORAGE_SANDBOX_KEY);
  if (saved) {
    try { return JSON.parse(saved); } catch { return DEFAULT_SANDBOX_CONFIG; }
  }
  localStorage.setItem(LOCAL_STORAGE_SANDBOX_KEY, JSON.stringify(DEFAULT_SANDBOX_CONFIG));
  return DEFAULT_SANDBOX_CONFIG;
};

export const saveSandboxConfig = async (config) => {
  if (isLiveFirebase) {
    await setDoc(doc(db, 'sandbox_config', 'default'), config);
    return config;
  }
  localStorage.setItem(LOCAL_STORAGE_SANDBOX_KEY, JSON.stringify(config));
  return config;
};

// --- ADMIN CRUD: App Settings ---
export const getAppSettings = async () => {
  if (isLiveFirebase) {
    try {
      const docRef = doc(db, 'app_settings', 'main');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) return docSnap.data();
      await setDoc(docRef, DEFAULT_APP_SETTINGS);
      return DEFAULT_APP_SETTINGS;
    } catch (error) {
      console.error('Error fetching app settings', error);
      return DEFAULT_APP_SETTINGS;
    }
  }
  const saved = localStorage.getItem(LOCAL_STORAGE_APP_SETTINGS_KEY);
  if (saved) {
    try { return JSON.parse(saved); } catch { return DEFAULT_APP_SETTINGS; }
  }
  localStorage.setItem(LOCAL_STORAGE_APP_SETTINGS_KEY, JSON.stringify(DEFAULT_APP_SETTINGS));
  return DEFAULT_APP_SETTINGS;
};

export const saveAppSettings = async (settings) => {
  if (isLiveFirebase) {
    await setDoc(doc(db, 'app_settings', 'main'), settings);
    return settings;
  }
  localStorage.setItem(LOCAL_STORAGE_APP_SETTINGS_KEY, JSON.stringify(settings));
  return settings;
};

// NEW: Clear and Re-seed all protein drugs in Firestore
export const reseedProteinDrugs = async () => {
  if (isLiveFirebase) {
    try {
      const qSnapshot = await getDocs(collection(db, 'protein_drugs'));
      const deletePromises = [];
      qSnapshot.forEach((docSnap) => {
        deletePromises.push(deleteDoc(doc(db, 'protein_drugs', docSnap.id)));
      });
      await Promise.all(deletePromises);

      console.log('Completed deletion of existing protein drugs. Re-seeding...');
      const seedPromises = PROTEIN_DRUGS_SEED.map(drug => {
        return addDoc(collection(db, 'protein_drugs'), drug).then(docRef => ({
          id: docRef.id,
          ...drug
        }));
      });
      return await Promise.all(seedPromises);
    } catch (error) {
      console.error('Error re-seeding protein drugs in Firestore', error);
      throw error;
    }
  } else {
    return new Promise((resolve) => {
      const withIds = PROTEIN_DRUGS_SEED.map((d, i) => ({ ...d, id: `drug-${i + 1}` }));
      localStorage.setItem('ntd_protein_drugs', JSON.stringify(withIds));
      resolve(withIds);
    });
  }
};

