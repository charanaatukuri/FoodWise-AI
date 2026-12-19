import { soundOf } from './sounds.js'
import { distinct, findAllergens, findLanguages, findNutrients, namedWords, normalize, toWords, wordMatches } from './words.js'

// Turns what the user said into one intent, with fixed rules and no network.
// Each entry is a set of words that must all be heard, in any order. A trailing * accepts any ending,
// which covers Telugu and Hindi word endings. More matching words win. A tie is never guessed.
// Telugu and Hindi in English letters are compared by sound, so only words that sounds.js cannot derive are listed.

const keywords = {
  en: {
    go_home: ['home', 'go home', 'back home', 'go back home', 'main page', 'main menu', 'main screen', 'first page', 'start page'],
    go_back: ['back', 'go back', 'previous', 'previous page', 'last page', 'return', 'one step back'],
    help: ['help', 'help me', 'what can say', 'what should say', 'what can ask', 'what can do', 'how use', 'commands'],
    stop: ['stop', 'stop talking', 'stop speaking', 'quiet', 'be quiet', 'silence', 'silent', 'enough', 'shut up'],
    repeat: ['repeat', 'again', 'say again', 'once more', 'one more time', 'what did say', 'pardon', 'come again'],
    continue: ['continue', 'next', 'next step', 'go on', 'go ahead', 'carry on', 'proceed', 'move on', 'read label', 'read photo', 'analyse', 'analyze'],
    yes: ['yes', 'yes please', 'yeah', 'yep', 'ok', 'okay', 'sure', 'of course'],
    no: ['no', 'no thanks', 'no thank you', 'nope', 'not now', 'cancel', 'dont want'],
    expiry_date: ['expiry', 'expiry date', 'expire*', 'best before', 'use by', 'which date', 'what date', 'out of date', 'when can eat', 'how long can eat',
      'fresh', 'food fresh', 'freshness', 'spoiled', 'spoilt', 'rotten', 'gone bad', 'still good'],
    alternatives: ['instead', 'eat instead', 'can eat instead', 'alternative*', 'healthier', 'better option', 'other option', 'substitute', 'something else eat'],
    scan_label: ['scan', 'scan label', 'scan packet', 'scan food', 'check label', 'check packet', 'ingredients'],
    type_label: ['type', 'typing', 'type label', 'type text', 'type ingredients', 'enter text', 'write label', 'use keyboard'],
    my_allergies: ['allergy', 'allergies', 'allergic', 'my allergies', 'allergy list', 'add allergy'],
    language: ['language', 'change language', 'other language', 'different language', 'switch language', 'choose language'],
    assisted_on: ['simple mode', 'easy mode', 'assisted mode', 'simple screen', 'big buttons', 'bigger buttons', 'big text', 'bigger text', 'larger text', 'large text'],
    assisted_off: ['normal mode', 'standard mode', 'simple mode off', 'easy mode off', 'assisted mode off', 'leave simple mode', 'stop simple mode', 'stop easy mode', 'exit simple mode', 'smaller text', 'normal text'],
    slower: ['slow', 'slower', 'slowly', 'slow down', 'speak slowly', 'too fast', 'not so fast', 'dont fast'],
    faster: ['fast', 'faster', 'speed up', 'speak faster', 'quicker', 'quickly', 'too slow', 'hurry up'],
    normal_speed: ['normal speed', 'usual speed', 'regular speed', 'speak normally', 'normal voice', 'reset speed'],
    about_food: ['what in food', 'whats in food', 'what in packet', 'whats in packet', 'whats in this', 'about food', 'about packet'],
    read_results: ['read', 'read results', 'read result', 'read it', 'read aloud', 'results', 'result', 'hear results', 'tell results', 'summary'],
    read_details: ['details', 'more details', 'read details', 'tell more', 'know more', 'full details', 'everything'],
    too_much: ['too much', 'is it too much', 'how many eat', 'how much eat', 'how many can eat', 'how much can eat', 'how many packets', 'daily limit', 'limit', 'eat whole packet'],
    allergens: ['allergens', 'allergen', 'what allergens', 'any allergens', 'allergen information', 'allergy warning', 'allergy information'],
    is_harmful: ['harmful', 'food harmful', 'harmful eat', 'harm', 'dangerous', 'bad for me', 'bad eat', 'can eat', 'can eat this', 'ok eat', 'okay eat', 'should eat', 'safe', 'safe eat'],
    voice_settings: ['settings', 'setting', 'voice settings', 'open settings', 'show settings', 'change settings', 'speech settings', 'voice options'],
    scan_barcode: ['barcode', 'scan barcode', 'barcode camera', 'read barcode', 'open barcode', 'open barcode camera', 'use barcode', 'bar code'],
    take_photo: ['photo', 'picture', 'camera', 'take photo', 'take picture', 'open camera', 'add photo', 'click photo'],
    retake: ['retake', 'retake photo', 'try again', 'take again', 'photo again', 'take photo again', 'another photo', 'take another photo', 'new photo', 'better photo'],
    rotate: ['rotate', 'rotate photo', 'turn photo', 'turn picture', 'rotate right', 'turn right', 'sideways'],
    rotate_left: ['rotate left', 'turn left', 'rotate photo left', 'turn photo left'],
    compare: ['compare', 'compare foods', 'compare packets', 'compare packet', 'compare another packet', 'comparison', 'which better'],
  },
  te: {
    go_home: ['హోమ్*', 'హోం*', 'హోమ్* వెనక్కి', 'ఇంటికి', 'మొదటి పేజీ*', 'ముఖ్య పేజీ*', 'ప్రధాన పేజీ*', 'మెయిన్ పేజీ*', 'modati page', 'home', 'homeki', 'intiki', 'mukhya page', 'modati page*', 'modati peji*', 'mukhya pageki'],
    go_back: ['వెనక్కి', 'వెనక*', 'వెనుక*', 'మునుపటి', 'మునుపటి పేజీ*', 'ముందటి పేజీ*', 'తిరిగి వెళ్లు', 'బ్యాక్', 'venakki', 'venuka*', 'venaki', 'back'],
    help: ['సహాయం', 'సాయం', 'హెల్ప్', 'ఏమి చెప్పగల*', 'ఏమి చెప్పాలి', 'ఏమి చెప్పొచ్చు', 'ఏమి అడగ*', 'ఎలా వాడాలి', 'ఎలా ఉపయోగించాలి', 'sahayam', 'saayam', 'emi cheppali', 'em cheppali', 'em cheppagal*', 'emi cheppagal*'],
    stop: ['ఆపు*', 'ఆపండి', 'ఆపేయ్', 'ఆగు', 'ఆగండి', 'చాలు', 'నిశ్శబ్దం*', 'మాట్లాడకు', 'మాట్లాడవద్దు', 'స్టాప్', 'aapu', 'apu', 'chalu', 'aapandi', 'aagu', 'agu', 'aagandi', 'chaalu'],
    repeat: ['మళ్లీ', 'మళ్లీ చెప్పు', 'మళ్లీ చెప్పండి', 'మరోసారి', 'ఇంకోసారి', 'ఇంకొకసారి', 'తిరిగి చెప్పు', 'ఏమి చెప్పావు', 'ఏమన్నావు', 'రిపీట్', 'malli cheppu', 'malli', 'malli cheppandi', 'marosari', 'inkosari'],
    continue: ['కొనసాగించు', 'కొనసాగించండి', 'కొనసాగు', 'తర్వాత', 'తరువాత', 'తదుపరి', 'ముందుకు', 'కంటిన్యూ', 'నెక్స్ట్', 'లేబుల్* చదువు', 'లేబుల్* చదవండి', 'విశ్లేషించు', 'విశ్లేషించండి', 'konasaginchu', 'tarvata', 'label* chaduvu', 'label* chadavandi', 'munduku'],
    yes: ['అవును', 'అవునండి', 'సరే', 'సరేనండి', 'హా', 'ఓకే', 'అలాగే', 'కావాలి', 'avunu', 'sare', 'అవునా', 'ఔను', 'సరి', 'aunu', 'avunandi', 'avuna', 'sari', 'haa', 'ha', 'ok', 'okay', 'alage'],
    no: ['వద్దు', 'వద్దండి', 'ఇప్పుడు వద్దు', 'లేదు', 'కాదు', 'అక్కర్లేదు', 'అవసరం లేదు', 'నో', 'vaddu', 'kaadu', 'kadu', 'ledu', 'vaddandi', 'vadhu', 'vaddhu', 'oddu', 'na'],
    expiry_date: ['గడువు', 'గడువు తేదీ', 'తేదీ', 'ఎక్స్పైరీ', 'ఎక్స్పైరీ డేట్', 'ఎప్పటి వరకు', 'ఎప్పటి వరకు తిన*', 'ఎప్పటిలోపు', 'gaduvu',
      'తాజా*', 'ఫ్రెష్*', 'పాడైపోయిందా', 'పాడైంది*', 'పాడైందా', 'చెడిపోయిందా', 'చెడిపోయింది', 'కుళ్లి*', 'taja*'],
    alternatives: ['బదులు', 'బదులుగా', 'బదులు* ఏమి తిన*', 'ప్రత్యామ్నాయ*', 'వేరే ఏమి తిన*', 'ఇంకా ఏమి తిన*', 'ఇంకేమి తిన*', 'badulu*'],
    scan_label: ['స్కాన్*', 'లేబుల్ స్కాన్*', 'ప్యాకెట్ స్కాన్*', 'పదార్థాలు', 'లేబుల్ చూడు', 'ప్యాకెట్ చూడు', 'packet chudu', 'label chudu'],
    type_label: ['టైప్*', 'లేబుల్ టైప్*', 'వచనం టైప్*', 'రాస్తాను', 'రాయాలి', 'లేబుల్ రాయాలి', 'కీబోర్డ్'],
    my_allergies: ['అలెర్జీ*', 'అలర్జీ*', 'ఎలర్జీ*', 'నా అలెర్జీ*', 'నా అలర్జీ*', 'అలెర్జీ* చేర్చు', 'అలెర్జీ* జాబితా', 'పడదు', 'పడవు', 'allergy*', 'na allergy*', 'allergy* cherchu', 'padadu'],
    language: ['భాష*', 'భాష మార్చు', 'భాష మార్చండి', 'భాషను మార్చు', 'వేరే భాష*', 'ఇంకో భాష*', 'bhasha marchu', 'basha marchu', 'basha'],
    assisted_on: ['సహాయక విధానం*', 'సులభ విధానం*', 'సులభమైన విధానం*', 'సింపుల్ మోడ్*', 'ఈజీ మోడ్*', 'పెద్ద అక్షరాలు', 'పెద్ద బటన్లు'],
    assisted_off: ['సాధారణ విధానం*', 'మామూలు విధానం*', 'నార్మల్ మోడ్*', 'సహాయక విధానం* ఆపు', 'సహాయక విధానం* ఆపండి', 'సులభ విధానం* ఆపు', 'చిన్న అక్షరాలు'],
    slower: ['నెమ్మది*', 'నెమ్మదిగా మాట్లాడు', 'మెల్లగా', 'నిదానంగా', 'స్లోగా', 'చాలా వేగంగా', 'చాలా ఫాస్ట్*', 'nemmadiga'],
    faster: ['వేగంగా', 'వేగంగా మాట్లాడు', 'త్వరగా', 'తొందరగా', 'ఫాస్ట్*', 'స్పీడ్*', 'చాలా నెమ్మదిగా', 'veganga'],
    normal_speed: ['సాధారణ వేగం*', 'మామూలు వేగం*', 'సాధారణంగా మాట్లాడు', 'మామూలుగా మాట్లాడు', 'మామూలుగా', 'నార్మల్ స్పీడ్*'],
    about_food: ['ఆహారం గురించి', 'ఆహారం గురించి చెప్పు', 'దీని గురించి చెప్పు', 'ప్యాకెట్ గురించి', 'ఇందులో ఏమి', 'ఇందులో ఏమి ఉంది', 'ఇందులో ఏముంది', 'ఏముంది'],
    read_results: ['ఫలితం', 'ఫలితాలు', 'ఫలితాలను చదువు', 'ఫలితాలు చదువు', 'ఫలితం చెప్పు', 'ఫలితాలు చెప్పు', 'ఫలితాలు వినిపించు', 'చదువు', 'చదవండి', 'వినిపించు', 'వినిపించండి', 'సారాంశం', 'రిజల్ట్*', 'phalitalu', 'falitalu', 'result* cheppu', 'result* chaduvu', 'results chaduvu', 'chaduvu', 'chadavandi'],
    read_details: ['వివరాలు', 'మరిన్ని వివరాలు', 'పూర్తి వివరాలు', 'వివరంగా', 'వివరంగా చెప్పు', 'ఇంకా చెప్పు', 'డీటెయిల్స్'],
    too_much: ['ఎంత తిన*', 'ఎన్ని తిన*', 'ఎన్ని ప్యాకెట్లు', 'ఎన్ని ప్యాకెట్లు తిన*', 'ఎక్కువ', 'ఎక్కువా', 'ఎక్కువ అవుతుందా', 'రోజుకు ఎంత', 'రోజుకు ఎంత తిన*', 'పరిమితి*', 'enta tin*', 'entha tin*', 'enni tin*', 'ekkuva', 'ekkuvaa'],
    allergens: ['అలెర్జీ కారకాలు', 'అలెర్జీ కారకం*', 'అలెర్జీ కారకాలు ఉన్నాయా', 'అలెర్జీ హెచ్చరిక*', 'అలెర్జీ సమాచారం', 'అలెర్జెన్*', 'అలెర్జీ ప్రకటన*', 'allergy karakalu', 'allergy* karakalu'],
    is_harmful: ['హానికరమా', 'తింటే హాని*', 'హానికరం', 'హాని*', 'ప్రమాద*', 'తినవచ్చా', 'తినొచ్చా', 'తినచ్చా', 'తినవచ్చు', 'తినకూడదా', 'తినాలా', 'tinavacha', 'tinocha', 'tinavachha', 'tinachha', 'tinochu', 'tinavachu', 'haanikarama'],
    voice_settings: ['సెట్టింగ్*', 'వాయిస్ సెట్టింగ్*', 'సెట్టింగ్* తెరువు', 'సెట్టింగ్* తెరవండి', 'సెట్టింగ్* మార్చు', 'సెట్టింగ్* చూపించు', 'మాట* సెట్టింగ్*'],
    scan_barcode: ['బార్కోడ్*', 'బార్ కోడ్*', 'బార్కోడ్* స్కాన్*', 'బార్ కోడ్* స్కాన్*', 'బార్కోడ్* చదువు'],
    take_photo: ['ఫోటో', 'ఫొటో', 'ఫోటో తీ*', 'ఫొటో తీ*', 'కెమెరా*', 'కెమెరా* తెరువు', 'కెమెరా* ఓపెన్', 'చిత్రం తీ*', 'photo teeyi'],
    retake: ['మళ్లీ ఫోటో', 'మళ్లీ తీ*', 'మళ్లీ ఫోటో తీ*', 'మళ్లీ ప్రయత్నించు', 'మళ్లీ ప్రయత్నించండి', 'మరో ఫోటో', 'మరో ఫోటో తీ*', 'ఇంకో ఫోటో', 'ఇంకో ఫోటో తీ*', 'కొత్త ఫోటో'],
    rotate: ['తిప్పు', 'తిప్పండి', 'ఫోటో* తిప్పు', 'ఫోటో* తిప్పండి', 'కుడికి తిప్పు', 'కుడివైపు తిప్పు', 'రొటేట్*'],
    rotate_left: ['ఎడమకు తిప్పు', 'ఎడమవైపు తిప్పు', 'ఫోటో* ఎడమకు తిప్పు', 'ఎడమకు తిప్పండి'],
    compare: ['పోల్చు', 'పోల్చండి', 'పోల్చాలి', 'పోలిక', 'ప్యాకెట్* పోల్చు', 'మరో ప్యాకెట్* పోల్చు', 'రెండు ప్యాకెట్* పోల్చు', 'కంపేర్*', 'polchu', 'polchandi', 'compare cheyyi', 'maro packet* polchu', 'rendu packet* polchu'],
  },
  hi: {
    go_home: ['होम', 'होम वापस', 'घर', 'मुख्य पेज', 'मुख्य पृष्ठ', 'पहला पेज', 'पहले पेज', 'मेन पेज', 'mukhya page', 'home', 'ghar'],
    go_back: ['वापस', 'पीछे', 'पिछल*', 'पिछल* पेज', 'बैक', 'लौट*', 'wapas', 'vapas', 'peeche', 'piche', 'waapas', 'vaapas', 'peechhe', 'pichla page'],
    help: ['मदद', 'सहायता', 'हेल्प', 'क्या बोल सकत*', 'क्या कह सकत*', 'क्या पूछ सकत*', 'क्या बोलूँ', 'क्या बोलना', 'क्या कहना', 'कैसे इस्तेमाल', 'madad', 'madat', 'sahayata'],
    stop: ['रुको', 'रुकें', 'रुकिए', 'रुक जाओ', 'बंद', 'बंद करो', 'चुप', 'बस', 'शांत', 'मत बोलो', 'स्टॉप', 'ruko', 'chup', 'bas', 'rukiye', 'ruk jao', 'band karo', 'band'],
    repeat: ['फिर से', 'फिर से बोलो', 'फिर से बताओ', 'दोबारा', 'दुबारा', 'एक बार और', 'दोहरा*', 'क्या कहा', 'क्या बोला', 'रिपीट', 'phir se', 'dobara', 'phir se bolo', 'fir se', 'fir se bolo', 'dubara'],
    continue: ['जारी', 'जारी रखें', 'आगे', 'आगे बढ़ो', 'आगे बढ़ें', 'अगला', 'अगला कदम', 'कंटिन्यू', 'नेक्स्ट', 'लेबल पढ़ो', 'लेबल पढ़ें', 'विश्लेषण', 'विश्लेषण करो', 'aage', 'agla', 'aage badho', 'label padh*', 'label padho'],
    yes: ['हाँ', 'जी', 'जी हाँ', 'ठीक', 'ठीक है', 'ओके', 'बिल्कुल', 'ज़रूर', 'haan', 'theek hai', 'ha', 'haa', 'han', 'haan ji', 'ji haan', 'ji', 'theek', 'thik hai', 'thik', 'ok', 'okay', 'bilkul', 'zaroor'],
    no: ['नहीं', 'जी नहीं', 'ना', 'अभी नहीं', 'नहीं चाहिए', 'मत', 'रहने दो', 'नो', 'nahi', 'nahin', 'na', 'naa', 'nai', 'nahi ji', 'ji nahi', 'mat', 'abhi nahi', 'abhi mat'],
    expiry_date: ['तारीख', 'समाप्ति', 'समाप्ति तिथि', 'एक्सपायरी', 'एक्सपायरी डेट', 'एक्सपायर', 'कब तक', 'कब तक खा सकत*', 'kab tak',
      'ताज़ा', 'ताज़ी', 'ताज़े', 'ताज़गी', 'ख़राब', 'सड़*', 'बासी', 'फ्रेश', 'taza', 'taaza', 'kharab', 'kab tak kha sakt*'],
    alternatives: ['बदले', 'बदले क्या खा*', 'जगह क्या खा*', 'बजाय', 'विकल्प', 'और क्या खा*', 'दूसरा क्या खा*', 'badle', 'vikalp'],
    scan_label: ['स्कैन', 'लेबल स्कैन', 'पैकेट स्कैन', 'लेबल जाँचो', 'लेबल देखो', 'सामग्री', 'packet scan'],
    type_label: ['टाइप', 'लेबल टाइप', 'पाठ टाइप', 'लिखना', 'लिखकर', 'लेबल लिख*', 'कीबोर्ड'],
    my_allergies: ['एलर्जी*', 'मेरी एलर्जी', 'एलर्जी जोड़*', 'एलर्जी सूची', 'एलर्जिक', 'अलर्जी', 'meri allergy', 'allergy jodo'],
    language: ['भाषा', 'भाषा बदलो', 'भाषा बदलें', 'दूसरी भाषा', 'भाषा चुनें', 'bhasha', 'bhasha badlo', 'basha badlo'],
    assisted_on: ['सहायता मोड', 'आसान मोड', 'सरल मोड', 'सिंपल मोड', 'ईज़ी मोड', 'बड़े अक्षर', 'बड़े बटन'],
    assisted_off: ['सामान्य मोड', 'साधारण मोड', 'नॉर्मल मोड', 'सहायता मोड बंद', 'आसान मोड बंद', 'सरल मोड बंद', 'छोटे अक्षर', 'सामान्य अक्षर'],
    slower: ['धीरे', 'धीरे बोलो', 'धीमे', 'धीमा', 'धीमी', 'आहिस्ता', 'बहुत तेज़', 'dheere'],
    faster: ['तेज़', 'तेज़ बोलो', 'तेज़ी', 'जल्दी', 'जल्दी बोलो', 'बहुत धीरे', 'बहुत धीमा', 'tez', 'jaldi'],
    normal_speed: ['सामान्य गति', 'साधारण गति', 'नॉर्मल स्पीड', 'सामान्य रफ़्तार', 'सामान्य बोलो', 'आम गति'],
    about_food: ['खाने में क्या', 'पैकेट में क्या', 'इसमें क्या', 'खाने बारे', 'खाने के बारे में', 'इसके बारे में'],
    read_results: ['परिणाम', 'परिणाम पढ़ो', 'परिणाम सुनाओ', 'परिणाम बताओ', 'नतीजा', 'नतीजे', 'नतीजे बताओ', 'पढ़ो', 'पढ़ें', 'पढ़कर सुनाओ', 'सुनाओ', 'सारांश', 'रिज़ल्ट', 'parinam', 'natija', 'natije', 'padho', 'sunao', 'result batao'],
    read_details: ['विस्तार', 'विस्तार से बताओ', 'विवरण', 'और बताओ', 'पूरी जानकारी', 'ज़्यादा जानकारी', 'डिटेल्स'],
    too_much: ['कितना खा*', 'कितने खा*', 'कितनी खा*', 'कितना खा सकत*', 'कितने खा सकत*', 'कितनी खा सकत*', 'कितने पैकेट', 'कितने पैकेट खा*', 'ज़्यादा', 'बहुत ज़्यादा', 'सीमा', 'रोज़ कितना', 'रोज़ कितना खा*', 'kitna kha*', 'kitne kha*', 'zyada', 'kitna kha sakt*', 'kitne kha sakt*', 'kitne packet kha*'],
    allergens: ['एलर्जी कारक', 'एलर्जी कारक बताओ', 'एलर्जी चेतावनी', 'एलर्जी की चेतावनी', 'एलर्जी जानकारी', 'एलर्जी की जानकारी', 'एलर्जन'],
    is_harmful: ['नुकसानदायक', 'नुकसान', 'हानिकारक', 'ख़तरनाक', 'खा सकता', 'खा सकती', 'खा सकते', 'खाना चाहिए', 'खा लूँ', 'खाऊँ', 'खाने लायक', 'nuksan*', 'kha sakta', 'kha sakti', 'kha sakte', 'khana chahiye', 'nuksandayak'],
    voice_settings: ['सेटिंग*', 'सेटिंग्स', 'आवाज़ सेटिंग*', 'वॉइस सेटिंग*', 'सेटिंग* खोलो', 'सेटिंग* खोलें', 'सेटिंग* बदलो', 'सेटिंग* दिखाओ'],
    scan_barcode: ['बारकोड', 'बार कोड', 'बारकोड स्कैन', 'बार कोड स्कैन', 'बारकोड पढ़ो'],
    take_photo: ['फ़ोटो', 'फ़ोटो लो', 'फ़ोटो लें', 'फ़ोटो लेनी', 'फ़ोटो खींच*', 'कैमरा', 'कैमरा खोलो', 'तस्वीर', 'तस्वीर लो', 'photo lo'],
    retake: ['फिर से फ़ोटो', 'फिर से फ़ोटो लो', 'दोबारा फ़ोटो', 'दोबारा फ़ोटो लो', 'दूसरी फ़ोटो', 'दूसरी फ़ोटो लो', 'नई फ़ोटो', 'नई फ़ोटो लो', 'फिर से कोशिश', 'दोबारा कोशिश'],
    rotate: ['घुमाओ', 'घुमाएँ', 'घुमा', 'फ़ोटो घुमाओ', 'फ़ोटो घुमाएँ', 'दाएँ घुमाओ', 'रोटेट'],
    rotate_left: ['बाएँ घुमाओ', 'बाईं ओर घुमाओ', 'फ़ोटो बाएँ घुमाओ', 'बाएँ घुमाएँ'],
    compare: ['तुलना', 'तुलना करो', 'पैकेट तुलना', 'दूसरे पैकेट तुलना', 'दोनों पैकेट तुलना', 'मुकाबला', 'कंपेयर', 'tulna', 'tulna karo'],
  },
}

