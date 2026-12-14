// Maps Fishial.ai's scientific-name output (verified against the live API —
// see recognize-fish/route.ts) to our own species keys. Best-effort: covers
// species we're reasonably sure Fishial's model resolves to a clean binomial,
// skips ones too generic to map safely (skat, morskoy_bychok, morskaya_sobachka,
// morskoy_karas, bychok_msk — each covers many real species under one Russian
// name, so a wrong pick would be worse than no suggestion).
//
// Several of our species are the same fish under two Russian names split by
// context (sazan/karp, kumzha/rechnaya_forel, chernomorskaya_forel/rechnaya_forel
// all reduce to one scientific name) — only one target key is listed for those;
// missing the other on a match is an acceptable tradeoff for never guessing wrong.
//
// Keys below are the *_msk-less "base" form. matchFishialSpecies prefers the
// `${base}_msk` variant when that's what's actually offered (Moscow's
// predator/peaceful categories never overlap with Batumi's marine/freshwater
// ones in a single ConfirmScreen render, so this never has to guess between cities).
const SCIENTIFIC_NAME_TO_BASE_KEY: Record<string, string> = {
  'esox lucius': 'shchuka',
  'sander lucioperca': 'sudak',
  'stizostedion lucioperca': 'sudak',
  'perca fluviatilis': 'okun',
  'cyprinus carpio': 'karp',
  'carassius carassius': 'karas',
  'carassius gibelio': 'karas',
  'silurus glanis': 'som',
  'ctenopharyngodon idella': 'amur',
  'hypophthalmichthys molitrix': 'tolstolobik',
  'squalius cephalus': 'golavl',
  'leuciscus cephalus': 'golavl',
  'barbus barbus': 'usach',
  'salmo trutta': 'rechnaya_forel',
  'oncorhynchus mykiss': 'raduzhnaya_forel',
  'rutilus rutilus': 'plotva_msk',
  'abramis brama': 'leshch_msk',
  'blicca bjoerkna': 'gustera_msk',
  'alburnus alburnus': 'uklejka_msk',
  'scardinius erythrophthalmus': 'krasnoperka_msk',
  'tinca tinca': 'lin_msk',
  'gobio gobio': 'peskar_msk',
  'aspius aspius': 'zherekh_msk',
  'leuciscus aspius': 'zherekh_msk',
  'lota lota': 'nalim_msk',
  'perccottus glenii': 'rotan_msk',
  'leuciscus idus': 'yaz_msk',
  // Елец: elets for Batumi, Sochi and Tbilisi, elets_msk for Moscow and Petersburg.
  'leuciscus leuciscus': 'elets',
  'gymnocephalus cernua': 'yorsh_msk',
  'trachinus draco': 'morskoy_drakon',
  'gaidropsarus mediterraneus': 'morskoy_nalim',
  'merlangius merlangus': 'merlang',
  'trachurus mediterraneus': 'stavrida',
  'trachurus trachurus': 'stavrida',
  'squalus acanthias': 'katran',
  'alosa immaculata': 'chernomorskaya_selyd',
  'alosa pontica': 'chernomorskaya_selyd',
  'pagellus erythrinus': 'marmir',
  'chelidonichthys lucerna': 'morskoy_petukh',
  'uranoscopus scaber': 'zvezdochet',
  'mullus barbatus': 'barabulya',
  'mugil cephalus': 'kefal',
  'belone belone': 'sargan',
  'pomatomus saltatrix': 'lufar',
  'scorpaena porcus': 'skorpena',
  'spicara smaris': 'smarida',
  'sciaena umbra': 'gorbyl',
  'serranus scriba': 'kamenny_okun',
  'sarda sarda': 'pelamida',
  // The Black Sea turbot (kalkan) is counted as Scophthalmus maximus by the recogniser too.
  'scophthalmus maximus': 'kalkan',
  'scophthalmus maeoticus': 'kalkan',
  'psetta maeotica': 'kalkan',
  // Krasnodar and Azerbaijan (09.12.2026): their rows are base + _krd / _az / _csp (matchFishialSpecies).
  'pelecus cultratus': 'chekhon',
  'rutilus kutum': 'kutum',
  'rutilus frisii': 'kutum',
  'rutilus caspicus': 'vobla',
  'rutilus heckelii': 'taran',
  'alosa caspia': 'kaspiyskaya_selyd',
  'alosa braschnikowi': 'kaspiyskaya_selyd',
  'capoeta capoeta': 'khramulya',
  'alburnus chalcoides': 'shemaya',
  'vimba vimba': 'rybets',
  // Wave 4 cities (12.12.2026): rows base + _w4 / _w4b.
  'planiliza haematocheilus': 'pilengas',
  'liza haematocheila': 'pilengas',
  'mugil soiuy': 'pilengas',
  'platichthys luscus': 'glossa',
  'thymallus arcticus': 'kharius',
  'thymallus thymallus': 'kharius',
  'thymallus baicalensis': 'kharius',
  'coregonus peled': 'pelyad',
  'gadus morhua': 'treska',
  'coregonus migratorius': 'omul',
  'brachymystax lenok': 'lenok',
  'schizothorax intermedius': 'marinka',
  'schizothorax eurystomus': 'marinka',
  'channa argus': 'zmeegolov',
  'leuciscus bergi': 'chebachok',
  'sparus aurata': 'dorada',
  'diplodus sargus': 'sarg',
  'sphyraena sphyraena': 'barrakuda',
  'scomber scombrus': 'skumbriya',
  'coregonus lavaretus': 'sig',
  // Waves 5–6 (14.12.2026): rows base + _w6 / _w6b.
  'caranx ignobilis': 'gigantskiy_karanks',
  'epinephelus coioides': 'gruper',
  'lutjanus argentimaculatus': 'krasny_lutsian',
  'scomberomorus commerson': 'korolevskaya_makrel',
  'thunnus albacares': 'zheltopery_tunets',
  'coryphaena hippurus': 'korifena',
  'istiophorus platypterus': 'parusnik',
  'lates calcarifer': 'barramundi',
  'oreochromis niloticus': 'tilapiya',
  'pangasianodon hypophthalmus': 'pangasius',
  'catlocarpio siamensis': 'siamskiy_karp',
  'clarias batrachus': 'klariyevy_som',
  'dentex dentex': 'zuban',
  'seriola dumerili': 'seriola',
  'thunnus thynnus': 'goluboy_tunets',
  'merluccius merluccius': 'merluza',
  'conger conger': 'konger',
  'xiphias gladius': 'ryba_mech',
  'sardina pilchardus': 'sardina',
  'pagrus pagrus': 'pagr',
  'engraulis encrasicolus': 'khamsa',
  'micropterus salmoides': 'blek_bass',
  'pollachius virens': 'sayda',
  'melanogrammus aeglefinus': 'piksha',
  'hippoglossus hippoglossus': 'paltus',
  'hippoglossus stenolepis': 'paltus',
  'anarhichas lupus': 'zubatka',
  'sebastes norvegicus': 'morskoy_okun_sev',
  'sebastes marinus': 'morskoy_okun_sev',
  'oncorhynchus kisutch': 'kizhuch',
  'oncorhynchus nerka': 'nerka',
  'oncorhynchus gorbuscha': 'gorbusha',
  'oncorhynchus keta': 'keta',
  'salvelinus malma': 'malma',
  // Микижа — тот же вид, что радужная форель (oncorhynchus mykiss → raduzhnaya_forel выше): по фото не различить.
  'eleginus gracilis': 'navaga',
  'hexagrammos otakii': 'terpug',
  'pleurogrammus azonus': 'terpug',
  'hucho taimen': 'taymen',
  'stenodus nelma': 'nelma',
  'stenodus leucichthys': 'nelma',
  'coregonus muksun': 'muksun',
  'coregonus nasus': 'chir',
  'chanodichthys erythropterus': 'verkhoglyad',
  'culter erythropterus': 'verkhoglyad',
  'tachysurus fulvidraco': 'kosatka_skripun',
  'pelteobagrus fulvidraco': 'kosatka_skripun',
  'silurus asotus': 'amursky_som',
  'hucho hucho': 'khuchen',
  'salmo trutta lacustris': 'ozernaya_forel',
}

