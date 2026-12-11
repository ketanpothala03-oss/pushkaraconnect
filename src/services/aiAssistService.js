/**
 * AI Assistant & Multimodal Triage Service powered by `meta/muse-ember-1.1:free`
 * via OpenRouter behind the secure `supabase/functions/ai-assist` Edge Function
 * (or the local Vite dev/preview server proxy `/api/ai-assist`).
 *
 * Keeps OPENROUTER_API_KEY strictly on the server; falls back cleanly in offline/demo mode.
 */

import { getCategoryCopy } from '../utils/i18n.js'
import { suggestRoutingForCategory } from '../utils/routingRules.js'
import { classifyLifeSafetySignal, segregateWorksLocally } from '../utils/workSegregation.js'

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

export const AI_MODEL_ID = env.VITE_AI_MODEL || 'meta/muse-ember-1.1:free'

const SUPABASE_URL = env.VITE_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || ''

export function hasAiBackendConfig() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('your-project-id') &&
      !SUPABASE_ANON_KEY.includes('your-public-anon-key'),
  )
}

const TRIAGE_RULES = [
  {
    categoryId: 'ambulance-assistance',
    priority: 'CRITICAL',
    keywords: ['ambulance', '108', 'అంబులెన్స్', 'एम्बुलेंस', 'एंबुलेंस'],
  },
  {
    categoryId: 'stretcher-assistance',
    priority: 'CRITICAL',
    keywords: ['stretcher', 'స్ట్రెచర్', 'स्ट्रेचर', 'cannot walk', 'collapsed'],
  },
  {
    categoryId: 'medical-emergency',
    priority: 'CRITICAL',
    keywords: [
      'medical',
      'doctor',
      'faint',
      'unconscious',
      'heart',
      'bleeding',
      'injury',
      'sick',
      '112',
      'అనారోగ్యం',
      'డాక్టర్',
      'వైద్య',
      'మూర్ఛ',
      'डॉक्टर',
      'बीमार',
      'चोट',
      'चिकित्सा',
      'बेहोश',
    ],
  },
  {
    categoryId: 'drinking-water-shortage',
    priority: 'HIGH',
    keywords: [
      'water tap',
      'drinking water',
      'no water',
      'thirsty',
      'empty tank',
      'తాగునీరు',
      'మంచినీరు',
      'నీళ్ళు లేవు',
      'पानी नहीं',
      'पीने का पानी',
      'नल खाली',
      'नल बंद',
    ],
  },
  {
    categoryId: 'water-leakage',
    priority: 'MEDIUM',
    keywords: [
      'leak',
      'leaking',
      'pipe burst',
      'flooding',
      'పైపు',
      'లీకేజీ',
      'పాడై',
      'पाइप',
      'लीकेज',
      'पानी बह',
    ],
  },
  {
    categoryId: 'toilet-overflow',
    priority: 'HIGH',
    keywords: [
      'overflow',
      'blocked toilet',
      'choked',
      'toilet broken',
      'నిండిపోయింది',
      'జామ్',
      'जाम',
      'ओवरफ्लो',
    ],
  },
  {
    categoryId: 'toilet-cleaning',
    priority: 'LOW',
    keywords: [
      'toilet',
      'washroom',
      'bathroom',
      'restroom',
      'dirty',
      'smell',
      'బాత్రూమ్',
      'మరుగుదొడ్డి',
      'శుభ్రం',
      'शौचालय',
      'गंदा',
      'सफाई',
    ],
  },
  {
    categoryId: 'garbage-accumulation',
    priority: 'MEDIUM',
    keywords: [
      'garbage',
      'trash',
      'dustbin',
      'waste',
      'litter',
      'చెత్త',
      'డస్ట్‌బిన్',
      'కుప్ప',
      'कचरा',
      'कूड़ा',
      'डस्टबिन',
    ],
  },
  {
    categoryId: 'wheelchair-assistance',
    priority: 'MEDIUM',
    keywords: ['wheelchair', 'వీల్‌చెయిర్', 'వీల్ చైర్', 'व्हीलचेयर'],
  },
  {
    categoryId: 'accessibility-help',
    priority: 'MEDIUM',
    keywords: [
      'elder',
      'senior',
      'disabled',
      'handicapped',
      'blind',
      'పెద్దవారు',
      'దివ్యాంగ',
      'ముసలి',
      'बुजुर्ग',
      'दिव्यांग',
    ],
  },
  {
    categoryId: 'barricade-damage',
    priority: 'HIGH',
    keywords: [
      'barricade',
      'railing',
      'fence',
      'queue',
      'crowd push',
      'రెయిలింగ్',
      'బారికేడ్',
      'రద్దీ',
      'बैरिकेड',
      'रेलिंग',
      'भीड़',
    ],
  },
  {
    categoryId: 'blocked-passage',
    priority: 'HIGH',
    keywords: [
      'gate blocked',
      'way blocked',
      'path jammed',
      'దారి',
      'గేటు',
      'రాस्ता बंद',
      'रास्ता',
      'गेट बंद',
    ],
  },
  {
    categoryId: 'lighting-electrical',
    priority: 'MEDIUM',
    keywords: [
      'light',
      'dark',
      'lamp',
      'power',
      'electricity',
      'wire',
      'spark',
      'లైట్',
      'దీపం',
      'కరెంట్',
      'వైరు',
      'लाइट',
      'बिजली',
      'अंधेरा',
      'तार',
    ],
  },
  {
    categoryId: 'food-distribution',
    priority: 'LOW',
    keywords: ['food', 'annadanam', 'prasad', 'meal', 'అన్నదానం', 'భోజనం', 'భోజన', 'भोजन', 'अन्नदान'],
  },
]