// Polite and connecting words. Outside a keyword set they never count against a match.
const fillerWords = normalize(`please the a an to me my i you can could would want will do does is are it its this that in of for on at and am have has with there tell
  go now show tell take screen page app foodwise hey sir madam
  దయచేసి నాకు నన్ను నేను నువ్వు మీరు ఈ ఇది ఇందులో దీనికి దీని ఆహారం పేజీ పేజీకి వెళ్లు వెళ్లండి వెళ్దాం తీసుకెళ్లు చేయి చేయండి చెయ్యి ఉందా ఉంది ఇప్పుడు కొంచెం ఒకసారి మరియు నేనూ కి కు ని ను లో పో పోదాం అండి
  कृपया मुझे मैं मुझको आप आपने यह ये इस इसके इसकी इसका है हैं था का की के को पर में से तो पेज जाओ जाएं जाना जाइए चलो चलें चलिए ले करो करें कीजिए दीजिए खाना अब ज़रा हो गया गई और मेरे थोड़ा
  ki ku ni nu lo ee idi naku naaku nenu vellu velu vellandi velli po podam andi cheyi cheyyi cheyandi undi unda cheppu cheppandi pejiki
  kripya mujhe mai main yah yeh hai hain ka ke ko par pe mein se jao jaao jana chalo chale karo kare kijiye bolo batao le lo`).split(' ')
