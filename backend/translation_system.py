"""
translation_system.py - Multilingual label translation for VisionForge AI

Translates object detection labels into 10 Indian languages.
Supports: English (en), Hindi (hi), Marathi (mr), Tamil (ta),
          Telugu (te), Kannada (kn), Malayalam (ml), Bengali (bn),
          Gujarati (gu), Punjabi (pa)
"""

# ─── TRANSLATION DICTIONARY ───────────────────────────────────────────────────
# Format: { "english_label": { "lang_code": "translation" } }
LABEL_TRANSLATIONS = {
    "person": {
        "en": "Person", "hi": "व्यक्ति", "mr": "व्यक्ती",
        "ta": "நபர்", "te": "వ్యక్తి", "kn": "ವ್ಯಕ್ತಿ",
        "ml": "വ്യക്തി", "bn": "ব্যক্তি", "gu": "વ્યક્તિ", "pa": "ਵਿਅਕਤੀ"
    },
    "car": {
        "en": "Car", "hi": "कार", "mr": "कार",
        "ta": "கார்", "te": "కారు", "kn": "ಕಾರು",
        "ml": "കാർ", "bn": "গাড়ি", "gu": "કાર", "pa": "ਕਾਰ"
    },
    "bicycle": {
        "en": "Bicycle", "hi": "साइकिल", "mr": "सायकल",
        "ta": "மிதிவண்டி", "te": "సైకిల్", "kn": "ಸೈಕಲ್",
        "ml": "സൈക്കിൾ", "bn": "সাইকেল", "gu": "સાઇકલ", "pa": "ਸਾਈਕਲ"
    },
    "motorcycle": {
        "en": "Motorcycle", "hi": "मोटरसाइकिल", "mr": "मोटरसायकल",
        "ta": "மோட்டார் சைக்கிள்", "te": "మోటార్ సైకిల్", "kn": "ಮೋಟಾರ್ ಸೈಕಲ್",
        "ml": "മോട്ടോർ സൈക്കിൾ", "bn": "মোটরসাইকেল", "gu": "મોટરસાઇકલ", "pa": "ਮੋਟਰਸਾਈਕਲ"
    },
    "bus": {
        "en": "Bus", "hi": "बस", "mr": "बस",
        "ta": "பேருந்து", "te": "బస్సు", "kn": "ಬಸ್",
        "ml": "ബസ്", "bn": "বাস", "gu": "બસ", "pa": "ਬੱਸ"
    },
    "truck": {
        "en": "Truck", "hi": "ट्रक", "mr": "ट्रक",
        "ta": "லாரி", "te": "ట్రక్కు", "kn": "ಟ್ರಕ್",
        "ml": "ട്രക്ക്", "bn": "ট্রাক", "gu": "ટ્રક", "pa": "ਟਰੱਕ"
    },
    "dog": {
        "en": "Dog", "hi": "कुत्ता", "mr": "कुत्रा",
        "ta": "நாய்", "te": "కుక్క", "kn": "ನಾಯಿ",
        "ml": "നായ", "bn": "কুকুর", "gu": "કૂતરો", "pa": "ਕੁੱਤਾ"
    },
    "cat": {
        "en": "Cat", "hi": "बिल्ली", "mr": "मांजर",
        "ta": "பூனை", "te": "పిల్లి", "kn": "ಬೆಕ್ಕು",
        "ml": "പൂച്ച", "bn": "বিড়াল", "gu": "બિલાડી", "pa": "ਬਿੱਲੀ"
    },
    "cow": {
        "en": "Cow", "hi": "गाय", "mr": "गाय",
        "ta": "பசு", "te": "ఆవు", "kn": "ಹಸು",
        "ml": "പശു", "bn": "গরু", "gu": "ગાય", "pa": "ਗਾਂ"
    },
    "bird": {
        "en": "Bird", "hi": "पक्षी", "mr": "पक्षी",
        "ta": "பறவை", "te": "పక్షి", "kn": "ಹಕ್ಕಿ",
        "ml": "പക്ഷി", "bn": "পাখি", "gu": "પક્ષી", "pa": "ਪੰਛੀ"
    },
    "chair": {
        "en": "Chair", "hi": "कुर्सी", "mr": "खुर्ची",
        "ta": "நாற்காலி", "te": "కుర్చీ", "kn": "ಕುರ್ಚಿ",
        "ml": "കസേര", "bn": "চেয়ার", "gu": "ખુરશી", "pa": "ਕੁਰਸੀ"
    },
    "table": {
        "en": "Table", "hi": "मेज़", "mr": "टेबल",
        "ta": "மேசை", "te": "టేబుల్", "kn": "ಟೇಬಲ್",
        "ml": "മേശ", "bn": "টেবিল", "gu": "ટેબલ", "pa": "ਮੇਜ਼"
    },
    "bottle": {
        "en": "Bottle", "hi": "बोतल", "mr": "बाटली",
        "ta": "பாட்டில்", "te": "బాటిల్", "kn": "ಬಾಟಲಿ",
        "ml": "കുപ്പി", "bn": "বোতল", "gu": "બોટલ", "pa": "ਬੋਤਲ"
    },
    "phone": {
        "en": "Phone", "hi": "फ़ोन", "mr": "फोन",
        "ta": "தொலைபேசி", "te": "ఫోన్", "kn": "ಫೋನ್",
        "ml": "ഫോൺ", "bn": "ফোন", "gu": "ફોન", "pa": "ਫ਼ੋਨ"
    },
    "tree": {
        "en": "Tree", "hi": "पेड़", "mr": "झाड",
        "ta": "மரம்", "te": "చెట్టు", "kn": "ಮರ",
        "ml": "മരം", "bn": "গাছ", "gu": "વૃક્ષ", "pa": "ਰੁੱਖ"
    },
    "building": {
        "en": "Building", "hi": "इमारत", "mr": "इमारत",
        "ta": "கட்டிடம்", "te": "భవనం", "kn": "ಕಟ್ಟಡ",
        "ml": "കെട്ടിടം", "bn": "ভবন", "gu": "ઇમારત", "pa": "ਇਮਾਰਤ"
    },
    "road": {
        "en": "Road", "hi": "सड़क", "mr": "रस्ता",
        "ta": "சாலை", "te": "రోడ్డు", "kn": "ರಸ್ತೆ",
        "ml": "റോഡ്", "bn": "রাস্তা", "gu": "રસ્તો", "pa": "ਸੜਕ"
    },
    # ─── Person sub-labels ────────────────────────────────────────
    "male": {
        "en": "Male", "hi": "पुरुष", "mr": "पुरुष",
        "ta": "ஆண்", "te": "పురుషుడు", "kn": "ಪುರುಷ",
        "ml": "പുരുഷൻ", "bn": "পুরুষ", "gu": "પુરુષ", "pa": "ਪੁਰਸ਼"
    },
    "female": {
        "en": "Female", "hi": "महिला", "mr": "स्त्री",
        "ta": "பெண்", "te": "స్త్రీ", "kn": "ಮಹಿಳೆ",
        "ml": "സ്ത്രീ", "bn": "মহিলা", "gu": "સ્ત્રી", "pa": "ਔਰਤ"
    },
    "child": {
        "en": "Child", "hi": "बच्चा", "mr": "मूल",
        "ta": "குழந்தை", "te": "పిల్లవాడు", "kn": "ಮಗು",
        "ml": "കുട്ടി", "bn": "শিশু", "gu": "બાળક", "pa": "ਬੱਚਾ"
    },
    "elderly": {
        "en": "Elderly", "hi": "बुज़ुर्ग", "mr": "वृद्ध",
        "ta": "முதியவர்", "te": "వృద్ధుడు", "kn": "ವೃದ್ಧ",
        "ml": "വൃദ്ധൻ", "bn": "বৃদ্ধ", "gu": "વૃદ્ધ", "pa": "ਬਜ਼ੁਰਗ"
    },
    "person_unknown": {
        "en": "Person (Unknown)", "hi": "व्यक्ति (अज्ञात)", "mr": "व्यक्ती (अज्ञात)",
        "ta": "நபர் (தெரியாத)", "te": "వ్యక్తి (తెలియని)", "kn": "ವ್ಯಕ್ತಿ (ಅಜ್ಞಾತ)",
        "ml": "വ്യക്തി (അജ്ഞാതം)", "bn": "ব্যক্তি (অজানা)", "gu": "વ્યક્તિ (અજ્ઞાત)", "pa": "ਵਿਅਕਤੀ (ਅਣਜਾਣ)"
    },
    # ─── India-specific vehicle sub-labels ────────────────────────
    "autorickshaw": {
        "en": "Auto Rickshaw", "hi": "ऑटो रिक्शा", "mr": "ऑटो रिक्षा",
        "ta": "ஆட்டோ ரிக்ஷா", "te": "ఆటో రిక్షా", "kn": "ಆಟೋ ರಿಕ್ಷಾ",
        "ml": "ഓട്ടോ റിക്ഷ", "bn": "অটো রিকশা", "gu": "ઓટો રિક્ષા", "pa": "ਆਟੋ ਰਿਕਸ਼ਾ"
    },
    "cart": {
        "en": "Cart / Thela", "hi": "ठेला", "mr": "हातगाडी",
        "ta": "தள்ளுவண்டி", "te": "బండి", "kn": "ಗಾಡಿ",
        "ml": "വണ്ടി", "bn": "ঠেলা", "gu": "લારી", "pa": "ਰੇੜ੍ਹੀ"
    },
    "scooter": {
        "en": "Scooter", "hi": "स्कूटर", "mr": "स्कूटर",
        "ta": "ஸ்கூட்டர்", "te": "స్కూటర్", "kn": "ಸ್ಕೂಟರ್",
        "ml": "സ്കൂട്ടർ", "bn": "স্কুটার", "gu": "સ્કૂટર", "pa": "ਸਕੂਟਰ"
    },
    # ─── India-specific animal sub-labels ─────────────────────────
    "buffalo": {
        "en": "Buffalo", "hi": "भैंस", "mr": "म्हैस",
        "ta": "எருமை", "te": "గేదె", "kn": "ಎಮ್ಮೆ",
        "ml": "എരുമ", "bn": "মহিষ", "gu": "ભેંસ", "pa": "ਮੱਝ"
    },
    "goat": {
        "en": "Goat", "hi": "बकरी", "mr": "बकरी",
        "ta": "ஆடு", "te": "మేక", "kn": "ಆಡು",
        "ml": "ആട്", "bn": "ছাগল", "gu": "બકરી", "pa": "ਬੱਕਰੀ"
    },
    "horse": {
        "en": "Horse", "hi": "घोड़ा", "mr": "घोडा",
        "ta": "குதிரை", "te": "గుర్రము", "kn": "ಕುದುರೆ",
        "ml": "കുതിര", "bn": "ঘোড়া", "gu": "ઘોડો", "pa": "ਘੋੜਾ"
    },
    # ─── India-specific environment labels ────────────────────────
    "food_stall": {
        "en": "Food Stall", "hi": "खाने की दुकान", "mr": "खाद्य स्टॉल",
        "ta": "உணவு கடை", "te": "ఆహార దుకాణం", "kn": "ಆಹಾರ ಅಂಗಡಿ",
        "ml": "ഭക്ഷണ കട", "bn": "খাবার দোকান", "gu": "ખાણું દુકાન", "pa": "ਭੋਜਨ ਸਟਾਲ"
    },
    "unknown": {
        "en": "Unknown", "hi": "अज्ञात", "mr": "अज्ञात",
        "ta": "தெரியாத", "te": "తెలియని", "kn": "ಅಜ್ಞಾತ",
        "ml": "അജ്ഞാതം", "bn": "অজানা", "gu": "અજ્ઞાત", "pa": "ਅਣਜਾਣ"
    },
}

