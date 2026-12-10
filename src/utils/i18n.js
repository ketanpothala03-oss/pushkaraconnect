export const SUPPORTED_LANGUAGES = [
  { code: 'te', nativeLabel: 'తెలుగు', englishName: 'Telugu', speechLang: 'te-IN' },
  { code: 'en', nativeLabel: 'English', englishName: 'English', speechLang: 'en-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi', speechLang: 'hi-IN' },
]

export const CATEGORY_DEFINITIONS = [
  {
    id: 'crowd-congestion',
    labels: {
      te: 'జనసమూహ రద్దీ',
      en: 'Crowd Congestion',
      hi: 'भीड़भाड़',
    },
  },
  {
    id: 'drinking-water',
    labels: {
      te: 'తాగునీటి సమస్య',
      en: 'Drinking Water Problem',
      hi: 'पीने के पानी की समस्या',
    },
  },
  {
    id: 'medical-emergency',
    labels: {
      te: 'వైద్య అత్యవసరం',
      en: 'Medical Emergency',
      hi: 'चिकित्सा आपातकाल',
    },
  },
  {
    id: 'sanitation-garbage',
    labels: {
      te: 'పారిశుద్ధ్యం / చెత్త',
      en: 'Sanitation / Garbage',
      hi: 'सफाई / कचरा',
    },
  },
  {
    id: 'missing-person',
    labels: {
      te: 'తప్పిపోయిన వ్యక్తి',
      en: 'Missing Person',
      hi: 'लापता व्यक्ति',
    },
  },
  {
    id: 'other-problem',
    labels: {
      te: 'ఇతర సమస్య',
      en: 'Other Problem',
      hi: 'अन्य समस्या',
    },
  },
]

export const GHAT_DIRECTORY = [
  {
    id: 'GHAT-01',
    names: {
      te: 'పుష్కర ఘాట్ (రాజమహేంద్రవరం)',
      en: 'Pushkar Ghat (Main Godavari Ghat)',
      hi: 'पुष्कर घाट (मुख्य गोदावरी घाट)',
    },
  },
  {
    id: 'GHAT-02',
    names: {
      te: 'కోటిలింగాల ఘాట్',
      en: 'Kotilingala Ghat',
      hi: 'कोटिलिंगला घाट',
    },
  },
  {
    id: 'GHAT-03',
    names: {
      te: 'సరస్వతి ఘాట్',
      en: 'Saraswati Ghat',
      hi: 'सरस्वती घाट',
    },
  },
  {
    id: 'GHAT-04',
    names: {
      te: 'గౌతమి ఘాట్',
      en: 'Gautami Ghat',
      hi: 'गौतमी घाट',
    },
  },
  {
    id: 'GHAT-05',
    names: {
      te: 'గోష్పాద క్షేత్ర ఘాట్ (కొవ్వూరు)',
      en: 'Gospada Kshetra Ghat (Kovvur)',
      hi: 'गोष्पद क्षेत्र घाट (कोव्वूर)',
    },
  },
  {
    id: 'GHAT-06',
    names: {
      te: 'ప్రధాన సహాయ కేంద్రం / ప్రవేశ ద్వారం',
      en: 'Main Help Desk / Entrance',
      hi: 'मुख्य सहायता केंद्र / प्रवेश द्वार',
    },
  },
]

const GHAT_ALIAS_MAP = {
  '1': 'GHAT-01',
  '01': 'GHAT-01',
  'GHAT-1': 'GHAT-01',
  'GHAT-01': 'GHAT-01',
  PUSHKAR: 'GHAT-01',
  '2': 'GHAT-02',
  '02': 'GHAT-02',
  'GHAT-2': 'GHAT-02',
  'GHAT-02': 'GHAT-02',
  KOTILINGALA: 'GHAT-02',
  '3': 'GHAT-03',
  '03': 'GHAT-03',
  'GHAT-3': 'GHAT-03',
  'GHAT-03': 'GHAT-03',
  SARASWATI: 'GHAT-03',
  '4': 'GHAT-04',
  '04': 'GHAT-04',
  'GHAT-4': 'GHAT-04',
  'GHAT-04': 'GHAT-04',
  GAUTAMI: 'GHAT-04',
  '5': 'GHAT-05',
  '05': 'GHAT-05',
  'GHAT-5': 'GHAT-05',
  'GHAT-05': 'GHAT-05',
  GOSPADA: 'GHAT-05',
  '6': 'GHAT-06',
  '06': 'GHAT-06',
  'GHAT-6': 'GHAT-06',
  'GHAT-06': 'GHAT-06',
  HELP: 'GHAT-06',
}