const fillers = new Set(fillerWords)
const soundFillers = new Set(fillerWords.flatMap(word => [word, soundOf(word)]))

const numberWords = [
  ['one', 'first', 'ఒకటి', 'ఒకటవ', 'మొదటిది', 'एक', 'पहला', 'okati', 'oka', 'ek', 'pehla'],
  ['two', 'second', 'రెండు', 'రెండవ', 'రెండోది', 'दो', 'दूसरा', 'rendu', 'do', 'dusra'],
  ['three', 'third', 'మూడు', 'మూడవ', 'మూడోది', 'तीन', 'तीसरा', 'moodu', 'mudu', 'teen', 'tin'],
  ['four', 'fourth', 'నాలుగు', 'నాలుగవ', 'నాలుగోది', 'चार', 'चौथा', 'nalugu', 'naalugu', 'char', 'chaar'],
].map(words => words.map(normalize))
const numberFillers = new Set(['number', 'option', 'నంబర్', 'నెంబర్', 'नंबर'].map(normalize))

// Yes and no must be nearly the whole answer. "No sugar" is not a "no".
const answers = new Set(['yes', 'no'])
// After a question, "yes, tell me" is a yes.
const leastShare = (intent, asked) => answers.has(intent) && !asked ? 0.75 : 0.4
// Only an intent with an action of its own can be offered as a choice.
const choosable = intent => !answers.has(intent) && intent !== 'number' && intent !== 'unclear'
const orWords = new Set(['or', 'లేదా', 'या', 'leda', 'ya'].map(normalize))