# ─── UI STRING TRANSLATIONS ────────────────────────────────────────────────────
UI_STRINGS = {
    "app_name":        {"en": "VisionForge AI", "hi": "विज़नफोर्ज AI", "mr": "विज़नफोर्ज AI",
                        "ta": "விஷன்ஃபோர்ஜ் AI", "te": "విజన్‌ఫోర్జ్ AI", "kn": "ವಿಷನ್‌ಫೋರ್ಜ್ AI",
                        "ml": "വിഷൻഫോർജ് AI", "bn": "ভিশনফোর্জ AI", "gu": "વિઝનફોર્જ AI", "pa": "ਵਿਜ਼ਨਫੋਰਜ AI"},
    "login":           {"en": "Login", "hi": "लॉग इन", "mr": "लॉग इन",
                        "ta": "உள்நுழை", "te": "లాగిన్", "kn": "ಲಾಗಿನ್",
                        "ml": "ലോഗിൻ", "bn": "লগইন", "gu": "લૉગ ઇન", "pa": "ਲੌਗਇਨ"},
    "dashboard":       {"en": "Dashboard", "hi": "डैशबोर्ड", "mr": "डॅशबोर्ड",
                        "ta": "கட்டுப்பாட்டகம்", "te": "డాష్‌బోర్డ్", "kn": "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
                        "ml": "ഡാഷ്‌ബോർഡ്", "bn": "ড্যাশবোর্ড", "gu": "ડૅશબોર્ડ", "pa": "ਡੈਸ਼ਬੋਰਡ"},
    "annotate":        {"en": "Annotate", "hi": "एनोटेट करें", "mr": "एनोटेट करा",
                        "ta": "குறிப்பிடு", "te": "నోట్ చేయి", "kn": "ಟಿಪ್ಪಣಿ ಮಾಡಿ",
                        "ml": "ടിപ്പണി ചൂ", "bn": "টিকা দিন", "gu": "ઍનોટેટ કરો", "pa": "ਐਨੋਟੇਟ ਕਰੋ"},
    "submit":          {"en": "Submit", "hi": "जमा करें", "mr": "सबमिट करा",
                        "ta": "சமர்ப்பி", "te": "సమర్పించు", "kn": "ಸಲ್ಲಿಸು",
                        "ml": "സമർപ്പിക്കുക", "bn": "জমা দিন", "gu": "સબમિટ કરો", "pa": "ਜਮ੍ਹਾਂ ਕਰੋ"},
    "leaderboard":     {"en": "Leaderboard", "hi": "लीडरबोर्ड", "mr": "लीडरबोर्ड",
                        "ta": "தலைவர் பலகை", "te": "లీడర్‌బోర్డ్", "kn": "ಮುಂಚೂಣಿ ಫಲಕ",
                        "ml": "ലീഡർ‌ബോർഡ്", "bn": "লিডারবোর্ড", "gu": "લીડરબોર્ડ", "pa": "ਲੀਡਰਬੋਰਡ"},
    "points":          {"en": "Points", "hi": "अंक", "mr": "गुण",
                        "ta": "புள்ளிகள்", "te": "పాయింట్లు", "kn": "ಅಂಕಗಳು",
                        "ml": "പോയിന്റുകൾ", "bn": "পয়েন্ট", "gu": "પોઇન્ટ", "pa": "ਪੁਆਇੰਟ"},
    "badges":          {"en": "Badges", "hi": "बैज", "mr": "बॅजेस",
                        "ta": "பதக்கங்கள்", "te": "బ్యాడ్జ్‌లు", "kn": "ಬ್ಯಾಡ್ಜ್‌ಗಳು",
                        "ml": "ബാഡ്ജ്കൾ", "bn": "ব্যাজ", "gu": "બ્રૅજ", "pa": "ਬੈਜ"},
}

