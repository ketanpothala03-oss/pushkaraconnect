/**
 * Context-aware multi-language page announcement map (English, Telugu, Hindi).
 * Every route, section, and tab maps directly to a pre-recorded neural audio clip
 * (en-IN-NeerjaExpressiveNeural, te-IN-ShrutiNeural, hi-IN-SwaraNeural) plus clear UI captions.
 */

export const PAGE_ANNOUNCEMENTS = {
  home: {
    audioKey: 'welcome_home',
    en: {
      title: 'Pushkaralu Connect Home',
      message:
        'Welcome to Pushkaralu Connect! Together for a safe and clean Godavari Pushkaralu. Tap Report a Problem, Track a Report, or How It Works below.',
    },
    te: {
      title: 'పుష్కరాలు కనెక్ట్ మొదటి పేజీ',
      message:
        'గోదావరి పుష్కరాలకు స్వాగతం! సురక్షితమైన మరియు శుభ్రమైన పుష్కరాల కోసం పుష్కరాలు కనెక్ట్ మీకు తోడుగా ఉంటుంది. సమస్య చెప్పండి, స్థితి చూడండి, లేదా ఇది ఎలా పనిచేస్తుందో కింద చూడండి.',
    },
    hi: {
      title: 'पुष्करालु कनेक्ट होम',
      message:
        'गोदावरी पुष्करालु में आपका स्वागत है! सुरक्षित और स्वच्छ पुष्करालु के लिए पुष्करालु कनेक्ट आपके साथ है। नीचे समस्या बताएं, स्थिति देखें, या जानकारी चुनें।',
    },
  },
  howItWorks: {
    audioKey: 'how_it_works',
    en: {
      title: 'How Pushkaralu Connect Works',
      message:
        'How Pushkaralu Connect works. Scan the ghat QR code, report the issue, the district coordinator assigns a supervisor, workers complete the task, and both supervisor and coordinator verify it before closure.',
    },
    te: {
      title: 'ఇది ఎలా పనిచేస్తుంది',
      message:
        'పుష్కరాలు కనెక్ట్ పనిచేసే విధానం. ఘాట్ దగ్గర ఉన్న క్యూఆర్ కోడ్ స్కాన్ చేసి మీ సమస్య చెప్పండి. కోఆర్డినేటర్ సూపర్‌వైజర్‌కు పంపుతారు, సిబ్బంది పని పూర్తి చేసిన తర్వాత తనిఖీ చేసి పరిష్కరిస్తారు.',
    },
    hi: {
      title: 'यह कैसे काम करता है',
      message:
        'पुष्करालु कनेक्ट कैसे काम करता है। घाट का QR कोड स्कैन करें, अपनी समस्या भेजें, कोऑर्डिनेटर सुपरवाइज़र को काम सौंपते हैं और सत्यापन के बाद समाधान पूरा होता है।',
    },
  },
  purpose: {
    audioKey: 'purpose_info',
    en: {
      title: 'Purpose of Pushkaralu Connect',
      message:
        'Purpose of Pushkaralu Connect. Built to help pilgrims, elders, volunteers, supervisors, and response teams coordinate cleanliness, drinking water, safety, and medical aid across Godavari Pushkaralu ghats.',
    },
    te: {
      title: 'పుష్కరాలు కనెక్ట్ ఉద్దేశ్యం',
      message:
        'పుష్కరాలు కనెక్ట్ ఉద్దేశ్యం. గోదావరి పుష్కరాలకు వచ్చే యాత్రికులు, పెద్దవారు మరియు కుటుంబాల కోసం తాగునీరు, శుభ్రత, భద్రత మరియు వైద్య సహాయం వేగంగా అందించేందుకు ఈ వేదిక రూపొందించాము.',
    },
    hi: {
      title: 'पुष्करालु कनेक्ट का उद्देश्य',
      message:
        'पुष्करालु कनेक्ट का उद्देश्य। गोदावरी पुष्करालु में आने वाले श्रद्धालुओं, बुजुर्गों और परिवारों को पानी, स्वच्छता, सुरक्षा और चिकित्सा सहायता समय पर दिलाना हमारा लक्ष्य है।',
    },
  },
  scan: {
    audioKey: 'scan_intro',
    en: {
      title: 'Scan Ghat QR Code',
      message:
        'Scan Ghat QR Code. Hold your camera steady in front of the QR board near you, or choose a ghat quick button below if no board is visible.',
    },
    te: {
      title: 'ఘాట్ క్యూఆర్ కోడ్ స్కాన్',
      message:
        'ఘాట్ క్యూఆర్ కోడ్ స్కాన్ పేజీ. మీ దగ్గర ఉన్న క్యూఆర్ బోర్డుపై కెమెరా చూపించండి. బోర్డు కనిపించకపోతే కింద ఉన్న మీ ఘాట్ బటన్‌ను నొక్కండి.',
    },
    hi: {
      title: 'घाट QR कोड स्कैन करें',
      message:
        'घाट QR कोड स्कैन करें। अपने पास लगे QR बोर्ड के सामने कैमरा रखें। यदि बोर्ड न दिखे तो नीचे अपना घाट चुनें।',
    },
  },
  report: {
    audioKey: 'report_intro',
    en: {
      title: 'Report a Problem',
      message:
        'Report a Problem at {ghat}. Confirm your identified ghat location, pick a problem picture card below, optionally speak or add a photo, and tap Send Report Now.',
    },
    te: {
      title: 'సమస్య తెలియజేయండి',
      message:
        'సమస్య తెలియజేసే పేజీ ({ghat}). మీరు ఉన్న ఘాట్ సరైనదేనా చూసుకోండి. మీ సమస్యకు సంబంధించిన బొమ్మను నొక్కండి, అవసరమైతే మాట్లాడి చెప్పి ఇప్పుడే పంపండి బటన్ నొక్కండి.',
    },
    hi: {
      title: 'समस्या दर्ज करें',
      message:
        'समस्या दर्ज करें ({ghat})। अपना घाट और स्थान जांचें, नीचे अपनी समस्या का चित्र चुनें, बोलकर या फोटो जोड़कर अभी रिपोर्ट भेजें दबाएं।',
    },
  },
  track: {
    audioKey: 'track_intro',
    en: {
      title: 'Track Your Report',
      message:
        'Track Your Report. No account or login is needed. Enter your tracking token or incident ID, or tap one of your recent saved reports below to hear live status.',
    },
    te: {
      title: 'సమస్య స్థితి చూడండి',
      message:
        'సమస్య స్థితి తెలుసుకునే పేజీ. ఎలాంటి లాగిన్ అవసరం లేకుండా మీ ట్రాకింగ్ నంబర్ నమోదు చేయండి లేదా కింద ఉన్న మీ పాత రిపోర్టులపై నొక్కి స్థితి వినండి.',
    },
    hi: {
      title: 'रिपोर्ट की स्थिति देखें',
      message:
        'रिपोर्ट की स्थिति देखें। बिना लॉगिन किए अपना ट्रैकिंग कोड डालें या नीचे अपनी पुरानी रिपोर्ट पर दबाकर ताज़ा जानकारी सुनें।',
    },
  },
  directory: {
    audioKey: 'directory_intro',
    en: {
      title: 'Ghat Map & Facilities',
      message:
        'Ghat Map and Facilities for {ghat}. Explore the satellite ghat map and find nearby washrooms, drinking water taps, medical aid tents, food stalls, and wheelchair assistance points.',
    },
    te: {
      title: 'ఘాట్ మ్యాప్ & సదుపాయాలు',
      message:
        'ఘాట్ మ్యాప్ మరియు సదుపాయాల పేజీ ({ghat}). శాటిలైట్ మ్యాప్‌లో మీ ఘాట్ దగ్గరున్న మరుగుదొడ్లు, తాగునీటి కేంద్రాలు, వైద్య శిబిరాలు మరియు వీల్‌చెయిర్ సదుపాయాలు చూడండి.',
    },
    hi: {
      title: 'घाट नक्शा और सुविधाएं',
      message:
        'घाट नक्शा और सुविधाएं ({ghat})। सैटेलाइट नक्शे पर अपने घाट के पास शौचालय, पीने का पानी, मेडिकल टेंट और व्हीलचेयर सहायता केंद्र देखें।',
    },
  },
  emergency: {
    audioKey: 'emergency_intro',
    en: {
      title: 'Emergency Medical Help',
      message:
        'Emergency Medical Help at {ghat}. For life-threatening emergencies, tap Call 112 immediately for an ambulance, or press any red emergency card below to alert the ghat medical desk.',
    },
    te: {
      title: 'వైద్య అత్యవసర సహాయం',
      message:
        'వైద్య అత్యవసర సహాయం ({ghat}). ఎవరైనా తీవ్ర అస్వస్థతతో ఉంటే వెంటనే 112 కు ఫోన్ చేయండి, లేదా కింద ఉన్న ఎరుపు బటన్ నొక్కి వైద్య బృందానికి వెంటనే సమాచారం పంపండి.',
    },
    hi: {
      title: 'आपातकालीन चिकित्सा मदद',
      message:
        'आपातकालीन चिकित्सा मदद ({ghat})। गंभीर स्थिति में तुरंत 112 पर कॉल करें, या नीचे किसी भी लाल आपातकालीन कार्ड पर दबाएं।',
    },
  },
  adminGenerate: {
    audioKey: 'admin_generate',
    en: {
      title: 'Location QR Manager — Generate QR',
      message:
        'Location QR Manager, Generate QR tab. Enter the district, Ghat ID, Ghat name, zone, and facility description to generate a unique QR board.',
    },
    te: {
      title: 'లొకేషన్ QR మేనేజర్ — QR తయారీ',
      message:
        'లొకేషన్ క్యూఆర్ మేనేజర్, క్యూఆర్ తయారీ విభాగం. జిల్లా, ఘాట్ ఐడీ, ఘాట్ పేరు మరియు జోన్ వివరాలు రాసి ప్రతి ప్రదేశానికి కొత్త క్యూఆర్ బోర్డు తయారు చేయండి.',
    },
    hi: {
      title: 'लोकेशन QR मैनेजर — नया QR बनाएं',
      message:
        'लोकेशन QR मैनेजर, नया QR बनाएं। जिला, घाट आईडी, घाट का नाम और ज़ोन लिखकर प्रत्येक स्थान के लिए नया QR बोर्ड बनाएं।',
    },
  },
  adminRegistry: {
    audioKey: 'admin_registry',
    en: {
      title: 'Location QR Manager — QR Registry',
      message:
        'Location QR Manager, QR Registry tab. Search registered ghat QR codes, filter by district, inspect details, download printable QR posters, or open their reporting page.',
    },
    te: {
      title: 'లొకేషన్ QR మేనేజర్ — QR రిజిస్ట్రీ',
      message:
        'లొకేషన్ క్యూఆర్ మేనేజర్, క్యూఆర్ రిజిస్ట్రీ విభాగం. నమోదు అయిన క్యూఆర్ కోడ్‌లను వెతకండి, వివరాలు పరిశీలించండి మరియు క్యూఆర్ చిత్రాలను డౌన్‌లోడ్ చేసుకోండి.',
    },
    hi: {
      title: 'लोकेशन QR मैनेजर — QR रजिस्ट्री',
      message:
        'लोकेशन QR मैनेजर, QR रजिस्ट्री। सभी पंजीकृत घाट QR कोड खोजें, विवरण देखें और प्रिंट करने के लिए QR चित्र डाउनलोड करें।',
    },
  },
  operations: {
    audioKey: 'operations_intro',
    en: {
      title: 'Coordinator Operations Desk',
      message:
        'Coordinator Operations Desk. Monitor live district reports, set priority, assign independent zone supervisors per destination, review completion proof, and view the Predictive Hotspot Engine.',
    },
    te: {
      title: 'కోఆర్డినేటర్ డెస్క్',
      message:
        'కోఆర్డినేటర్ డెస్క్. జిల్లా వ్యాప్తంగా వచ్చిన సమస్యలను చూడండి, ప్రాధాన్యత నిర్ణయించండి, ప్రతి ప్రదేశానికి సూపర్‌వైజర్‌ను కేటాయించండి మరియు పూర్తయిన పనులను నిర్ధారించండి.',
    },
    hi: {
      title: 'कोऑर्डिनेटर कंट्रोल रूम',
      message:
        'कोऑर्डिनेटर कंट्रोल रूम। सभी रिपोर्ट की समीक्षा करें, प्राथमिकता तय करें, अलग-अलग स्थानों के लिए सुपरवाइज़र चुनें और हॉटस्पॉट पूर्वानुमान देखें।',
    },
  },
  supervisor: {
    audioKey: 'supervisor_intro',
    en: {
      title: 'Zone Supervisor Dashboard',
      message:
        'Zone Supervisor Dashboard. Review incidents assigned to your ghat destinations, allocate available field workers, inspect before and after photos, and submit verified work to the coordinator.',
    },
    te: {
      title: 'జోన్ సూపర్‌వైజర్ డెస్క్',
      message:
        'జోన్ సూపర్‌వైజర్ డెస్క్. మీకు కేటాయించిన ఘాట్ సమస్యలను చూసి ఫీల్డ్ సిబ్బందికి పని అప్పగించండి, ముందు మరియు తర్వాత ఫోటోలను పరిశీలించి తుది ఆమోదం కోసం పంపండి.',
    },
    hi: {
      title: 'ज़ोन सुपरवाइज़र डैशबोर्ड',
      message:
        'ज़ोन सुपरवाइज़र डैशबोर्ड। अपने घाट की रिपोर्ट देखें, कार्यकर्ताओं को काम सौंपें, काम के बाद की फोटो जांचें और अंतिम सत्यापन के लिए भेजें।',
    },
  },
  worker: {
    audioKey: 'worker_intro',
    en: {
      title: 'Field Worker Portal',
      message:
        'Field Worker Mobile Portal. View tasks assigned to you, see exact ghat directions, upload before and after completion photographs, and update progress.',
    },
    te: {
      title: 'ఫీల్డ్ సిబ్బంది పోర్టల్',
      message:
        'ఫీల్డ్ సిబ్బంది మొబైల్ పోర్టల్. మీకు వచ్చిన పనులను చూడండి, ప్రదేశానికి వెళ్ళి పని పూర్తి చేశాక ఫోటోలు జతచేసి సూపర్‌వైజర్ తనిఖీకి పంపండి.',
    },
    hi: {
      title: 'कार्यकर्ता मोबाइल पोर्टल',
      message:
        'कार्यकर्ता मोबाइल पोर्टल। आपको सौंपे गए कार्य देखें, स्थान की जानकारी पाएं, काम से पहले और बाद की फोटो अपलोड करें।',
    },
  },
  login: {
    audioKey: 'login_intro',
    en: {
      title: 'Staff Sign-In Portal',
      message:
        'Staff Sign In. Choose a demonstration Coordinator, Zone Supervisor, or Field Worker role profile to open role-based operations dashboards.',
    },
    te: {
      title: 'సిబ్బంది లాగిన్ పేజీ',
      message:
        'సిబ్బంది లాగిన్ పేజీ. కోఆర్డినేటర్, జోన్ సూపర్‌వైజర్ లేదా ఫీల్డ్ సిబ్బంది ఖాతాను ఎంచుకుని మీ నిర్వహణ డెస్క్‌ను తెరవండి.',
    },
    hi: {
      title: 'स्टाफ लॉगिन पेज',
      message:
        'स्टाफ लॉगिन पेज। डैशबोर्ड खोलने के लिए कोऑर्डिनेटर, ज़ोन सुपरवाइज़र या कार्यकर्ता प्रोफ़ाइल चुनें।',
    },
  },
  feedback: {
    audioKey: 'feedback_intro',
    en: {
      title: 'Share Your Feedback',
      message:
        'Share Your Feedback. Submit suggestions, appreciation, or service feedback about using Pushkaralu Connect. For urgent physical problems at a ghat, please use Report a Problem.',
    },
    te: {
      title: 'మీ అభిప్రాయం చెప్పండి',
      message:
        'మీ అభిప్రాయం చెప్పే పేజీ. ఈ యాప్ ఎలా ఉపయోగపడిందో మీ సూచనలు మరియు అభిప్రాయాలను ఇక్కడ పంచుకోండి. ఘాట్ సమస్యల కోసం సమస్య చెప్పండి పేజీని వాడండి.',
    },
    hi: {
      title: 'अपना फीडबैक दें',
      message:
        'अपना फीडबैक साझा करें। पुष्करालु कनेक्ट के अपने अनुभव और सुझाव यहां लिखें। घाट की किसी समस्या के लिए समस्या बताएं पेज का उपयोग करें।',
    },
  },
}