// Rules that are one form of a wider intent.
const forms = {
  slower: ['speech_speed', { speed: 'slower' }], faster: ['speech_speed', { speed: 'faster' }],
  normal_speed: ['speech_speed', { speed: 'normal' }],
  assisted_on: ['assisted_mode', { on: true }], assisted_off: ['assisted_mode', { on: false }],
  language: ['change_language', {}],
  rotate_left: ['rotate', { side: 'left' }],
  about_food: ['scan_label', { about: true }],
}

// "Remove peanut allergy" and "I am not allergic to milk" must never add anything.
const removeWords = ['not', 'no', 'dont', 'remove', 'delete', 'clear', 'తీసివేయి', 'తీసివేయండి', 'తీసేయ్*', 'తీసేయి', 'తొలగించ*', 'లేదు', 'లేవు', 'వద్దు',
  'हटा*', 'निकाल*', 'नहीं', 'मत', 'ledu', 'levu', 'vaddu', 'teesey*', 'tiseyi', 'tolaginchu', 'hatao', 'nikalo', 'nahi', 'nahin', 'mat']

const addWords = ['add', 'చేర్చు*', 'చేర్చండి', 'जोड़*', 'cherchu', 'jodo']
// Words that make a question of a nutrient or an allergen, and say little on their own.
const amountWords = ['how', 'much', 'many', 'too', 'ఎంత', 'ఎన్ని', 'ఎక్కువ*', 'कितना', 'कितनी', 'कितने', 'ज़्यादा', 'kitna', 'kitni', 'kitne', 'entha', 'enta', 'enni', 'ekkuva', 'zyada']
const aboutWords = ['packet', 'food', 'there', 'any', 'contain', 'contains', 'whats', 'what', 'say', 'ప్యాకెట్*', 'చెప్పు', 'చెప్పండి', 'ఉన్నాయా', 'ఉన్నాయి', 'ఉంటుందా', 'ఏమైనా', 'ఏమి',
  'पैकेट', 'खाने', 'इसमें', 'बताओ', 'बताइए', 'क्या', 'कोई', 'cheppu', 'unda', 'undi', 'unnaya', 'ante', 'kya', 'batao', 'isme', 'indulo']