// The Gulf of Finland and Neva Bay species Saint Petersburg adds (keys *_spb). Checked first: they
// are offered only to Petersburg, and the sea trout there is kumzha_spb, not the Batumi river trout.
const SCIENTIFIC_NAME_TO_SPB_KEY: Record<string, string> = {
  'osmerus eperlanus': 'korjushka_spb',
  'gasterosteus aculeatus': 'kolyushka_spb',
  'platichthys flesus': 'kambala_spb',
  'anguilla anguilla': 'ugor_spb',
  'salmo trutta': 'kumzha_spb',
  'salmo salar': 'losos_spb',
  'clupea harengus': 'salaka_spb',
  'coregonus albula': 'ryapushka_spb',
  'pelecus cultratus': 'chekhon_spb',
  'ballerus ballerus': 'sinets_spb',
  'ballerus sapa': 'beloglazka_spb',
  'coregonus lavaretus': 'sig_spb',
}

const MIN_CONFIDENCE = 0.4

export function matchFishialSpecies(candidates: { scientificName: string; confidence: number }[], availableKeys: ReadonlySet<string>): string | null {
  for (const { scientificName, confidence } of candidates) {
    if (confidence < MIN_CONFIDENCE) continue
    const name = scientificName.toLowerCase().trim()
    const spbKey = SCIENTIFIC_NAME_TO_SPB_KEY[name]
    if (spbKey && availableKeys.has(spbKey)) return spbKey
    const baseKey = SCIENTIFIC_NAME_TO_BASE_KEY[name]
    if (!baseKey) continue
    const mskKey = `${baseKey}_msk`
    if (availableKeys.has(mskKey)) return mskKey
    if (availableKeys.has(baseKey)) return baseKey
    // A city's own row of the same fish: leshch_msk → leshch_az in Ganja, chekhon → chekhon_krd in Krasnodar.
    const bare = baseKey.replace(/_msk$/, '')
    for (const suffix of ['_krd', '_az', '_csp', '_w4', '_w4b', '_w6', '_w6b']) if (availableKeys.has(bare + suffix)) return bare + suffix
  }
  return null
}