export function resolveVoiceContext({ pathname = '/', hash = '', subContext = '' } = {}) {
  if (pathname === '/') {
    if (hash === '#how-it-works') return 'howItWorks'
    if (hash === '#purpose') return 'purpose'
    return 'home'
  }
  if (pathname.startsWith('/scan')) return 'scan'
  if (pathname.startsWith('/report') || pathname.startsWith('/ghat/')) return 'report'
  if (pathname.startsWith('/track')) return 'track'
  if (pathname.startsWith('/directory')) return 'directory'
  if (pathname.startsWith('/emergency')) return 'emergency'
  if (pathname.startsWith('/feedback')) return 'feedback'
  if (pathname.startsWith('/admin') || pathname.startsWith('/qr-generator')) {
    return subContext === 'admin:registry' ? 'adminRegistry' : 'adminGenerate'
  }
  if (pathname.startsWith('/operations')) return 'operations'
  if (pathname.startsWith('/supervisor')) return 'supervisor'
  if (pathname.startsWith('/worker')) return 'worker'
  if (pathname.startsWith('/login')) return 'login'
  return 'home'
}

export function getPageAnnouncement(pageKey, language = 'en', options = {}) {
  const entry = PAGE_ANNOUNCEMENTS[pageKey] || PAGE_ANNOUNCEMENTS.home
  const localized = entry[language] || entry.en
  const ghatLabel = options.ghatLabel || ''
  const extraText = options.extraText ? String(options.extraText).trim() : ''

  let message = localized.message
  if (message.includes('{ghat}')) {
    const replacement =
      ghatLabel ||
      (language === 'te'
        ? 'మీరు ఎంచుకున్న ఘాట్'
        : language === 'hi'
          ? 'आपका चुना हुआ घाट'
          : 'your selected ghat')
    message = message.replaceAll('{ghat}', replacement)
  }

  if (extraText) {
    message = `${message} ${extraText}`
  }

  return {
    pageKey: PAGE_ANNOUNCEMENTS[pageKey] ? pageKey : 'home',
    title: localized.title,
    message,
    audioKey: extraText ? null : entry.audioKey,
  }
}
