/**
 * Multilingual UI text & screen-reader audio scripts (English, Telugu, Hindi).
 * Crafted with simple, clear language for elderly visitors, children, and first-time mobile users.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', nativeLabel: 'English', speechLang: 'en-IN' },
  { code: 'te', nativeLabel: 'తెలుగు', speechLang: 'te-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', speechLang: 'hi-IN' },
]

export const CATEGORY_LABELS = {
  'toilet-cleaning': {
    en: { title: 'Clean Toilet Needed', hint: 'Washroom is dirty or needs water' },
    te: { title: 'టాయిలెట్ శుభ్రత', hint: 'బాత్రూమ్ శుభ్రం చేయాలి లేదా నీరు కావాలి' },
    hi: { title: 'शौचालय सफाई', hint: 'शौचालय गंदा है या पानी चाहिए' },
  },
  'toilet-overflow': {
    en: { title: 'Toilet Overflow / Broken', hint: 'Toilet is blocked, leaking, or broken' },
    te: { title: 'టాయిలెట్ లీకేజీ / పాడైంది', hint: 'టాయిలెట్ నిండిపోయింది లేదా పాడైంది' },
    hi: { title: 'शौचालय जाम / टूटा', hint: 'शौचालय बंद है या पानी बह रहा है' },
  },
  'garbage-accumulation': {
    en: { title: 'Garbage / Dustbin Full', hint: 'Trash pile or overflowing dustbin' },
    te: { title: 'చెత్త / డస్ట్‌బిన్ నిండింది', hint: 'చెత్త పేరుకుపోయింది లేదా బిన్ నిండింది' },
    hi: { title: 'कचरा / डस्टबिन भरा', hint: 'कचरे का ढेर या भरा हुआ कूड़ेदान' },
  },
  'drinking-water-shortage': {
    en: { title: 'No Drinking Water', hint: 'Water tap is empty or not working' },
    te: { title: 'తాగునీరు లేదు', hint: 'నీటి కుళాయి ఖాళీగా ఉంది లేదా పనిచేయడం లేదు' },
    hi: { title: 'पीने का पानी नहीं', hint: 'पानी का नल खाली है या बंद है' },
  },
  'water-leakage': {
    en: { title: 'Water Pipe Leakage', hint: 'Water is leaking or flooding path' },
    te: { title: 'నీటి పైపు లీకేజీ', hint: 'పైపు పగిలి నీరు కారుతోంది' },
    hi: { title: 'पानी पाइप लीकेज', hint: 'पाइप से पानी बह रहा है' },
  },
  'food-distribution': {
    en: { title: 'Food / Annadanam Help', hint: 'Food stall issue or shortage' },
    te: { title: 'అన్నదానం / ఆహార సహాయం', hint: 'భోజన కేంద్రం వద్ద సమస్య' },
    hi: { title: 'भोजन / अन्नदान सहायता', hint: 'भोजन वितरण में समस्या' },
  },
  'barricade-damage': {
    en: { title: 'Broken Barricade / Railing', hint: 'Queue railing is loose or broken' },
    te: { title: 'బారికేడ్ / రెయిలింగ్ విరిగింది', hint: 'క్యూ రెయిలింగ్ వదులుగా లేదా విరిగింది' },
    hi: { title: 'बैरिकेड / रेलिंग टूटी', hint: 'कतार की रेलिंग ढीली या टूटी है' },
  },
  'blocked-passage': {
    en: { title: 'Way / Gate Blocked', hint: 'Entry or exit path is jammed' },
    te: { title: 'దారి / గేటు మూసుకుపోయింది', hint: 'వెళ్లే దారి లేదా గేటు అడ్డుగా ఉంది' },
    hi: { title: 'रास्ता / गेट बंद है', hint: 'आने-जाने का रास्ता रुका हुआ है' },
  },
  'lighting-electrical': {
    en: { title: 'Lights / Power Problem', hint: 'Street light off or loose wire' },
    te: { title: 'లైట్లు / కరెంట్ సమస్య', hint: 'దీపాలు వెలగడం లేదు లేదా వైరు సమస్య' },
    hi: { title: 'लाइट / बिजली समस्या', hint: 'स्ट्रीट लाइट बंद है या तार खुला है' },
  },
  'accessibility-help': {
    en: { title: 'Help for Elderly / Disabled', hint: 'Need volunteer support to walk safely' },
    te: { title: 'వృద్ధులు / దివ్యాంగుల సహాయం', hint: 'నడవడానికి వాలంటీర్ సహాయం కావాలి' },
    hi: { title: 'बुजुर्ग / दिव्यांग सहायता', hint: 'चलने के लिए स्वयंसेवक मदद चाहिए' },
  },
  'wheelchair-assistance': {
    en: { title: 'Need a Wheelchair', hint: 'Request wheelchair near your gate' },
    te: { title: 'వీల్‌చెయిర్ కావాలి', hint: 'మీ గేటు వద్దకు వీల్‌చెయిర్ కావాలి' },
    hi: { title: 'व्हीलचेयर चाहिए', hint: 'अपने गेट के पास व्हीलचेयर मंगाएं' },
  },
  'stretcher-assistance': {
    en: { title: 'Need a Stretcher', hint: 'Urgent stretcher for patient' },
    te: { title: 'స్ట్రెచర్ కావాలి', hint: 'రోగి కోసం వెంటనే స్ట్రెచర్ కావాలి' },
    hi: { title: 'स्ट्रेचर चाहिए', hint: 'मरीज के लिए तुरंत स्ट्रेचर चाहिए' },
  },
  'medical-emergency': {
    en: { title: 'Medical Emergency', hint: 'Doctor or first aid needed right now' },
    te: { title: 'వైద్య అత్యవసరం', hint: 'వెంటనే డాక్టర్ లేదా ఫస్ట్ ఎయిడ్ కావాలి' },
    hi: { title: 'चिकित्सा आपातकाल', hint: 'तुरंत डॉक्टर या प्राथमिक उपचार चाहिए' },
  },
  'ambulance-assistance': {
    en: { title: 'Call Ambulance Help', hint: 'Urgent ambulance support needed' },
    te: { title: 'అంబులెన్స్ సహాయం', hint: 'వెంటనే అంబులెన్స్ సహాయం కావాలి' },
    hi: { title: 'एम्बुलेंस सहायता', hint: 'तुरंत एम्बुलेंस मदद चाहिए' },
  },
  'infrastructure-repair': {
    en: { title: 'Steps / Other Repair', hint: 'Broken steps, shade, or other issue' },
    te: { title: 'మెట్లు / ఇతర మరమ్మతు', hint: 'మెట్లు, షెడ్ లేదా ఇతర సమస్య' },
    hi: { title: 'सीढ़ी / अन्य मरम्मत', hint: 'टूटी सीढ़ियां या अन्य समस्या' },
  },
}

export const UI_TEXT = {
  en: {
    appName: 'Pushkaralu Connect',
    subtitle: 'Godavari Pushkaralu 2027 • Easy Help & Ghat Guide',
    listenScreen: 'Listen to Screen',
    stopListening: 'Stop Voice',
    slowVoice: 'Slow Voice',
    normalVoice: 'Normal Voice',
    bigLetters: 'Big Text',
    speakOnTap: 'Speak Buttons',
    autoRead: 'Auto-Read Page',
    tapSpeakerHint: 'Tap the speaker button anytime to hear this page read out loud.',
    noLoginNeeded: 'No login or app download needed',
    currentGhat: 'Your Location (From QR)',
    changeGhat: 'Change Ghat',
    homeCards: {
      reportTitle: 'Report a Problem / Ask Help',
      reportSub: 'Water, toilet, wheelchair, crowd, or repair',
      emergencyTitle: 'Medical & Emergency (112)',
      emergencySub: 'Doctor, ambulance, or stretcher help now',
      mapTitle: 'Find Toilets, Water & Map',
      mapSub: 'See nearby facilities at this ghat',
      trackTitle: 'Check My Report Status',
      trackSub: 'Enter your tracking code to see updates',
    },
    nav: {
      publicHome: 'Visitor Help',
      directory: 'Ghat Map & Facilities',
      report: 'Report Problem',
      track: 'Track Report',
      operations: 'Control Room',
      worker: 'Worker Tasks',
      admin: '500 Ghat QRs',
    },
    steps: {
      step1: 'Step 1: Choose What You Need',
      step2: 'Step 2: Pick Exact Place',
      step3: 'Step 3: Tell Us & Send',
    },
    form: {
      speakProblem: 'Speak Your Problem',
      listeningNow: 'Listening... please speak clearly',
      describeLabel: 'Write or speak short details (optional)',
      describePlaceholder: 'Example: Water tap near Gate 1 is not working...',
      photoLabel: 'Add a Photo (optional)',
      photoHint: 'Take a photo or choose from phone',
      submitBtn: 'Send Report Now',
      sendingBtn: 'Sending Report...',
      backBtn: 'Go Back',
      nextBtn: 'Next Step',
    },
    emergencyBanner: 'For life-threatening emergencies, call 112 right away. This app notifies ghat coordinators and does not replace official 112 ambulance dispatch.',
    call112: 'Call 112 Emergency',
    callMedicalDesk: 'Call Ghat Medical Desk',
    offlineWarning: 'Internet is weak or off. Your report is saved safely on your phone and can be sent when signal returns.',
    offlineEmergencyWarning: 'No internet right now! Do NOT wait for this app in an emergency — please call 112 or ask the nearest volunteer or police post immediately.',
    screenScripts: {
      home: 'Welcome to Pushkaralu Connect. You do not need any login. You are viewing {ghat}. Tap the orange button to report a problem like water or toilet. Tap the red button for medical emergency or 1 1 2. Tap the blue map button to find toilets and drinking water. Tap the purple ticket button to check your report status.',
      report: 'This is the easy 3 step help form for {ghat}. Step 1: tap the picture button that matches your problem. Step 2: choose the zone or washroom or water point. Step 3: speak or type a short note, add a photo if you want, and tap Send Report Now.',
      directory: 'This is the facility finder and map for {ghat}. You can see washrooms, drinking water stations, medical tents, and wheelchair help points on the map or in the large list below.',
      track: 'Here you can check the live status of your complaint without logging in. Type or paste your tracking token, or tap one of your recent reports saved on this phone.',
      emergency: 'Emergency Medical Help for {ghat}. If someone is seriously sick or injured, tap Call 1 1 2 immediately. You can also send an urgent medical or stretcher alert to the ghat control room below.',
    },
  },
  te: {
    appName: 'పుష్కరాలు కనెక్ట్',
    subtitle: 'గోదావరి పుష్కరాలు 2027 • సులభమైన సహాయం & ఘాట్ గైడ్',
    listenScreen: 'స్క్రీన్ వినండి',
    stopListening: 'వాయిస్ ఆపండి',
    slowVoice: 'నెమ్మది వాయిస్',
    normalVoice: 'సాధారణ వాయిస్',
    bigLetters: 'పెద్ద అక్షరాలు',
    speakOnTap: 'బటన్ చదువు',
    autoRead: 'ఆటో-రీడ్',
    tapSpeakerHint: 'ఈ పేజీని గట్టిగా చదవడానికి ఎప్పుడైనా స్పీకర్ బటన్ నొక్కండి.',
    noLoginNeeded: 'లాగిన్ లేదా యాప్ డౌన్‌లోడ్ అవసరం లేదు',
    currentGhat: 'మీ ఘాట్ స్థానం (QR నుండి)',
    changeGhat: 'ఘాట్ మార్చండి',
    homeCards: {
      reportTitle: 'సమస్య చెప్పండి / సహాయం కోరండి',
      reportSub: 'నీరు, టాయిలెట్, వీల్‌చెయిర్ లేదా మరమ్మతు',
      emergencyTitle: 'వైద్య అత్యవసరం (112)',
      emergencySub: 'డాక్టర్, అంబులెన్స్ లేదా స్ట్రెచర్ సహాయం',
      mapTitle: 'టాయిలెట్లు, నీరు & మ్యాప్',
      mapSub: 'సమీపంలోని సదుపాయాలను చూడండి',
      trackTitle: 'నా ఫిర్యాదు స్థితి చూడండి',
      trackSub: 'ట్రాకింగ్ కోడ్‌తో స్థితిని తెలుసుకోండి',
    },
    nav: {
      publicHome: 'యాత్రికుల సహాయం',
      directory: 'ఘాట్ మ్యాప్',
      report: 'సమస్య చెప్పండి',
      track: 'స్థితి చూడండి',
      operations: 'కంట్రోల్ రూమ్',
      worker: 'సిబ్బంది పనులు',
      admin: '500 ఘాట్ QRలు',
    },
    steps: {
      step1: 'దశ 1: మీకు ఏ సహాయం కావాలో ఎంచుకోండి',
      step2: 'దశ 2: ఖచ్చితమైన స్థలాన్ని ఎంచుకోండి',
      step3: 'దశ 3: వివరాలు చెప్పి పంపండి',
    },
    form: {
      speakProblem: 'మాట్లాడి సమస్య చెప్పండి',
      listeningNow: 'వింటున్నాము... స్పష్టంగా మాట్లాడండి',
      describeLabel: 'చిన్న వివరణ రాయండి లేదా మాట్లాడండి (ఐచ్ఛికం)',
      describePlaceholder: 'ఉదాహరణ: గేట్ 1 దగ్గర తాగునీరు రావడం లేదు...',
      photoLabel: 'ఫోటో జతచేయండి (ఐచ్ఛికం)',
      photoHint: 'ఫోటో తీయండి లేదా ఫోన్ నుండి ఎంచుకోండి',
      submitBtn: 'ఇప్పుడే ఫిర్యాదు పంపండి',
      sendingBtn: 'పంపుతోంది...',
      backBtn: 'వెనక్కి',
      nextBtn: 'తదుపరి దశ',
    },
    emergencyBanner: 'ప్రాణాపాయ అత్యవసర పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి. ఈ యాప్ ఘాట్ అధికారులకు సమాచారం అందిస్తుంది.',
    call112: '112 అత్యవసర కాల్',
    callMedicalDesk: 'ఘాట్ మెడికల్ డెస్క్‌కు కాల్',
    offlineWarning: 'ఇంటర్నెట్ బలహీనంగా ఉంది లేదా లేదు. మీ ఫిర్యాదు ఫోన్‌లో భద్రంగా సేవ్ చేయబడింది.',
    offlineEmergencyWarning: 'ప్రస్తుతం ఇంటర్నెట్ లేదు! అత్యవసర పరిస్థితిలో వెంటనే 112 కు కాల్ చేయండి లేదా సమీప వాలంటీర్‌ను అడగండి.',
    screenScripts: {
      home: 'పుష్కరాలు కనెక్ట్‌కు స్వాగతం. లాగిన్ అవసరం లేదు. మీరు ప్రస్తుతం {ghat} వద్ద ఉన్నారు. నీరు లేదా టాయిలెట్ సమస్య చెప్పడానికి నారింజ బటన్ నొక్కండి. వైద్య అత్యవసరానికి ఎరుపు బటన్ నొక్కండి. సమీప సదుపాయాలకు నీలం మ్యాప్ బటన్ నొక్కండి.',
      report: '{ghat} కోసం సులభమైన 3 దశల సహాయ ఫారం. దశ 1: మీ సమస్యకు సరిపోయే బొమ్మ బటన్ నొక్కండి. దశ 2: ప్రదేశాన్ని ఎంచుకోండి. దశ 3: మాట్లాడి లేదా రాసి పంపండి.',
      directory: '{ghat} లోని సదుపాయాల మ్యాప్. టాయిలెట్లు, తాగునీరు, వైద్య శిబిరం మరియు వీల్‌చెయిర్ సహాయ కేంద్రాలను ఇక్కడ చూడండి.',
      track: 'మీ ఫిర్యాదు స్థితిని ఇక్కడ చూడండి. మీ ట్రాకింగ్ కోడ్ నమోదు చేయండి లేదా సేవ్ చేసిన ఫిర్యాదుపై నొక్కండి.',
      emergency: '{ghat} కోసం అత్యవసర వైద్య సహాయం. వెంటనే 1 1 2 కు కాల్ చేయండి లేదా కింద మెడికల్ అలర్ట్ పంపండి.',
    },
  },
  hi: {
    appName: 'पुष्करालु कनेक्ट',
    subtitle: 'गोदावरी पुष्करालु 2027 • आसान सहायता और घाट गाइड',
    listenScreen: 'स्क्रीन सुनें',
    stopListening: 'आवाज़ रोकें',
    slowVoice: 'धीमी आवाज़',
    normalVoice: 'सामान्य आवाज़',
    bigLetters: 'बड़े अक्षर',
    speakOnTap: 'बटन बोलें',
    autoRead: 'ऑटो-रीड',
    tapSpeakerHint: 'इस पेज को ज़ोर से सुनने के लिए कभी भी स्पीकर बटन दबाएं।',
    noLoginNeeded: 'लॉगिन या ऐप डाउनलोड की ज़रूरत नहीं',
    currentGhat: 'आपका स्थान (QR से)',
    changeGhat: 'घाट बदलें',
    homeCards: {
      reportTitle: 'समस्या बताएं / मदद मांगें',
      reportSub: 'पानी, शौचालय, व्हीलचेयर या मरम्मत',
      emergencyTitle: 'चिकित्सा आपातकाल (112)',
      emergencySub: 'तुरंत डॉक्टर, एम्बुलेंस या स्ट्रेचर मदद',
      mapTitle: 'शौचालय, पानी और नक्शा',
      mapSub: 'इस घाट पर पास की सुविधाएं देखें',
      trackTitle: 'मेरी रिपोर्ट की स्थिति देखें',
      trackSub: 'ट्रैकिंग कोड से ताज़ा जानकारी देखें',
    },
    nav: {
      publicHome: 'यात्री सहायता',
      directory: 'घाट नक्शा',
      report: 'समस्या बताएं',
      track: 'स्थिति देखें',
      operations: 'कंट्रोल रूम',
      worker: 'कार्यकर्ता कार्य',
      admin: '500 घाट QR',
    },
    steps: {
      step1: 'चरण 1: आपको क्या मदद चाहिए चुनें',
      step2: 'चरण 2: सही जगह चुनें',
      step3: 'चरण 3: जानकारी दें और भेजें',
    },
    form: {
      speakProblem: 'बोलकर समस्या बताएं',
      listeningNow: 'सुन रहे हैं... कृपया साफ बोलें',
      describeLabel: 'छोटी जानकारी लिखें या बोलें (वैकल्पिक)',
      describePlaceholder: 'उदाहरण: गेट 1 के पास पीने का पानी नहीं आ रहा...',
      photoLabel: 'फ़ोटो जोड़ें (वैकल्पिक)',
      photoHint: 'फ़ोटो लें या फ़ोन से चुनें',
      submitBtn: 'अभी रिपोर्ट भेजें',
      sendingBtn: 'भेजा जा रहा है...',
      backBtn: 'वापस जाएं',
      nextBtn: 'अगला चरण',
    },
    emergencyBanner: 'जानलेवा आपात स्थिति में तुरंत 112 पर कॉल करें। यह ऐप घाट समन्वयकों को सूचित करता है।',
    call112: '112 आपातकालीन कॉल',
    callMedicalDesk: 'घाट मेडिकल डेस्क कॉल करें',
    offlineWarning: 'इंटरनेट कमजोर या बंद है। आपकी रिपोर्ट फ़ोन में सुरक्षित है और नेटवर्क आने पर भेजी जा सकती है।',
    offlineEmergencyWarning: 'अभी इंटरनेट नहीं है! आपात स्थिति में तुरंत 112 पर कॉल करें या पास के स्वयंसेवक से मदद लें।',
    screenScripts: {
      home: 'पुष्करालु कनेक्ट में आपका स्वागत है। लॉगिन की ज़रूरत नहीं है। आप {ghat} पर हैं। पानी या शौचालय की समस्या के लिए नारंगी बटन दबाएं। चिकित्सा आपातकाल के लिए लाल बटन दबाएं। नक्शे के लिए नीला बटन दबाएं।',
      report: '{ghat} के लिए आसान 3 चरण सहायता फ़ॉर्म। चरण 1: अपनी समस्या का चित्र बटन दबाएं। चरण 2: जगह चुनें। चरण 3: बोलकर या लिखकर भेजें।',
      directory: '{ghat} की सुविधाएं और नक्शा। यहां शौचालय, पीने का पानी, मेडिकल टेंट और व्हीलचेयर सहायता केंद्र देखें।',
      track: 'बिना लॉगिन के अपनी शिकायत की स्थिति देखें। अपना ट्रैकिंग कोड डालें या सहेजी गई रिपोर्ट दबाएं।',
      emergency: '{ghat} के लिए आपातकालीन चिकित्सा सहायता। तुरंत 1 1 2 पर कॉल करें या नीचे मेडिकल अलर्ट भेजें।',
    },
  },
}

export function getUiText(lang) {
  return UI_TEXT[lang] || UI_TEXT.en
}

export function getCategoryCopy(categoryId, lang) {
  const entry = CATEGORY_LABELS[categoryId]
  if (!entry) {
    return { title: categoryId, hint: '' }
  }
  return entry[lang] || entry.en
}