/**
 * Extracts a Ghat ID from browser URL query parameters or hash query string.
 * Supports ?ghat=..., ?ghatId=..., or ?location=...
 */
export function parseGhatFromLocation(search = '', hash = '') {
  const queryCandidates = []
  if (search) {
    queryCandidates.push(search)
  }
  const hashQueryIndex = hash.indexOf('?')
  if (hashQueryIndex !== -1) {
    queryCandidates.push(hash.slice(hashQueryIndex))
  }

  for (const queryString of queryCandidates) {
    const params = new URLSearchParams(queryString)
    const rawValue =
      params.get('ghat') || params.get('ghatId') || params.get('location')
    if (rawValue && rawValue.trim()) {
      return rawValue.trim()
    }
  }

  return ''
}

/**
 * Resolves a Ghat ID (from QR URL or quick-select card) into display labels.
 */
export function resolveGhatInfo(rawGhatId, lang = 'en') {
  const cleaned = (rawGhatId || '').trim()
  if (!cleaned) {
    return null
  }

  const normalizedKey = cleaned.toUpperCase()
  const canonicalId = GHAT_ALIAS_MAP[normalizedKey] || normalizedKey
  const matched = GHAT_DIRECTORY.find((ghat) => ghat.id === canonicalId)

  if (matched) {
    return {
      id: matched.id,
      displayName: matched.names[lang] || matched.names.en,
      englishName: matched.names.en,
      teluguName: matched.names.te,
      isKnown: true,
    }
  }

  return {
    id: cleaned,
    displayName: cleaned,
    englishName: cleaned,
    teluguName: cleaned,
    isKnown: false,
  }
}