const among = list => {
  const words = list.flatMap(word => [false, true].flatMap(bySound => [toWords(word, bySound)]).filter((set, bySound) => !bySound || distinct(set)).flat())
  return token => words.some(word => wordMatches(token, word))
}
const [isRemove, isAdd, isAmount, isAbout] = [removeWords, addWords, amountWords, aboutWords].map(among)

// The rules twice: as written, and by sound.
const books = [false, true].map(bySound => {
  const rules = Object.fromEntries(Object.entries(keywords).map(([lang, intents]) => [lang,
    Object.entries(intents).map(([intent, sets]) => [intent, sets.map(set => toWords(set, bySound)).filter(set => !bySound || distinct(set))])]))
  const words = [...Object.values(rules).flat().flatMap(([, sets]) => sets.flat()), ...namedWords(bySound)]
  return { bySound, rules, fillers: bySound ? soundFillers : fillers, whole: new Set(words.map(({ word }) => word)),
    starts: words.filter(({ word, prefix }) => prefix && word.length > 2).map(({ word }) => word) }
})

// "homeki vellu" and "హోమ్‌కివెళ్లు": a known word with small words joined to its end is taken apart.
// A word that is known as it is stays whole.
function apart(token, book) {
  const known = word => book.whole.has(word) || book.fillers.has(word) || book.starts.some(start => word.startsWith(start))
  if (book.whole.has(token) || book.fillers.has(token)) return [token]
  for (let cut = 3; cut <= token.length - 2; cut += 1) {
    const [base, end] = [token.slice(0, cut), token.slice(cut)].map(part => book.bySound ? soundOf(part) : part)
    if (base.length > 2 && !book.fillers.has(base) && known(base)) {
      const rest = apart(end, book)
      if (rest.every(part => book.fillers.has(part) || isAmount(part))) return [base, ...rest]
    }
  }
  return [token]
}