SUPPORTED_LANGUAGES = [
    {"code": "en", "name": "English", "native": "English"},
    {"code": "hi", "name": "Hindi", "native": "हिन्दी"},
    {"code": "mr", "name": "Marathi", "native": "मराठी"},
    {"code": "ta", "name": "Tamil", "native": "தமிழ்"},
    {"code": "te", "name": "Telugu", "native": "తెలుగు"},
    {"code": "kn", "name": "Kannada", "native": "ಕನ್ನಡ"},
    {"code": "ml", "name": "Malayalam", "native": "മലയാളം"},
    {"code": "bn", "name": "Bengali", "native": "বাংলা"},
    {"code": "gu", "name": "Gujarati", "native": "ગુજરાતી"},
    {"code": "pa", "name": "Punjabi", "native": "ਪੰਜਾਬੀ"},
]


def translate_label(label: str, lang: str) -> str:
    """
    Translate a detection label to the target language.
    Falls back to English if translation not found.
    """
    label_lower = label.lower().replace(" ", "_")
    if label_lower in LABEL_TRANSLATIONS:
        return LABEL_TRANSLATIONS[label_lower].get(lang, label.title())
    return label.title()


def get_ui_string(key: str, lang: str) -> str:
    """Return translated UI string for a given key and language code."""
    if key in UI_STRINGS:
        return UI_STRINGS[key].get(lang, UI_STRINGS[key].get("en", key))
    return key


def get_all_translations(lang: str) -> dict:
    """Return all label translations for a given language (for frontend dictionary)."""
    return {
        label: translations.get(lang, translations.get("en", label))
        for label, translations in LABEL_TRANSLATIONS.items()
    }