export const TRANSLATIONS = {
  te: {
    backHome: 'హోమ్ పేజీ',
    flowSteps: ['1. సమస్య', '2. పంపండి', '3. నిర్ధారణ'],
    speakInstructions: 'సూచనలు వినండి',
    stopSpeaking: 'ఆపండి',
    speechUnsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ చదువు సదుపాయం అందుబాటులో లేదు.',
    spokenGuideScreen1:
      'గోదావరి పుష్కరాల సహాయ కేంద్రానికి స్వాగతం. ముందుగా మీ భాషను ఎంచుకొని, ఆపై మీ సమస్యను చూపించే చిత్రాన్ని తాకండి.',
    spokenGuideScreen2:
      'మీరు ఎంచుకున్న సమస్య పైన ఉంది. మీ ఘాట్ పేరును నిర్ధారించుకోండి. కావాలంటే ఫోటో లేదా వాయిస్ సందేశం జత చేసి, సహాయ అభ్యర్థన పంపండి బటన్‌ను నొక్కండి.',
    screen1Title: 'ఏ సహాయం కావాలి?',
    screen1Subtitle:
      'మీ భాషను ఎంచుకొని, సమస్యను చూపించే చిత్రాన్ని తాకండి.',
    continueToDetails: 'కొనసాగండి',
    qrLocationLabel: 'QR కోడ్ ద్వారా గుర్తించిన గోదావరి ఘాట్',
    qrLocationHint: 'మీరు స్కాన్ చేసిన QR కోడ్ నుండి ఘాట్ పేరు స్వయంచాలకంగా వచ్చింది.',
    chooseGhatLabel: 'మీ సమీప ఘాట్‌ను ఎంచుకోండి',
    chooseGhatHint: 'QR సమాచారం లేదు. దయచేసి మీరు ఉన్న ఘాట్‌ను తాకండి.',
    screen2Title: 'వివరాలు నిర్ధారించి పంపండి',
    screen2Subtitle:
      'ఫోటో లేదా వాయిస్ సందేశం జత చేయడం ఐచ్ఛికం. టైపింగ్ అవసరం లేదు.',
    selectedIssueLabel: 'ఎంచుకున్న సమస్య',
    changeIssue: 'మార్చండి',
    mediaSectionTitle: 'ఫోటో లేదా వాయిస్ జత చేయండి (ఐచ్ఛికం)',
    photoButton: 'ఫోటో తీయండి / ఎంచుకోండి',
    photoHint: 'సమస్య ఫోటో జత చేయడం పూర్తిగా ఐచ్ఛికం (5 MB లోపు).',
    removePhoto: 'ఫోటో తొలగించండి',
    voiceStart: 'వాయిస్ సందేశం రికార్డ్ చేయండి',
    voiceStop: 'రికార్డింగ్ ఆపండి',
    voiceRecorded: 'వాయిస్ సందేశం సిద్ధంగా ఉంది',
    voiceRemove: 'వాయిస్ తొలగించండి',
    voiceUnsupported: 'ఈ బ్రౌజర్‌లో మైక్రోఫోన్ రికార్డింగ్ అందుబాటులో లేదు.',
    voicePermissionDenied:
      'మైక్రోఫోన్ అనుమతి లభించలేదు. మీరు ఫోటో లేదా స్వల్ప వివరణతో పంపవచ్చు.',
    optionalDetailsTitle: 'అదనపు వివరాలు (ఐచ్ఛికం)',
    noteLabel: 'చిన్న గమనిక (తప్పనిసరి కాదు)',
    notePlaceholder: 'అవసరమైతే ఒకటి రెండు పదాలు రాయండి...',
    contactLabel: 'ఫోన్ నంబర్ (ఐచ్ఛికం)',
    contactPlaceholder: 'ఉదా: 9876543210 (తప్పనిసరి కాదు)',
    submitButton: 'సహాయ అభ్యర్థన పంపండి',
    backToCategories: 'వెనుకకు',
    demoFooterNote:
      'డెమో సూచన: బ్యాకెండ్ అనుసంధానం పూర్తయ్యే వరకు ఈ నివేదిక వాస్తవ అధికారులకు పంపబడదు.',
    validationCategory: 'దయచేసి ఒక సమస్య చిత్రాన్ని ఎంచుకోండి.',
    validationLocation: 'దయచేసి మీరు ఉన్న ఘాట్‌ను ఎంచుకోండి.',
    validationContact:
      'దయచేసి సరైన 10 నుండి 15 అంకెల ఫోన్ నంబర్ ఇవ్వండి లేదా ఖాళీగా ఉంచండి.',
    validationPhotoType: 'దయచేసి సరైన ఫోటో ఫైల్ (JPG, PNG, WebP) ఎంచుకోండి.',
    validationPhotoSize: 'ఫోటో పరిమాణం 5 MB కంటే తక్కువగా ఉండాలి.',
    validationNoteLength: 'వివరణ 500 అక్షరాల లోపు ఉండాలి.',
    successTitle: 'డెమో అభ్యర్థన నమోదు అయింది!',
    successSubtitle:
      'గోదావరి పుష్కరాల సహాయ నమూనాలో మీ అభ్యర్థన నమోదైంది.',
    successDemoNotice:
      'డెమో గమనిక: ఇది డెమో సమర్పణ మాత్రమే. బ్యాకెండ్ ఇంటిగ్రేషన్ పూర్తయ్యే వరకు నివేదికలు అధికారులకు చేరవు.',
    refLabel: 'రిఫరెన్స్ నంబర్',
    categoryLabel: 'సమస్య',
    ghatLabel: 'ఘాట్ / ప్రదేశం',
    photoAttachedLabel: 'ఫోటో',
    voiceAttachedLabel: 'వాయిస్ సందేశం',
    contactSummaryLabel: 'ఫోన్ నంబర్',
    noneLabel: 'జత చేయలేదు',
    voiceIncludedLabel: 'వాయిస్ సందేశం జత చేయబడింది',
    reportAnother: 'మరో సమస్యను తెలియజేయండి',
  },
  en: {
    backHome: 'Homepage',
    flowSteps: ['1. Select Issue', '2. Add & Send', '3. Confirmed'],
    speakInstructions: 'Listen to Instructions',
    stopSpeaking: 'Stop Audio',
    speechUnsupported: 'Audio reading is not supported in this browser.',
    spokenGuideScreen1:
      'Welcome to Godavari Pushkaralu Connect. Choose your preferred language at the top, then tap the picture card that matches the issue you see.',
    spokenGuideScreen2:
      'Review your selected issue and Godavari ghat location. You may optionally take a photo or record a voice message, then tap Send Help Request.',
    screen1Title: 'What help do you need?',
    screen1Subtitle:
      'Select your language and tap the picture card matching your issue.',
    continueToDetails: 'Continue',
    qrLocationLabel: 'Godavari Ghat Detected from QR',
    qrLocationHint: 'Automatically identified from the QR sign you scanned.',
    chooseGhatLabel: 'Tap Your Nearest Godavari Ghat',
    chooseGhatHint:
      'No QR code location was detected. Tap the ghat closest to you.',
    screen2Title: 'Confirm & Send Request',
    screen2Subtitle:
      'Adding a photo or voice message is optional. No typing is required.',
    selectedIssueLabel: 'Selected Issue',
    changeIssue: 'Change',
    mediaSectionTitle: 'Add Photo or Voice Message (Optional)',
    photoButton: 'Take or Choose a Photo',
    photoHint: 'Optional. Capture a photo if safe (up to 5 MB).',
    removePhoto: 'Remove Photo',
    voiceStart: 'Record a Voice Message',
    voiceStop: 'Stop Recording',
    voiceRecorded: 'Voice message ready',
    voiceRemove: 'Delete Voice',
    voiceUnsupported: 'Voice recording is not supported in this browser.',
    voicePermissionDenied:
      'Microphone access was denied. You can still submit without audio.',
    optionalDetailsTitle: 'Extra Details (Optional)',
    noteLabel: 'Short Note (Optional)',
    notePlaceholder: 'Add a short note only if needed...',
    contactLabel: 'Phone Number (Optional)',
    contactPlaceholder: 'e.g., 9876543210 (optional)',
    submitButton: 'Send Help Request',
    backToCategories: 'Back',
    demoFooterNote:
      'Demo Notice: Reports are recorded locally in demo mode and do not reach authorities until backend integration is completed.',
    validationCategory: 'Please tap one of the visual issue cards.',
    validationLocation: 'Please select your Godavari Ghat location.',
    validationContact:
      'Please enter a valid 10 to 15 digit phone number, or leave it blank.',
    validationPhotoType: 'Please choose a valid image file (JPG, PNG, or WebP).',
    validationPhotoSize: 'Photo must be 5 MB or smaller.',
    validationNoteLength: 'Note must be 500 characters or fewer.',
    successTitle: 'Demo Report Recorded',
    successSubtitle:
      'Your Godavari Pushkaralu help request has been logged in demo mode.',
    successDemoNotice:
      'Demo Notice: This is a demonstration submission only. Reports do not reach authorities or response teams until backend integration is completed.',
    refLabel: 'Report Reference Number',
    categoryLabel: 'Selected Issue',
    ghatLabel: 'Godavari Ghat',
    photoAttachedLabel: 'Photo',
    voiceAttachedLabel: 'Voice Message',
    contactSummaryLabel: 'Phone Number',
    noneLabel: 'Not provided',
    voiceIncludedLabel: 'Voice message attached',
    reportAnother: 'Report Another Issue',
  },
  hi: {
    backHome: 'होमपेज',
    flowSteps: ['1. समस्या चुनें', '2. विवरण और भेजें', '3. पुष्टि'],
    speakInstructions: 'निर्देश सुनें',
    stopSpeaking: 'रोकें',
    speechUnsupported: 'इस ब्राउज़र में आवाज से सुनने की सुविधा उपलब्ध नहीं है।',
    spokenGuideScreen1:
      'गोदावरी पुष्करालु कनेक्ट में आपका स्वागत है। कृपया ऊपर अपनी भाषा चुनें और फिर अपनी समस्या वाले चित्र कार्ड को दबाएं।',
    spokenGuideScreen2:
      'अपनी चुनी हुई समस्या और गोदावरी घाट का स्थान जांचें। चाहें तो फोटो या आवाज संदेश जोड़ें और सहायता अनुरोध भेजें बटन दबाएं।',
    screen1Title: 'आपको किस मदद की ज़रूरत है?',
    screen1Subtitle:
      'अपनी भाषा चुनें और अपनी समस्या वाले चित्र कार्ड को दबाएं।',
    continueToDetails: 'आगे बढ़ें',
    qrLocationLabel: 'QR कोड से पहचाना गया गोदावरी घाट',
    qrLocationHint: 'आपके द्वारा स्कैन किए गए QR कोड से स्थान अपने आप जुड़ गया है।',
    chooseGhatLabel: 'अपना नजदीकी गोदावरी घाट चुनें',
    chooseGhatHint:
      'QR स्थान उपलब्ध नहीं है। कृपया अपने पास के घाट को दबाएं।',
    screen2Title: 'जांचें और अनुरोध भेजें',
    screen2Subtitle:
      'फोटो या आवाज संदेश जोड़ना वैकल्पिक है। लिखना अनिवार्य नहीं है।',
    selectedIssueLabel: 'चुनी गई समस्या',
    changeIssue: 'बदलें',
    mediaSectionTitle: 'फोटो या आवाज संदेश जोड़ें (वैकल्पिक)',
    photoButton: 'फोटो लें या चुनें',
    photoHint: 'वैकल्पिक। सुरक्षित हो तो फोटो जोड़ें (5 MB तक)।',
    removePhoto: 'फोटो हटाएं',
    voiceStart: 'आवाज संदेश रिकॉर्ड करें',
    voiceStop: 'रिकॉर्डिंग रोकें',
    voiceRecorded: 'आवाज संदेश तैयार है',
    voiceRemove: 'आवाज हटाएं',
    voiceUnsupported: 'इस ब्राउज़र में आवाज रिकॉर्डिंग उपलब्ध नहीं है।',
    voicePermissionDenied:
      'माइक्रोफोन की अनुमति नहीं मिली। आप बिना ऑडियो के भी भेज सकते हैं।',
    optionalDetailsTitle: 'अतिरिक्त जानकारी (वैकल्पिक)',
    noteLabel: 'संक्षिप्त नोट (अनिवार्य नहीं)',
    notePlaceholder: 'यदि जरूरी हो तो कुछ शब्द लिखें...',
    contactLabel: 'फोन नंबर (वैकल्पिक)',
    contactPlaceholder: 'उदा. 9876543210 (वैकल्पिक)',
    submitButton: 'सहायता अनुरोध भेजें',
    backToCategories: 'पीछे',
    demoFooterNote:
      'डेमो सूचना: बैकएंड इंटीग्रेशन पूरा होने तक रिपोर्ट वास्तविक अधिकारियों तक नहीं भेजी जाती।',
    validationCategory: 'कृपया एक समस्या चित्र कार्ड चुनें।',
    validationLocation: 'कृपया अपना गोदावरी घाट स्थान चुनें।',
    validationContact:
      'कृपया सही 10 से 15 अंकों का फोन नंबर दर्ज करें या खाली छोड़ दें।',
    validationPhotoType: 'कृपया सही फोटो फाइल (JPG, PNG, या WebP) चुनें।',
    validationPhotoSize: 'फोटो 5 MB या उससे कम आकार की होनी चाहिए।',
    validationNoteLength: 'नोट 500 अक्षरों से कम होना चाहिए।',
    successTitle: 'डेमो रिपोर्ट दर्ज हो गई!',
    successSubtitle:
      'आपका गोदावरी पुष्करालु सहायता अनुरोध डेमो मोड में दर्ज हो गया है।',
    successDemoNotice:
      'डेमो सूचना: यह केवल एक डेमो सबमिशन है। बैकएंड इंटीग्रेशन पूरा होने तक यह रिपोर्ट अधिकारियों तक नहीं पहुंचेगी।',
    refLabel: 'रिपोर्ट संदर्भ संख्या',
    categoryLabel: 'चुनी गई समस्या',
    ghatLabel: 'गोदावरी घाट',
    photoAttachedLabel: 'फोटो',
    voiceAttachedLabel: 'आवाज संदेश',
    contactSummaryLabel: 'फोन नंबर',
    noneLabel: 'संलग्न नहीं',
    voiceIncludedLabel: 'आवाज संदेश संलग्न है',
    reportAnother: 'एक और समस्या बताएं',
  },
}