// Words in named are slots. They are no reason to doubt a match.
function bestSet(tokens, sets, named, fillers) {
  let best = { words: 0, share: 0 }
  for (const set of sets) {
    const used = new Set()
    for (const word of set) {
      const place = tokens.findIndex((token, index) => !used.has(index) && wordMatches(token, word))
      if (place < 0) break
      used.add(place)
    }
    if (used.size < set.length || used.size <= best.words) continue
    const counted = tokens.filter((token, index) => used.has(index) || !(fillers.has(token) || orWords.has(token) || named.has(index)))
    best = { words: used.size, share: used.size / counted.length }
  }
  return best
}

function spokenNumber(tokens) {
  const left = tokens.filter(token => !numberFillers.has(token))
  if (left.length !== 1) return 0
  return /^[1-4]$/.test(left[0]) ? Number(left[0]) : numberWords.findIndex(words => words.includes(left[0])) + 1
}

// All matches for one sentence, best first. Keywords come from the app language, or else from the first other
// language that has any. The name of a language, a nutrient or an allergen can also be enough.
function findMatches(tokens, lang, { rules, fillers, bySound }, asked) {
  const languages = findLanguages(tokens, bySound)
  const allergens = findAllergens(tokens, bySound)
  const nutrients = findNutrients(tokens, bySound)
  const named = new Set([...languages.used, ...allergens.used, ...nutrients.used])
  const keywordsIn = language => rules[language].map(([rule, sets]) => {
    const [intent, slots] = forms[rule] ?? [rule, {}]
    return { intent, slots, ...bestSet(tokens, sets, named, fillers) }
  }).filter(({ intent, words, share }) => words && share >= leastShare(intent, asked))
  const order = [lang, ...Object.keys(rules).filter(other => other !== lang)]
  // "What is in this food?" is a different question once a nutrient or an allergen is named.
  const specific = nutrients.keys.length + allergens.keys.length > 0
  const found = order.map(keywordsIn).map(matches => specific ? matches.filter(({ slots }) => !slots.about) : matches)
    .find(matches => matches.length) ?? []

  // What is left of the sentence after the named slot. A long rest means it is about something else.
  const rest = ({ used }) => tokens.filter((token, index) => !used.has(index) && !fillers.has(token) && !orWords.has(token))
  const push = (intent, words, left) => found.push({ intent, slots: {}, words, share: words / (words + left) })
  const has = wanted => found.some(({ intent }) => intent === wanted)
  if (languages.keys.length && !has('change_language') && rest(languages).length <= 2) {
    push('change_language', 1, rest(languages).length)
  }
  if (nutrients.keys.length) {
    const left = rest(nutrients).filter(token => !isAmount(token) && !isAbout(token)).length
    if (left <= 1) push('ask_nutrient', 1 + tokens.filter(isAmount).length, left)
  } else if (allergens.keys.length && !found.length) {
    const left = rest(allergens).filter(token => !isAbout(token))
    if (left.some(isAdd)) push('my_allergies', 1, 0)
    else if (left.length <= 1) push('allergens', 1, left.length)
  }

  return found.map(match => {
    if (match.intent === 'change_language' && languages.keys.length === 1) return { ...match, slots: { language: languages.keys[0] } }
    if (match.intent === 'ask_nutrient') return { ...match, slots: { nutrients: nutrients.keys } }
    if (!allergens.keys.length || !['my_allergies', 'allergens'].includes(match.intent)) return match
    return match.intent === 'my_allergies' && tokens.some(isRemove) ? match : { ...match, slots: { allergens: allergens.keys } }
  }).sort((a, b) => b.words - a.words)
}