export function sanitizeAiInput(value, maxLen = 800) {
  return String(value ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function buildLocalTriageFallback({ description = '', imageDataUrl = '', language = 'en' }) {
  const cleanText = sanitizeAiInput(description, 800).toLowerCase()
  const safety = classifyLifeSafetySignal({ description: cleanText })
  const matched = TRIAGE_RULES.find((rule) =>
    rule.keywords.some((kw) => cleanText.includes(kw.toLowerCase())),
  )

  let categoryId = matched?.categoryId || 'infrastructure-repair'
  if (safety.isMissingChild && !matched) {
    categoryId = 'accessibility-help'
  } else if (safety.isMedicalEmergency && !matched) {
    categoryId = 'medical-emergency'
  }

  const routing = suggestRoutingForCategory(categoryId)
  const priority = safety.isLifeSafety ? 'CRITICAL' : matched?.priority || routing.priority || 'MEDIUM'
  const catCopy = getCategoryCopy(categoryId, language)

  let reason = `Matched "${catCopy.title}" (${priority}) from description.`
  if (safety.isMissingChild) {
    reason =
      language === 'te'
        ? 'తప్పిపోయిన పిల్లల / వ్యక్తి సమాచారం — తక్షణ CRITICAL (#1 ప్రాధాన్యత) గా గుర్తించాము.'
        : language === 'hi'
          ? 'लापता बच्चे / व्यक्ति की सूचना — इसे तुरंत CRITICAL (#1 प्राथमिकता) के रूप में चिह्नित किया गया है।'
          : `Missing child / separated person safety alert — elevated to CRITICAL (#1 Solve First).`
  } else if (safety.isMedicalEmergency) {
    reason =
      language === 'te'
        ? 'వైద్య అత్యవసర పరిస్థితి — తక్షణ CRITICAL (#1 ప్రాధాన్యత) గా గుర్తించాము.'
        : language === 'hi'
          ? 'चिकित्सा आपातकाल — इसे तुरंत CRITICAL (#1 प्राथमिकता) के रूप में चिह्नित किया गया है।'
          : `Medical / life-safety distress — elevated to CRITICAL (#1 Solve First) for immediate medical dispatch.`
  } else if (language === 'te') {
    reason = matched
      ? `మీ వివరాల ఆధారంగా "${catCopy.title}" విభాగాన్ని సూచిస్తున్నాము.`
      : `సాధారణ సమస్య విభాగం "${catCopy.title}" ఎంచుకోబడింది; అవసరమైతే చిత్రాన్ని మార్చవచ్చు.`
  } else if (language === 'hi') {
    reason = matched
      ? `आपके विवरण के अनुसार "${catCopy.title}" श्रेणी सुझाई गई है।`
      : `सामान्य श्रेणी "${catCopy.title}" चुनी गई है; चाहें तो आप इसे बदल सकते हैं।`
  } else if (!matched && imageDataUrl) {
    reason = `Photo attached — defaulted to "${catCopy.title}".`
  }

  return {
    configured: false,
    fallback: true,
    model: AI_MODEL_ID,
    triage: { categoryId, priority, reason },
  }
}

export function buildLocalAssistantFallback({
  question = '',
  imageDataUrl = '',
  language = 'en',
  ghatContext = {},
}) {
  const q = sanitizeAiInput(question, 700).toLowerCase()
  const ghatName = sanitizeAiInput(ghatContext.ghatName || 'Godavari Pushkar Ghat', 100)
  const ghatCode = sanitizeAiInput(ghatContext.ghatCode || 'GH-001', 24)

  const isEmergency = /112|108|medical|doctor|faint|heart|ambulance|emergency|వైద్య|అంబులెన్స్|अस्पताल|एम्बुलेंस|आपात/.test(q)
  const isTrack = /track|status|token|code|pk-|trk-|స్థితి|ట్రాక్|स्थिति|ट्रैक/.test(q)
  const isMap = /toilet|washroom|water|map|drinking|where|facility|మరుగుదొడ్డి|తాగునీరు|మ్యాప్|शौचालय|पानी|नक्शा/.test(q)
  const isQr = /qr|scan|board|స్కాన్|క్యూఆర్|क्यूआर|स्कैन/.test(q)

  let reply = ''
  if (language === 'te') {
    if (isEmergency) {
      reply = `తక్షణ వైద్య సహాయం కోసం వెంటనే 112 లేదా 108 కు ఫోన్ చేయండి. ${ghatCode} (${ghatName}) వద్ద సహాయం కోసం అత్యవసర సహాయం (/emergency) పేజీలో ఎరుపు బటన్ నొక్కండి.`
    } else if (isTrack) {
      reply = `మీ ఫిర్యాదు స్థితి చూడాలంటే "స్థితి చూడండి" పేజీలోకి వెళ్ళి మీ PK లేదా TRK నంబర్ నమోదు చేయండి — లాగిన్ అవసరం లేదు.`
    } else if (isMap) {
      reply = `${ghatName} దగ్గరున్న మరుగుదొడ్లు, తాగునీరు, వైద్య శిబిరం మరియు వీల్‌చెయిర్ కేంద్రాలు చూడటానికి "ఘాట్ మ్యాప్" (/directory) తెరవండి.`
    } else if (isQr) {
      reply = `సమీపంలోని క్యూఆర్ బోర్డును స్కాన్ చేయడానికి "క్యూఆర్ స్కాన్" (/scan) నొక్కండి, లేదా "సమస్య చెప్పండి" లో మీ ఘాట్‌ను ఎంచుకోండి.`
    } else if (imageDataUrl && !q) {
      reply = `మీ ఫోటో జతచేయబడింది. "సమస్య చెప్పండి" (/report) లో ఫోటోతో సమస్య నమోదు చేయండి లేదా ప్రశ్న రాయండి.`
    } else {
      reply = `${ghatName} (${ghatCode}) వద్ద సహాయం కోసం "సమస్య చెప్పండి" లో చిత్రం ఎంచుకోండి, "ఘాట్ మ్యాప్" లో సదుపాయాలు చూడండి, లేదా అత్యవసరానికి 112 కు కాల్ చేయండి.`
    }
  } else if (language === 'hi') {
    if (isEmergency) {
      reply = `तुरंत चिकित्सा मदद के लिए अभी 112 या 108 पर कॉल करें। ${ghatCode} (${ghatName}) पर टीम को अलर्ट भेजने के लिए आपातकालीन मदद (/emergency) पेज खोलें।`
    } else if (isTrack) {
      reply = `अपनी शिकायत की ताज़ा स्थिति जानने के लिए "स्थिति देखें" (/track) पर जाएं और अपना PK या TRK कोड डालें — लॉगिन की ज़रूरत नहीं है।`
    } else if (isMap) {
      reply = `${ghatName} के पास शौचालय, पीने का पानी, मेडिकल टेंट और व्हीलचेयर सहायता देखने के लिए "घाट नक्शा" (/directory) खोलें।`
    } else if (isQr) {
      reply = `घाट बोर्ड स्कैन करने के लिए "QR स्कैन" (/scan) दबाएं या रिपोर्ट पेज पर अपना घाट चुनें।`
    } else {
      reply = `${ghatName} (${ghatCode}) पर मदद के लिए "समस्या बताएं" में चित्र चुनें, "घाट नक्शा" में सुविधाएं देखें, या आपातकाल में 112 पर कॉल करें।`
    }
  } else {
    if (isEmergency) {
      reply = `For urgent medical help right now, dial 112 or 108 immediately. You can also send a 1-tap Priority Alert for ${ghatCode} (${ghatName}) on the Emergency Help (112) screen.`
    } else if (isTrack) {
      reply = `Open "Track Report" and enter your Incident ID (PK-...) or Tracking Token (TRK-...) to see live verification updates with no login required.`
    } else if (isMap) {
      reply = `Open "Ghat Map & Facilities" for ${ghatName} (${ghatCode}) to view nearby toilets, drinking water taps, medical tents, and wheelchair access on the satellite map.`
    } else if (isQr) {
      reply = `Tap "Scan QR" and point your camera at any Pushkaralu QR board, or pick ${ghatName} manually if a board is missing or damaged.`
    } else {
      reply = `You are viewing ${ghatName} (${ghatCode}). Tap "Report Problem" to choose an issue card, "Ghat Map" for toilets and water nearby, or call 112 for emergencies.`
    }
  }

  return { configured: false, fallback: true, model: AI_MODEL_ID, reply }
}

export function buildLocalOperationsSummaryFallback({
  stats = {},
  hotspots = [],
  language = 'en',
}) {
  const total = Number(stats.total || 0)
  const open = Number(stats.open || 0)
  const critical = Number(stats.critical || 0)
  const top = hotspots[0]

  let reply = ''
  if (language === 'te') {
    reply =
      `• మొత్తం సమస్యలు: ${total} (పెండింగ్ ${open}, అత్యవసరం ${critical}).\n` +
      (top
        ? `• అత్యధిక రద్దీ సూచన: ${top.ghatCode} (${top.ghatName}) — రిస్క్ స్కోర్ ${top.riskScore}/100.\n`
        : '• ప్రస్తుతం తీవ్రమైన హాట్‌స్పాట్ హెచ్చరికలు లేవు.\n') +
      `• సూచన: పెండింగ్ సమస్యలకు సమీప జోన్ సూపర్‌వైజర్లను కేటాయించి ముందు-తర్వాత ఫోటో తనిఖీ పూర్తి చేయండి.`
  } else if (language === 'hi') {
    reply =
      `• कुल रिपोर्ट: ${total} (लंबित ${open}, गंभीर आपात ${critical})।\n` +
      (top
        ? `• प्रमुख जोखिम घाट: ${top.ghatCode} (${top.ghatName}) — जोखिम स्कोर ${top.riskScore}/100।\n`
        : '• अभी कोई उच्च जोखिम हॉटस्पॉट सक्रिय नहीं है।\n') +
      `• अगला कदम: प्रत्येक लंबित स्थान पर संबंधित ज़ोन सुपरवाइज़र नियुक्त कर कार्य-पश्चात सत्यापन पूरा करें।`
  } else {
    reply =
      `• Queue Overview: ${open} open out of ${total} reports (${critical} active critical).\n` +
      (top
        ? `• Top Rising Hotspot: ${top.ghatCode} (${top.ghatName}) at risk score ${top.riskScore}/100 — ${top.recommendationText}\n`
        : '• No elevated ghat congestion hotspots flagged in the current window.\n') +
      `• Recommended Action: Prioritize critical items first and verify supervisor worker allocation across rising zones.`
  }

  return { configured: false, fallback: true, model: AI_MODEL_ID, reply }
}

export function buildLocalStatusExplanationFallback({
  incident = {},
  statusLabel = '',
  language = 'en',
}) {
  const code = sanitizeAiInput(incident.incidentCode || 'Report', 40)
  const statusText = sanitizeAiInput(statusLabel || incident.status || 'Submitted', 60)
  const ghat = sanitizeAiInput(incident.ghatName || 'your ghat', 80)

  let reply = ''
  if (language === 'te') {
    reply = `మీ సమస్య ${code} (${ghat}) ప్రస్తుతం "${statusText}" దశలో ఉంది. సూపర్‌వైజర్ మరియు కోఆర్డినేటర్ తనిఖీ పూర్తయ్యాక సమస్య పరిష్కరించబడినట్లు ఇక్కడ కనిపిస్తుంది.`
  } else if (language === 'hi') {
    reply = `आपकी रिपोर्ट ${code} (${ghat}) अभी "${statusText}" चरण में है। सुपरवाइज़र और कोऑर्डिनेटर सत्यापन पूरा होते ही अंतिम समाधान यहीं दिखाई देगा।`
  } else {
    reply = `Report ${code} for ${ghat} is currently "${statusText}". It moves toward closure only after field action, supervisor inspection, and final coordinator verification.`
  }
  return { configured: false, fallback: true, model: AI_MODEL_ID, reply }
}

export function buildLocalIncidentAdviceFallback({
  incident = {},
  stage = 'COORDINATOR',
  language = 'en',
}) {
  const isSupervisor = stage === 'SUPERVISOR'
  const hasAfterPhoto = Boolean(incident.afterPhotoUrl || incident.completionPhotoUrl)
  const cat = sanitizeAiInput(incident.category || 'issue', 40)

  let reply = ''
  if (language === 'te') {
    reply = isSupervisor
      ? `• ${cat} పని నాణ్యతను క్షేత్రంలో సరిచూడండి.\n• తర్వాత ఫోటో (${hasAfterPhoto ? 'జతచేయబడింది' : 'ఇంకా లేదు'}) ముందు సమస్యను పరిష్కరించిందా తనిఖీ చేయండి.\n• సరైనది అయితే ఆమోదించి కోఆర్డినేటర్‌కు పంపండి; లేకపోతే రీవర్క్ ఇవ్వండి.`
      : `• ప్రదేశం (${incident.ghatCode || ''}) & ప్రాధాన్యత (${incident.priority || 'MEDIUM'}) సరిచూడండి.\n• సమీప జోన్ సూపర్‌వైజర్‌కు పని అప్పగించండి.\n• అత్యవసరం అయితే వెంటనే ఎస్కలేట్ చేసి ఫీల్డ్ టీమ్‌ను సంప్రదించండి.`
  } else if (language === 'hi') {
    reply = isSupervisor
      ? `• कार्य स्थल (${incident.facilityName || ''}) पर ${cat} की गुणवत्ता जांचें।\n• कार्य-पश्चात फोटो (${hasAfterPhoto ? 'संलग्न है' : 'अभी नहीं'}) की तुलना पुरानी शिकायत से करें।\n• संतुष्ट होने पर कोऑर्डिनेटर को भेजें, अन्यथा पुनः कार्य मांगें।`
      : `• स्थान (${incident.ghatCode || ''}) और प्राथमिकता (${incident.priority || 'MEDIUM'}) की जांच करें।\n• संबंधित ज़ोन सुपरवाइज़र को कार्य सौंपें।\n• गंभीर समस्या होने पर तुरंत एस्केलेट करें।`
  } else {
    reply = isSupervisor
      ? `• Confirm reported ${cat} hazard at ${incident.facilityName || 'facility'} is fully cleared.\n• Inspect completion evidence photo (${hasAfterPhoto ? 'attached' : 'missing — request before approving'}).\n• Forward to Coordinator only after verifying photo quality, or return for rework.`
      : `• Verify exact location (${incident.ghatCode || ''} / ${incident.zoneName || ''}) and priority (${incident.priority || 'MEDIUM'}).\n• Assign an available Zone Supervisor matching department workload.\n• Escalate immediately if crowd safety or medical risk is active.`
  }
  return { configured: false, fallback: true, model: AI_MODEL_ID, reply }
}

export function buildLocalFeedbackSummaryFallback({ entries = [], language = 'en' }) {
  const count = entries.length
  const avg = count
    ? (entries.reduce((acc, e) => acc + Number(e.rating || 5), 0) / count).toFixed(1)
    : '0.0'
  const complaints = entries.filter((e) => e.type === 'COMPLAINT').length
  const latest = entries[0]?.subject || entries[0]?.message || 'None yet'

  let reply = ''
  if (language === 'te') {
    reply = `• మొత్తం అభిప్రాయాలు: ${count} (సగటు రేటింగ్: ${avg}/5).\n• సేవా ఫిర్యాదులు: ${complaints}.\n• ఇటీవలి ముఖ్య అంశం: "${sanitizeAiInput(latest, 90)}".`
  } else if (language === 'hi') {
    reply = `• कुल फीडबैक: ${count} (औसत रेटिंग: ${avg}/5)।\n• सेवा शिकायतें: ${complaints}।\n• हालिया प्रमुख बिंदु: "${sanitizeAiInput(latest, 90)}"।`
  } else {
    reply = `• Feedback Volume: ${count} entries analyzed (average rating ${avg}/5).\n• Service Complaints: ${complaints} logged separately from ghat incidents.\n• Latest Highlight: "${sanitizeAiInput(latest, 90)}".`
  }
  return { configured: false, fallback: true, model: AI_MODEL_ID, reply }
}

async function callAiEdgeFunction(payload) {
  if (hasAiBackendConfig()) {
    const url = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ai-assist`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(`AI service error (${response.status})`)
    }
    return response.json()
  }

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const response = await fetch('/api/ai-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(`Local AI proxy error (${response.status})`)
    }
    return response.json()
  }

  return null
}

export async function triageIncidentWithAi({
  description = '',
  imageDataUrl = '',
  language = 'en',
  ghatContext = {},
}) {
  const safety = classifyLifeSafetySignal({ description })
  try {
    const remote = await callAiEdgeFunction({
      action: 'triage_report',
      description: sanitizeAiInput(description, 800),
      imageDataUrl: typeof imageDataUrl === 'string' ? imageDataUrl : '',
      language,
      ghatContext,
    })
    if (remote && !remote.fallback && remote.triage) {
      if (safety.isLifeSafety && remote.triage.priority !== 'CRITICAL') {
        return {
          ...remote,
          triage: {
            ...remote.triage,
            priority: 'CRITICAL',
          },
        }
      }
      return remote
    }
  } catch {
    // fallback safely
  }
  return buildLocalTriageFallback({ description, imageDataUrl, language })
}

export async function segregateWorksWithAi({ incidents = [], language = 'en' }) {
  const local = segregateWorksLocally(incidents, language)
  const openItems = local.items

  if (openItems.length === 0) {
    return {
      configured: false,
      fallback: true,
      model: AI_MODEL_ID,
      summary: local.summary,
      items: [],
      buckets: local.buckets,
    }
  }

  try {
    const remote = await callAiEdgeFunction({
      action: 'segregate_works',
      language,
      works: openItems.slice(0, 20).map((entry) => ({
        incidentCode: entry.incident.incidentCode,
        category: entry.incident.category,
        priority: entry.incident.priority,
        status: entry.incident.status,
        ghatCode: entry.incident.ghatCode,
        description: sanitizeAiInput(entry.incident.description || entry.incident.facilityName, 160),
      })),
    })

    if (remote && !remote.fallback && Array.isArray(remote.items)) {
      const aiMap = new Map(
        remote.items.map((item) => [String(item.incidentCode || '').toUpperCase(), item]),
      )

      // Merge AI advice while keeping hard deterministic life-safety ordering on top
      const merged = openItems
        .map((entry) => {
          const aiItem = aiMap.get(String(entry.incident.incidentCode || '').toUpperCase())
          const aiScoreBoost = aiItem?.rank ? Math.max(0, 20 - Number(aiItem.rank)) : 0
          const effectiveScore = entry.signal.isLifeSafety
            ? entry.signal.urgencyScore
            : Math.min(89, entry.signal.urgencyScore + Math.round(aiScoreBoost / 4))
          return {
            ...entry,
            signal: {
              ...entry.signal,
              urgencyScore: effectiveScore,
              tierTitle:
                entry.signal.isLifeSafety
                  ? entry.signal.tierTitle
                  : sanitizeAiInput(aiItem?.solveFirstTag || entry.signal.tierTitle, 60),
              reason: sanitizeAiInput(aiItem?.actionNote || entry.signal.reason, 180),
              enforcedPriority: entry.signal.isLifeSafety
                ? 'CRITICAL'
                : ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(aiItem?.priority)
                  ? aiItem.priority
                  : entry.signal.enforcedPriority,
            },
          }
        })
        .sort((a, b) => b.signal.urgencyScore - a.signal.urgencyScore)
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }))

      return {
        configured: true,
        fallback: false,
        model: remote.model || AI_MODEL_ID,
        summary: remote.summary || local.summary,
        items: merged,
        buckets: {
          solveFirst: merged.filter((x) => x.signal.tierCode === 'SOLVE_1ST'),
          urgentHigh: merged.filter(
            (x) => x.signal.tierCode === 'URGENT_HIGH' || x.signal.tierCode === 'ESSENTIAL_UTILITY',
          ),
          standardQueue: merged.filter((x) => x.signal.tierCode === 'STANDARD'),
          resolved: local.buckets.resolved,
        },
      }
    }
  } catch {
    // Fall back safely to local life-safety ordering
  }

  return {
    configured: false,
    fallback: true,
    model: AI_MODEL_ID,
    summary: local.summary,
    items: local.items,
    buckets: local.buckets,
  }
}

export async function askPilgrimAssistant({
  question = '',
  imageDataUrl = '',
  history = [],
  language = 'en',
  ghatContext = {},
}) {
  try {
    const remote = await callAiEdgeFunction({
      action: 'ask_assistant',
      question: sanitizeAiInput(question, 700),
      imageDataUrl: typeof imageDataUrl === 'string' ? imageDataUrl : '',
      history: Array.isArray(history) ? history.slice(-4) : [],
      language,
      ghatContext,
    })
    if (remote && !remote.fallback && remote.reply) return remote
  } catch {
    // fallback safely
  }
  return buildLocalAssistantFallback({ question, imageDataUrl, language, ghatContext })
}

export async function summarizeOperationsWithAi({
  stats = {},
  hotspots = [],
  language = 'en',
}) {
  try {
    const remote = await callAiEdgeFunction({
      action: 'summarize_operations',
      stats,
      hotspots: hotspots.slice(0, 5).map((h) => ({
        ghatCode: h.ghatCode,
        ghatName: h.ghatName,
        riskScore: h.riskScore,
        dominantDomain: h.dominantDomain,
        recommendationText: h.recommendationText,
      })),
      language,
    })
    if (remote && !remote.fallback && remote.reply) return remote
  } catch {
    // fallback safely
  }
  return buildLocalOperationsSummaryFallback({ stats, hotspots, language })
}

export async function explainIncidentStatusWithAi({
  incident = {},
  statusLabel = '',
  categoryTitle = '',
  language = 'en',
}) {
  try {
    const remote = await callAiEdgeFunction({
      action: 'explain_status',
      incidentCode: incident.incidentCode,
      status: incident.status,
      statusLabel,
      categoryTitle,
      place: `${incident.ghatName || ''} (${incident.facilityName || ''})`,
      language,
    })
    if (remote && !remote.fallback && remote.reply) return remote
  } catch {
    // fallback safely
  }
  return buildLocalStatusExplanationFallback({ incident, statusLabel, language })
}

export async function adviseIncidentActionWithAi({
  incident = {},
  stage = 'COORDINATOR',
  language = 'en',
}) {
  const beforeImg = incident.beforePhotoUrl || incident.photographUrl || ''
  const afterImg = incident.afterPhotoUrl || incident.completionPhotoUrl || ''
  const summary = `${incident.incidentCode || ''} | Category: ${incident.category} | Priority: ${incident.priority} | Status: ${incident.status} | Location: ${incident.ghatCode} ${incident.facilityName} | Description: ${incident.description || 'None'} | Worker Notes: ${incident.workerCompletionNotes || 'None'}`
  try {
    const remote = await callAiEdgeFunction({
      action: 'advise_incident',
      stage,
      incidentSummary: sanitizeAiInput(summary, 900),
      beforeImageDataUrl: beforeImg.startsWith('data:image/') ? beforeImg : '',
      afterImageDataUrl: afterImg.startsWith('data:image/') ? afterImg : '',
      language,
    })
    if (remote && !remote.fallback && remote.reply) return remote
  } catch {
    // fallback safely
  }
  return buildLocalIncidentAdviceFallback({ incident, stage, language })
}

export async function summarizeFeedbackWithAi({ entries = [], language = 'en' }) {
  try {
    const remote = await callAiEdgeFunction({
      action: 'summarize_feedback',
      entries: entries.slice(0, 12).map((e) => ({
        type: e.type,
        rating: e.rating,
        subject: sanitizeAiInput(e.subject, 80),
        message: sanitizeAiInput(e.message, 160),
        status: e.status,
      })),
      language,
    })
    if (remote && !remote.fallback && remote.reply) return remote
  } catch {
    // fallback safely
  }
  return buildLocalFeedbackSummaryFallback({ entries, language })
}