const option = ({ intent, slots }) => ({ intent, slots })
const same = (one, two) => one.intent === two.intent && JSON.stringify(one.slots) === JSON.stringify(two.slots)

// Returns { intent, slots, confidence }, or { intent: 'unclear', options } with two matches or none.
// The app language is tried first. The others follow, because people mix languages.
// asked is true when FoodWise has just asked a yes or no question.
export function matchIntent(transcript, lang, asked = false) {
  const tokens = normalize(transcript).split(' ').filter(Boolean)
  const number = spokenNumber(tokens)
  if (number) return { intent: 'number', slots: { number }, confidence: 1 }
  // "Home or back" names two intents, even though "back home" is one.
  const or = tokens.findIndex(token => orWords.has(token))
  if (or > 0) {
    const sides = [tokens.slice(0, or), tokens.slice(or + 1)].map(side => matchIntent(side.join(' '), lang))
    if (sides.every(({ intent }) => choosable(intent)) && !same(...sides)) return { intent: 'unclear', options: sides.map(option) }
  }
  // By sound only when the words as written say nothing.
  for (const book of books) {
    const words = tokens.flatMap(token => apart(book.bySound ? soundOf(token) : token, book))
    const [first, second] = findMatches(words, lang, book, asked)
    if (!first) continue
    // "Yes, read it" answers the question.
    if (asked && first.words === second?.words && [first, second].some(({ intent }) => intent === 'yes') && ![first, second].some(({ intent }) => intent === 'no')) {
      return { intent: 'yes', slots: {}, confidence: first.share }
    }
    if (first.words !== second?.words) return { ...option(first), confidence: first.share }
    const options = [first, second].map(option)
    return { intent: 'unclear', options: options.every(({ intent }) => choosable(intent)) ? options : [] }
  }
  return { intent: 'unclear', options: [] }
}

const goWords = new Set('go open vellu vellandi velu velli po jao jaao chalo వెళ్లు వెళ్లండి వెళ్లాలి పో जाओ चलो जाना'.split(' ').map(normalize))
// These make no sense as a guess, or work only at one moment.
const notGuessed = new Set(['yes', 'no', 'stop', 'repeat', 'continue', 'retake', 'rotate', 'speech_speed', 'assisted_mode'])
const mostGuesses = 2

// The actions that a half-heard sentence may have meant, likeliest first.
function guessesFor(transcript) {
  const found = new Map()
  const tokens = normalize(transcript).split(' ').filter(Boolean)
  for (const book of books) {
    const words = tokens.flatMap(token => apart(book.bySound ? soundOf(token) : token, book)).filter(token => !book.fillers.has(token))
    for (const [rule, sets] of Object.values(book.rules).flat()) {
      const [intent, slots] = forms[rule] ?? [rule, {}]
      if (notGuessed.has(intent) || slots.about) continue
      const share = Math.max(...sets.map(set => set.filter(word => words.some(token => wordMatches(token, word))).length / set.length))
      if (share >= .5) found.set(intent, Math.max(share, found.get(intent) ?? 0))
    }
  }
  const intents = [...found].sort((a, b) => b[1] - a[1]).map(([intent]) => intent)
  if (tokens.some(token => goWords.has(token))) intents.push('go_home', 'go_back')
  return [...new Set(intents)].slice(0, mostGuesses).map(intent => ({ intent, slots: {} }))
}

// texts are the readings of one sentence, best first. The first one that is understood wins.
// With none, guesses has what the words may have meant.
export function matchHeard(texts, lang, asked = false) {
  const matches = texts.map(text => matchIntent(text, lang, asked))
  return matches.find(({ intent }) => intent !== 'unclear') ?? matches.find(({ options }) => options.length)
    ?? { intent: 'unclear', options: [], guesses: texts.flatMap(guessesFor).slice(0, mostGuesses) }
}
