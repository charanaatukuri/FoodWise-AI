"""Versioned, educational health evidence for exact ingredient catalog IDs."""

from dataclasses import dataclass
from datetime import date
from types import MappingProxyType
from typing import Literal

from .catalog import SourceReference

Locale = Literal["en", "te", "hi"]
EvidenceLevel = Literal["established", "limited", "scoped_assessment", "regulatory_label"]
Topic = Literal["purpose", "health_effect", "exposure", "consumption_context"]

SCHEMA_VERSION = 1
KNOWLEDGE_VERSION = "1.3.0"
INGREDIENT_CATALOG_VERSION = "1.3.0"
REVIEWED_ON = date(2026, 12, 18)


@dataclass(frozen=True)
class LocalizedText:
    en: str
    te: str
    hi: str

    def render(self, locale: Locale) -> str:
        if locale not in ("en", "te", "hi"):
            raise ValueError("Unsupported health knowledge locale")
        return getattr(self, locale)


@dataclass(frozen=True)
class _Finding:
    topic: Topic
    level: EvidenceLevel
    text: LocalizedText
    limitations: LocalizedText
    sources: tuple[SourceReference, ...]


@dataclass(frozen=True)
class HealthFinding:
    topic: Topic
    evidence_level: EvidenceLevel
    explanation: str
    limitations: str
    sources: tuple[SourceReference, ...]


@dataclass(frozen=True)
class HealthKnowledgeResult:
    schema_version: int
    knowledge_version: str
    ingredient_catalog_version: str
    reviewed_on: date
    locale: Locale
    ingredient_id: str
    status: Literal["available", "not_curated"]
    findings: tuple[HealthFinding, ...]
    exposure_note: str


_EXPOSURE_NOTE = LocalizedText(
    "An ingredient name alone cannot establish its amount, total dietary exposure, or individual risk.",
    "పదార్థం పేరుతో మాత్రమే దాని పరిమాణం, ఆహారం ద్వారా మొత్తం తీసుకునే మోతాదు లేదా వ్యక్తిగత ప్రమాదాన్ని అంచనా వేయలేం.",
    "केवल सामग्री के नाम से उसकी मात्रा, पूरे आहार से कुल सेवन या व्यक्तिगत जोखिम का आकलन नहीं हो सकता।",
)

_SUGAR = SourceReference(
    "who_free_sugars", "WHO", "Guideline: Sugars intake for adults and children",
    "https://www.who.int/publications/i/Item/9789241549028", "Global", "2015",
    "Definition of free sugars and recommendations on dental caries",
    "Population-level guidance on free sugars rather than a product-specific dental risk assessment.",
)
_JECFA = SourceReference(
    "jecfa_aspartame", "FAO/WHO JECFA", "Aspartame evaluation and functional class",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/1850",
    "International scientific assessment", "2023", "Functional class and 96th meeting evaluation",
    "Dietary risk assessment. It does not establish the amount present in a particular product.",
)
_IARC = SourceReference(
    "iarc_aspartame", "WHO IARC", "Aspartame hazard and risk assessment results",
    "https://www.iarc.who.int/news-events/aspartame-hazard-and-risk-assessment-results-released",
    "International scientific assessment", "2023", "IARC Group 2B classification and summary of JECFA findings",
    "Hazard classification reflects the strength of evidence. It does not estimate risk at a given intake.",
)
_FSSAI = SourceReference(
    "fssai_aspartame_label", "FSSAI", "Labelling and Display Regulations compendium",
    "https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=36",
    "India", "Version IX, 2026-12-04", "Page 36, aspartame sweetener declarations",
    "Cited for the PKU label context only. Applicability and other requirements depend on the current regulation.",
)
_XANTHAN = SourceReference(
    "efsa_xanthan_2017", "EFSA", "Re-evaluation of xanthan gum (E 415) as a food additive",
    "https://doi.org/10.2903/j.efsa.2017.4909", "European Union", "2017",
    "Use, adult human observations, and refined dietary exposure assessment",
    "General population conclusion applies to assessed exposure. Adult observations concern large repeated intakes.",
)
_XANTHAN_FOLLOWUP = SourceReference(
    "efsa_xanthan_2023", "EFSA", "Xanthan gum (E 415) follow-up and reassessment for infants below 16 weeks",
    "https://doi.org/10.2903/j.efsa.2023.7951", "European Union", "2023",
    "Follow-up assessment for specified food categories and uses",
    "The infant review concerns specified special medical-purpose uses and cannot be generalized to other uses.",
)

def _efsa(id_: str, title: str, doi: str, year: str, locator: str, scope: str) -> SourceReference:
    return SourceReference(id_, "EFSA", title, f"https://doi.org/{doi}", "European Union", year, locator, scope)


_BENZOATES = _efsa("efsa_benzoates", "Re-evaluation of benzoic acid and benzoates (E 210–213)",
    "10.2903/j.efsa.2016.4433", "2016", "Food additive use and refined exposure assessment",
    "Group exposure estimate based on European use and consumption scenarios.")
_SORBATES = _efsa("efsa_sorbates", "Follow-up of the re-evaluation of sorbic acid and potassium sorbate",
    "10.2903/j.efsa.2019.5625", "2019", "Sections 3.4–3.6, including the group assessment",
    "Scope is E 200 and E 202. The review does not establish all reaction products formed during food storage.")
_NITRITE = SourceReference("efsa_nitrite", "EFSA", "Risk assessment of nitrites and nitrates added to food",
    "https://www.efsa.europa.eu/en/corporate/pub/nitritesandnitrates170614", "European Union", "2017",
    "Nitrite use in food, methaemoglobin and nitrosamine formation",
    "Assessment distinguishes nitrite exposure and compounds formed under different conditions.")
_TARTRAZINE = _efsa("efsa_tartrazine", "Re-evaluation of Tartrazine (E 102)",
    "10.2903/j.efsa.2009.1331", "2009", "Intolerance and discussion",
    "Reported reactions do not establish an immune-mediated allergy.")
_SUNSET = _efsa("efsa_sunset_yellow", "Refined exposure assessment for Sunset Yellow FCF (E 110)",
    "10.2903/j.efsa.2014.3765", "2014", "Refined exposure and conclusions",
    "Modelled European uses and populations, with reported use levels.")
_SUCRALOSE = _efsa("efsa_sucralose", "Re-evaluation of sucralose (E 955)",
    "10.2903/j.efsa.2026.9854", "2026", "Existing uses and uncertainty under prolonged high heat",
    "Assessment separates existing uses from proposed uses and high-temperature processing.")
_ACESULFAME = SourceReference("efsa_acesulfame", "EFSA", "Re-evaluation of acesulfame K (E 950)",
    "https://www.efsa.europa.eu/en/plain-language-summary/re-evaluation-acesulfame-k-e-950-food-additive",
    "European Union", "2025", "Findings and data uncertainties",
    "The reviewed uses and population estimates do not establish individual intake.")
_ERYTHRITOL = SourceReference("efsa_erythritol", "EFSA", "Re-evaluation of erythritol (E 968)",
    "https://www.efsa.europa.eu/en/plain-language-summary/re-evaluation-erythritol-e-968-food-additive",
    "European Union", "2023", "Human laxative effects and uncertainty about cardiovascular outcomes",
    "Circulating erythritol in observational studies cannot be assumed to represent additive intake.")
_LECITHIN = _efsa("efsa_lecithins", "Re-evaluation of lecithins (E 322)",
    "10.2903/j.efsa.2017.4742", "2017", "Reported uses, refined exposure and conclusions",
    "The cited general-population conclusion applies above one year of age at assessed exposures.")
_MSG = _efsa("efsa_glutamates", "Re-evaluation of glutamic acid and glutamates (E 620–625)",
    "10.2903/j.efsa.2017.4910", "2017", "Group assessment and dietary exposure scenarios",
    "European model estimates vary with amount, frequency and the sources included.")
_PROPIONATE = _efsa("efsa_propionates", "Re-evaluation of propionic acid and propionates (E 280–283)",
    "10.2903/j.efsa.2014.3779", "2014", "Conclusions on authorised uses and use levels at the time",
    "No numerical intake reference was derived from the available data. The conclusion was specific to assessed uses.")
_PONCEAU = _efsa("efsa_ponceau", "Refined exposure assessment for Ponceau 4R (E 124)",
    "10.2903/j.efsa.2015.4073", "2015", "Refined intake estimates and conclusions",
    "Reported European levels and food consumption data do not describe an individual product or diet.")
_ALLURA = _efsa("efsa_allura", "Refined exposure assessment for Allura Red AC (E 129)",
    "10.2903/j.efsa.2015.4007", "2015", "Refined exposure estimates using additional analytical data",
    "Reported European levels and food consumption data do not describe an individual product or diet.")
_WHO_BOTULISM = SourceReference("who_infant_botulism", "WHO", "Botulism",
    "https://www.who.int/news-room/fact-sheets/detail/botulism", "Global", "2023", "Infant botulism",
    "General public-health guidance for infants. This source does not establish contamination in any specific product.")
_ASCORBIC = _efsa("efsa_ascorbic_acid", "Re-evaluation of ascorbic acid and ascorbates (E 300–302)",
    "10.2903/j.efsa.2015.4087", "2015", "Reported food-additive uses and conclusions",
    "This additive assessment does not establish the vitamin contribution of a serving.")
_CITRIC = SourceReference("jecfa_citric_acid", "FAO/WHO JECFA", "Citric acid (INS 330)",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/3594",
    "International scientific assessment", "1973", "Group evaluation for citric acid and specified citrate salts",
    "The group ADI designation has no numerical value. It is not a recommendation to consume arbitrary amounts.")
_CITRIC_FUNCTION = SourceReference("codex_citric_acid", "Codex Alimentarius",
    "GSFA additive details for citric acid (INS 330)", "https://www.fao.org/gsfaonline/additives/details.html?id=173",
    "International food standard", "Accessed 2026-12-16", "Functional class: acidity regulator",
    "The functional classification establishes neither individual intake nor applicable national permissions.")
_WHEAT = SourceReference("fssai_gluten_method", "FSSAI", "Manual of methods for cereal and cereal products",
    "https://fssai.gov.in/upload/uploadfiles/files/Manual%20of%20methods%20on%20Cereal%20and%20Cereal%20Products.pdf#page=39",
    "India", "Method 03.013:2023", "Determination of gluten in atta, maida and wheat products",
    "The method identifies relevant wheat products. It does not give gluten concentration in a particular food.")
_CELIAC = SourceReference("niddk_celiac_diet", "NIH NIDDK", "Eating, diet, and nutrition for celiac disease",
    "https://www.niddk.nih.gov/health-information/digestive-diseases/celiac-disease/eating-diet-nutrition",
    "United States", "Accessed 2026-12-16", "Foods containing gluten, including wheat and semolina",
    "Celiac disease guidance does not diagnose disease or determine a product's suitability.")
_CURCUMIN = _efsa("efsa_curcumin", "Re-evaluation of curcumin (E 100)",
    "10.2903/j.efsa.2010.1679", "2010", "Maximum-use exposure scenario and conclusions",
    "The assessment concerns the colour additive. It does not establish benefits from turmeric or supplements.")
_CARMOISINE = _efsa("efsa_carmoisine", "Refined exposure assessment for Azorubine/Carmoisine (E 122)",
    "10.2903/j.efsa.2015.4072", "2015", "Maximum-use and refined exposure scenarios",
    "Results differ with the concentrations used in the exposure model.")
_BRILLIANT_BLUE = _efsa("efsa_brilliant_blue_fcf", "Re-evaluation of Brilliant Blue FCF (E 133)",
    "10.2903/j.efsa.2010.1853", "2010", "Refined intake estimate at reported uses",
    "The cited estimate is tied to the reported levels in the 2010 assessment.")
_CARAMEL = SourceReference("efsa_plain_caramel", "EFSA", "Refined exposure assessment for caramel colours",
    "https://www.efsa.europa.eu/en/press/news/121219", "European Union", "2012",
    "Refined assessment for E 150a, E 150c and E 150d",
    "This entry concerns plain caramel colour E 150a. Other caramel classes have different specifications.")
_XYLITOL = SourceReference("jecfa_xylitol", "FAO/WHO JECFA", "Xylitol, WHO Food Additives Series 18",
    "https://www.inchem.org/documents/jecfa/jecmono/v18je16.htm", "International scientific assessment", "1983",
    "Human observations and evaluation",
    "Historical bowel tolerance studies do not establish a personal dose or long-term cardiovascular effects.")
_POLYSORBATE = _efsa("efsa_polysorbate_80", "Re-evaluation of polysorbates (E 432–436)",
    "10.2903/j.efsa.2015.4152", "2015", "Refined polysorbate group exposure assessment",
    "Group estimates include E 433 and do not isolate E 433 intake from a particular product.")
_GLYCERIDES = _efsa("efsa_mono_diglycerides", "Re-evaluation of mono- and diglycerides (E 471)",
    "10.2903/j.efsa.2017.5045", "2017", "Breakdown and contribution to dietary fatty acids",
    "The assessment does not establish fat source or fatty-acid composition of an individual product.")
_GLYCERIDES_INFANT = _efsa("efsa_mono_diglycerides_2021", "Follow-up re-evaluation of mono- and diglycerides (E 471)",
    "10.2903/j.efsa.2021.6885", "2021", "Uses assessed in formula for infants under 16 weeks and follow-up",
    "Infant conclusions apply to the specific formula categories and conditions evaluated.")
_ALGINATE = _efsa("efsa_sodium_alginate", "Re-evaluation of alginic acid and alginates (E 400–404)",
    "10.2903/j.efsa.2017.5049", "2017", "Conclusions on reported food-additive uses",
    "The conclusion concerns the reported uses and estimated exposures, including E 401.")
_CARRAGEENAN = _efsa("efsa_carrageenan", "Re-evaluation of carrageenan (E 407) and processed Eucheuma seaweed",
    "10.2903/j.efsa.2018.5238", "2018", "Uncertainties and conclusions",
    "Historical assessment with data gaps. Conclusions about degraded carrageenan cannot be transferred to food-grade E 407.")
_LOCUST_BEAN = _efsa("efsa_locust_bean", "Follow-up re-evaluation of locust bean gum (E 410)",
    "10.2903/j.efsa.2023.7775", "2023", "Infant risk characterisation and follow-up",
    "Infant conclusions are specific to the assessed formulas, concentrations and scenarios.")
_GUAR = _efsa("efsa_guar", "Follow-up re-evaluation of guar gum (E 412)",
    "10.2903/j.efsa.2024.8748", "2024", "Conclusions on specified infant and young-child foods",
    "Insufficient data for those categories do not show that harm occurred.")
_PHOSPHORIC = _efsa("efsa_phosphoric_acid", "Re-evaluation of phosphoric acid and phosphates",
    "10.2903/j.efsa.2019.5674", "2019", "Group assessment and scope for people with reduced renal function",
    "Group exposure includes dietary sources. The group reference does not apply to moderate or severe reductions in renal function.")
_TBHQ = _efsa("efsa_tbhq", "Refined exposure assessment of tertiary-butyl hydroquinone (E 319)",
    "10.2903/j.efsa.2016.4363", "2016", "Reported versus maximum use scenarios",
    "Modelled group exposure relies on European consumption and concentration data.")
_BHA = _efsa("efsa_bha", "Re-evaluation of butylated hydroxyanisole (E 320)",
    "10.2903/j.efsa.2011.2392", "2011", "Toxicological data and applicability to humans",
    "Rodent findings do not by themselves measure risk from human dietary exposure.")
_BHT = _efsa("efsa_bht", "Re-evaluation of butylated hydroxytoluene (E 321)",
    "10.2903/j.efsa.2012.2588", "2012", "Estimated dietary exposure in adults and children",
    "Some high-intake European child scenarios exceeded the reference in the model.")
_JAGGERY = SourceReference("fssai_cane_jaggery", "FSSAI", "Food product standard for cane jaggery or cane gur",
    "https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_8%20%28Sweetening%20agents%20including%20Honey%29.pdf#page=11",
    "India", "2023-09-01", "Chapter 2.8, cane jaggery identity and analytical standards",
    "The standard describes the food category. It does not establish the amount used in a serving.")
_TURMERIC = SourceReference("nccih_turmeric", "NIH NCCIH", "Turmeric: Usefulness and Safety",
    "https://www.nccih.nih.gov/health/turmeric", "United States", "Accessed 2026-12-16",
    "Culinary use, formulations and limits of the clinical evidence",
    "Research on curcumin preparations and supplements cannot quantify effects of a culinary portion.")
_GINGER = SourceReference("nccih_ginger", "NIH NCCIH", "Ginger: Usefulness and Safety",
    "https://www.nccih.nih.gov/health/ginger", "United States", "Accessed 2026-12-16",
    "Use as a spice and distinction between supplement and food studies",
    "Most studies assessed supplements. They cannot establish benefit at ordinary culinary exposure.")
_MALIC = SourceReference("jecfa_dl_malic_acid", "FAO/WHO JECFA", "DL-malic acid (INS 296)",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/5163",
    "International scientific assessment", "Accessed 2026-12-16", "Functional class and group evaluation",
    "The group assessment excludes D(-)-malic acid and its salts for very young infants.")
_LACTIC = SourceReference("jecfa_lactic_acid", "FAO/WHO JECFA", "Lactic acid (INS 270)",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/3367",
    "International scientific assessment", "Accessed 2026-12-16", "Functional class and evaluation history",
    "The general entry does not identify which form an individual product contains.")
_LACTIC_INFANT = SourceReference("jecfa_lactic_infant", "FAO/WHO JECFA", "Lactic acid evaluation history",
    "https://www.inchem.org/documents/jecfa/jeceval/jec_1252.htm",
    "International scientific assessment", "1973 evaluation", "Comments on D(-) and DL forms in infant foods",
    "The evaluation distinguishes L(+), D(-) and DL forms. The unqualified label name does not identify the form.")
_SODIUM_CARBONATE = SourceReference("jecfa_sodium_carbonate", "FAO/WHO JECFA", "Sodium carbonate (INS 500(i))",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/3252",
    "International scientific assessment", "1965", "Functional class and evaluation",
    "Food-additive identity, rather than evidence about concentrated preparations or total sodium intake.")
_BICARBONATE = SourceReference("jecfa_sodium_bicarbonate", "FAO/WHO JECFA", "Sodium hydrogen carbonate (INS 500(ii))",
    "https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/1892",
    "International scientific assessment", "1965", "Acidity regulation, raising function and evaluation",
    "Food-additive identity, rather than evidence about concentrated preparations or total sodium intake.")
_WHO_SODIUM = SourceReference("who_sodium", "WHO", "Sodium reduction",
    "https://www.who.int/news-room/fact-sheets/detail/sodium-reduction", "Global", "Accessed 2026-12-16",
    "Health effect of diets high in sodium",
    "Population-level evidence about all dietary sources. The ingredient name cannot quantify sodium in a serving.")

_LABELLING = SourceReference("fssai_labelling", "FSSAI", "Labelling and Display Regulations compendium",
    "https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=6",
    "India", "Version IX, 2026-12-04", "Pages 6–7, ingredient class titles, and page 19, regulation 5(14)",
    "Explains label names and declarations. It does not establish the amount or source in a particular product.")
_SULPHITE_LABEL = SourceReference("fssai_sulphite_label", "FSSAI", "Labelling and Display Regulations compendium",
    "https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=19",
    "India", "Version IX, 2026-12-04", "Regulation 5(14)(viii), sulphite declaration",
    "The declaration depends on the concentration, which an ingredient list does not show.")
_FSSAI_STANDARDS = "https://www.fssai.gov.in/docs/food-law/regulations/compendium/food-products-standards/"


def _standard(id_: str, title: str, url: str, locator: str) -> SourceReference:
    return SourceReference(id_, "FSSAI", f"Food Products Standards compendium, {title}", url, "India",
        "Accessed 2026-12-18", locator,
        "The standard describes the food. It does not establish the amount used in a product.")


_DAIRY = _standard("fssai_dairy", "Dairy Products and Analogues",
    _FSSAI_STANDARDS + "Chapter%202_1_Dairy_products_and_analogues.pdf",
    "Pages 26 and 30 (ghee and butter), 32 (milk powders) and 38 (whey powders)")
_OILS = _standard("fssai_fats", "Fats, Oils and Fat Emulsions",
    "https://fssai.gov.in/docs/food-law/regulations/compendium/food-products-standards/Chapter%202_2_Fats_oils%20and%20fat%20emulsions.pdf",
    "Entries 3 (groundnut oil), 19 (palm oil), 20 (palmolein) and 22 (sunflower seed oil)")
_GRAINS = _standard("fssai_cereal_ingredients", "Cereals and Cereal Products",
    _FSSAI_STANDARDS + "Chapter%202_4_Cereals_and_Cereal_products.pdf", "Page 21 (rice flour) and page 31 (maize starch)")
_DEXTROSE = _standard("fssai_dextrose", "Sweetening Agents Including Honey",
    "https://stg-old.fssai.gov.in/upload/uploadfiles/files/Chapter%202_8%20%28Sweetening%20agents%20including%20Honey%29.pdf#page=12",
    "Section 2.8.5, dextrose")
_SEASONINGS = _standard("fssai_salt_seasonings", "Salt, Spices, Condiments and Related Products",
    _FSSAI_STANDARDS + "Chapter%202_9_Salt_Spices_Condiments%20and%20related%20products.pdf",
    "Sections 2.9.3 (chilli powder), 2.9.26 (dried garlic), 2.9.28 (dehydrated onion) and 2.9.30 (edible common salt)")
_CATEGORIES = _standard("fssai_food_categories", "Appendix A food category descriptions",
    "https://stg-old.fssai.gov.in/upload/uploadfiles/files/Appendix%20A%284%29.pdf",
    "Cheese powder (1.6.2.3), vegetables including potatoes (4.2) and salt (12.1.1)")
_WHO_DIET = SourceReference("who_healthy_diet", "WHO", "Healthy diet",
    "https://www.who.int/news-room/fact-sheets/detail/healthy-diet", "Global", "Accessed 2026-12-18",
    "Dietary fat, salt and iodised salt",
    "Population-level guidance about the whole diet. It does not assess one ingredient or product.")
_EFSA_SULPHITES = SourceReference("efsa_sulfites_2022", "EFSA",
    "Follow-up of the re-evaluation of sulfur dioxide and sulfites (E 220–228), plain language summary",
    "https://www.efsa.europa.eu/sites/default/files/2022-11/7594-PLS-sulfites.pdf", "European Union", "2022",
    "Outcomes and limitations", "European assessment of the whole group. It does not cover potassium sulphite (INS 225).")


def _jecfa(id_: str, title: str, entry: int, year: str, locator: str) -> SourceReference:
    return SourceReference(id_, "FAO/WHO JECFA", title,
        f"https://apps.who.int/food-additives-contaminants-jecfa-database/Home/Chemical/{entry}",
        "International scientific assessment", year, locator,
        "Food-additive evaluation. It does not establish the amount in a product or national permissions.")


_AMMONIUM = _jecfa("jecfa_ammonium_hydrogen_carbonate", "Ammonium hydrogen carbonate (INS 503(ii))", 133, "1982",
    "Functional class and evaluation")
_GUANYLATE = _jecfa("jecfa_disodium_guanylate", "Disodium 5'-guanylate (INS 627)", 822, "1993",
    "Functional class and evaluation")
_INOSINATE = _jecfa("jecfa_disodium_inosinate", "Disodium 5'-inosinate (INS 631)", 2512, "1993",
    "Functional class and evaluation")
_SILICA = _jecfa("jecfa_silicon_dioxide", "Silicon dioxide (INS 551)", 2461, "1985, specification reviewed 2017",
    "Functional class and evaluation")
_STARCH_ADIPATE = _jecfa("jecfa_acetylated_distarch_adipate", "Acetylated distarch adipate (INS 1422)", 78, "2016",
    "Functional class and evaluation")
_STARCH_PHOSPHATE = _jecfa("jecfa_hydroxypropyl_distarch_phosphate", "Hydroxypropyl distarch phosphate (INS 1442)", 2343, "2016",
    "Functional class and evaluation")
_DIPHOSPHATE = _jecfa("jecfa_disodium_diphosphate", "Disodium dihydrogen diphosphate (INS 450(i))", 383, "1982",
    "Functional class and phosphorus intake")
_CARAMEL_IV = _jecfa("jecfa_sulphite_ammonia_caramel", "Caramel colour, Class IV (INS 150d)", 1668, "1985",
    "Functional class and intake limit")
_CAROTENES = _jecfa("jecfa_carotenes", "Beta-carotenes (INS 160a(i)–(iv))", 1514, "2019 and 2026",
    "Withdrawal of the intake limit and the 2026 exposure review")
_PAPRIKA = _jecfa("jecfa_paprika_extract", "Paprika extract (INS 160c(ii))", 5866, "2014",
    "Functional class and dietary exposure")

_LABEL_AMOUNT = LocalizedText(
    "The ingredient name alone does not tell you how much was used or how much you ate.",
    "పదార్థం పేరుతో మాత్రమే ఎంత వాడారో, మీరు ఎంత తిన్నారో తెలియదు.",
    "केवल सामग्री के नाम से पता नहीं चलता कि कितनी मात्रा इस्तेमाल हुई या आपने कितनी खाई।",
)
_EU_SCOPE = LocalizedText(
    "This European assessment concerns the uses and exposure scenarios it evaluated. It cannot establish the exposure from a specific product or Indian permissions.",
    "ఈ యూరోపియన్ అంచనా పరిశీలించిన ఉపయోగాలు, తీసుకునే మోతాదులకే వర్తిస్తుంది. ఒక ఉత్పత్తి ద్వారా తీసుకునే మోతాదును లేదా భారతదేశంలోని అనుమతులను ఇది నిర్ధారించదు.",
    "यह यूरोपीय आकलन जाँचे गए उपयोगों और सेवन परिदृश्यों तक सीमित है। इससे किसी खास उत्पाद का सेवन या भारत में उसकी अनुमति तय नहीं होती।",
)


def _purpose(source: SourceReference, text: LocalizedText) -> _Finding:
    return _Finding("purpose", "established", text, _LABEL_AMOUNT, (source,))


def _assessment(source: SourceReference, text: LocalizedText) -> _Finding:
    return _Finding("exposure", "scoped_assessment", text, _EU_SCOPE, (source,))


_BENZOATE_EXPOSURE = _assessment(_BENZOATES, LocalizedText(
    "In some European scenarios, EFSA estimated that children who regularly consumed flavoured drinks could exceed the group intake reference for benzoates.",
    "కొన్ని యూరోపియన్ పరిస్థితుల్లో, రుచికలిపిన పానీయాలను తరచుగా తాగే పిల్లల బెంజోయేట్ల మోతాదు సమూహ సూచికను మించవచ్చని EFSA అంచనా వేసింది.",
    "कुछ यूरोपीय परिदृश्यों में EFSA ने अनुमान लगाया कि स्वादयुक्त पेय नियमित रूप से पीने वाले बच्चे बेंजोएट समूह के सेवन संदर्भ से ऊपर जा सकते हैं।",
))
_SORBATE_EXPOSURE = _assessment(_SORBATES, LocalizedText(
    "EFSA assessed sorbic acid and potassium sorbate together and updated their group intake reference after reviewing new animal data.",
    "కొత్త జంతు అధ్యయనాల సమాచారాన్ని పరిశీలించిన తర్వాత EFSA సోర్బిక్ ఆమ్లం, పొటాషియం సోర్బేట్ రెండింటినీ కలిపి అంచనా వేసి సమూహ మోతాదు సూచికను నవీకరించింది.",
    "नए पशु अध्ययन के आँकड़े देखने के बाद EFSA ने सोर्बिक अम्ल और पोटैशियम सोर्बेट का साथ में आकलन किया और समूह सेवन संदर्भ अद्यतन किया।",
))
_WHEAT_GLUTEN = _Finding("consumption_context", "established", LocalizedText(
    "Wheat contains gluten. Gluten exposure matters for people with celiac disease.",
    "గోధుమలో గ్లూటెన్ ఉంటుంది. సీలియాక్ వ్యాధి ఉన్నవారికి గ్లూటెన్ తీసుకోవడం ప్రాధాన్యం కలిగిన విషయం.",
    "गेहूँ में ग्लूटेन होता है। सीलिएक रोग वाले लोगों के लिए ग्लूटेन का सेवन महत्वपूर्ण है।",
), LocalizedText(
    "The ingredient name does not quantify gluten or establish whether the whole product meets a gluten-free standard.",
    "పదార్థం పేరుతో గ్లూటెన్ మోతాదు లేదా మొత్తం ఉత్పత్తి గ్లూటెన్ రహిత ప్రమాణాన్ని చేరుతుందో తెలియదు.",
    "सामग्री के नाम से ग्लूटेन की मात्रा या पूरे उत्पाद का ग्लूटेन-मुक्त मानक पूरा करना तय नहीं होता।",
), (_CELIAC,))
_GUM_PURPOSE = LocalizedText("This gum is used to thicken or stabilize food.",
    "ఈ గమ్‌ను ఆహారాన్ని చిక్కగా చేయడానికి లేదా దాని స్థిరత్వాన్ని కాపాడటానికి ఉపయోగిస్తారు.",
    "इस गम का उपयोग खाद्य पदार्थ को गाढ़ा या स्थिर करने के लिए होता है।")
_ANTIOXIDANT_PURPOSE = LocalizedText("This antioxidant helps slow oxidation in food.",
    "ఆహారంలో ఆక్సీకరణను నెమ్మదించడానికి ఈ యాంటీఆక్సిడెంట్ సహాయపడుతుంది.",
    "यह एंटीऑक्सीडेंट खाद्य पदार्थ में ऑक्सीकरण धीमा करने में मदद करता है।")
_SODIUM_CONTEXT = _Finding("consumption_context", "established", LocalizedText(
    "This sodium salt contributes to dietary sodium. Diets high in total sodium can raise blood pressure.",
    "ఈ సోడియం లవణం ఆహారంలోని సోడియంకు తోడవుతుంది. మొత్తం సోడియం ఎక్కువగా ఉండే ఆహారం రక్తపోటును పెంచవచ్చు.",
    "यह सोडियम लवण आहार के सोडियम में योगदान देता है। अधिक कुल सोडियम वाला आहार रक्तचाप बढ़ा सकता है।",
), LocalizedText(
    "The nutrition label's sodium amount covers all sources in the product and does not isolate this additive.",
    "పోషక లేబుల్‌లోని సోడియం విలువ ఉత్పత్తిలోని అన్ని మూలాలను కలుపుతుంది. ఈ పదార్థం నుంచి వచ్చే మోతాదు విడిగా తెలియదు.",
    "पोषण लेबल की सोडियम मात्रा उत्पाद के सभी स्रोतों को जोड़ती है। इससे इस योजक का अलग योगदान नहीं पता चलता।",
), (_WHO_SODIUM,))

_SULPHITE_PURPOSE = LocalizedText(
    "This sulphite helps food keep longer and slows colour changes.",
    "ఈ సల్ఫైట్ ఆహారం ఎక్కువ కాలం నిల్వ ఉండటానికి, రంగు మారడాన్ని నెమ్మదించడానికి సహాయపడుతుంది.",
    "यह सल्फाइट खाने को ज़्यादा समय तक टिकाने और उसका रंग बदलना धीमा करने में मदद करता है।",
)
_SALT_CONTEXT = _Finding("consumption_context", "established", LocalizedText(
    "Salt contains sodium. Eating too much sodium can raise blood pressure. WHO recommends less than 5 g of salt a day for adults.",
    "ఉప్పులో సోడియం ఉంటుంది. సోడియం ఎక్కువగా తీసుకుంటే రక్తపోటు పెరగవచ్చు. పెద్దలు రోజుకు 5 గ్రా కంటే తక్కువ ఉప్పు తీసుకోవాలని WHO సూచిస్తుంది.",
    "नमक में सोडियम होता है। ज़्यादा सोडियम लेने से रक्तचाप बढ़ सकता है। WHO वयस्कों को दिन में 5 ग्राम से कम नमक लेने की सलाह देता है।",
), _LABEL_AMOUNT, (_WHO_SODIUM,))
_SATURATED_FAT_CONTEXT = _Finding("consumption_context", "established", LocalizedText(
    "WHO lists butter, ghee and cheese among sources of saturated fat. It advises keeping saturated fat to 10% or less of daily energy.",
    "సంతృప్త కొవ్వు మూలాల్లో వెన్న, నెయ్యి, చీజ్‌ను WHO పేర్కొంది. రోజువారీ శక్తిలో సంతృప్త కొవ్వు 10% మించకూడదని సూచిస్తుంది.",
    "WHO मक्खन, घी और चीज़ को संतृप्त वसा के स्रोतों में गिनता है। वह संतृप्त वसा को दैनिक ऊर्जा के 10% या उससे कम रखने की सलाह देता है।",
), _LABEL_AMOUNT, (_WHO_DIET,))
_PALM_CONTEXT = _Finding("consumption_context", "established", LocalizedText(
    "WHO lists palm oil among sources of saturated fat. It advises keeping saturated fat to 10% or less of daily energy.",
    "సంతృప్త కొవ్వు మూలాల్లో పామాయిల్‌ను WHO పేర్కొంది. రోజువారీ శక్తిలో సంతృప్త కొవ్వు 10% మించకూడదని సూచిస్తుంది.",
    "WHO पाम तेल को संतृप्त वसा के स्रोतों में गिनता है। वह संतृप्त वसा को दैनिक ऊर्जा के 10% या उससे कम रखने की सलाह देता है।",
), _LABEL_AMOUNT, (_WHO_DIET,))
_FREE_SUGAR_CONTEXT = _Finding("consumption_context", "established", LocalizedText(
    "When this is added to food, it counts towards free sugars, which WHO advises limiting.",
    "దీన్ని ఆహారంలో కలిపితే అది స్వేచ్ఛా చక్కెరల్లోకి వస్తుంది. వాటిని పరిమితం చేయాలని WHO సూచిస్తుంది.",
    "इसे खाने में मिलाने पर यह मुक्त शर्करा में गिना जाता है, जिसे WHO सीमित रखने की सलाह देता है।",
), _LABEL_AMOUNT, (_SUGAR,))
_SULPHITE_EXPOSURE = _Finding("exposure", "limited", LocalizedText(
    "In 2022 EFSA withdrew its intake limit for sulphites because there was not enough data. It raised some safety concerns for people who eat a lot of foods with sulphites.",
    "తగిన సమాచారం లేనందున సల్ఫైట్ల మోతాదు పరిమితిని EFSA 2022లో ఉపసంహరించింది. సల్ఫైట్లు ఉన్న ఆహారాన్ని ఎక్కువగా తినేవారి విషయంలో కొన్ని భద్రతా ఆందోళనలను వ్యక్తం చేసింది.",
    "पर्याप्त आँकड़े न होने के कारण EFSA ने 2022 में सल्फाइट की सेवन सीमा वापस ले ली। उसने सल्फाइट वाले खाद्य ज़्यादा खाने वालों के लिए कुछ सुरक्षा चिंताएँ बताईं।",
), _EU_SCOPE, (_EFSA_SULPHITES,))
_SULPHITE_DECLARATION = _Finding("consumption_context", "regulatory_label", LocalizedText(
    "FSSAI lists sulphite among allergens that must be declared when a food has 10 mg/kg or more.",
    "ఆహారంలో 10 mg/kg లేదా అంతకంటే ఎక్కువ సల్ఫైట్ ఉంటే దాన్ని అలెర్జీ కారకంగా ప్రకటించాలని FSSAI నియమాలు చెబుతున్నాయి.",
    "FSSAI के अनुसार खाने में 10 mg/kg या उससे ज़्यादा सल्फाइट होने पर उसे एलर्जी कारक के रूप में घोषित करना ज़रूरी है।",
), LocalizedText(
    "The ingredient list shows that a sulphite was used. It does not show how much is in the food.",
    "సల్ఫైట్ వాడారని పదార్థాల జాబితా చూపిస్తుంది. ఆహారంలో ఎంత ఉందో చూపించదు.",
    "सामग्री सूची बताती है कि सल्फाइट डाला गया। वह यह नहीं बताती कि खाने में कितना है।",
), (_SULPHITE_LABEL,))


def _no_numeric_limit(source: SourceReference) -> _Finding:
    return _Finding("exposure", "scoped_assessment", LocalizedText(
        "JECFA did not set a numerical daily intake limit for this additive.",
        "ఈ సంకలితానికి JECFA సంఖ్యాత్మక రోజువారీ మోతాదు పరిమితిని నిర్ణయించలేదు.",
        "JECFA ने इस योजक के लिए संख्यात्मक दैनिक सेवन सीमा तय नहीं की।",
    ), LocalizedText(
        "The designation concerns evaluated food uses and does not imply unrestricted consumption.",
        "ఈ నిర్ణయం పరిశీలించిన ఆహార ఉపయోగాలకు సంబంధించినది. పరిమితి లేకుండా తీసుకోవచ్చని దీని అర్థం కాదు.",
        "यह निष्कर्ष आकलित खाद्य उपयोगों के लिए है। इसका मतलब असीमित सेवन नहीं है।",
    ), (source,))


_PROFILES = MappingProxyType({
    "salt": (
        _purpose(_SEASONINGS, LocalizedText(
            "Salt is used to season food.",
            "ఉప్పును ఆహారానికి రుచి కోసం వాడతారు.",
            "नमक का उपयोग खाने में स्वाद के लिए होता है।",
        )),
        _SALT_CONTEXT,
    ),
    "iodised_salt": (
        _purpose(_WHO_DIET, LocalizedText(
            "Iodised salt is salt with added iodine. WHO names it as one way to avoid iodine deficiency.",
            "అయోడిన్ కలిపిన ఉప్పు ఇది. అయోడిన్ లోపాన్ని నివారించే మార్గాల్లో ఇది ఒకటని WHO చెబుతోంది.",
            "इस नमक में आयोडीन मिलाया जाता है। WHO इसे आयोडीन की कमी से बचने का एक तरीका बताता है।",
        )),
        _SALT_CONTEXT,
    ),
    "black_salt": (
        _purpose(_CATEGORIES, LocalizedText(
            "Black salt (kala namak) is a traditional type of salt.",
            "నల్ల ఉప్పు ఒక సంప్రదాయ ఉప్పు రకం.",
            "काला नमक एक पारंपरिक प्रकार का नमक है।",
        )),
        _SALT_CONTEXT,
    ),
    "milk_solids": (
        _purpose(_LABELLING, LocalizedText(
            "Milk solids is a label name for ingredients that come only from milk.",
            "పాల నుంచి మాత్రమే వచ్చే పదార్థాలకు లేబుల్‌పై వాడే పేరు పాల ఘనపదార్థాలు.",
            "दुग्ध ठोस केवल दूध से बनी सामग्री के लिए लेबल पर इस्तेमाल होने वाला नाम है।",
        )),
    ),
    "milk_powder": (
        _purpose(_DAIRY, LocalizedText(
            "Milk powder is milk with most of its water removed.",
            "పాలలోని ఎక్కువ నీటిని తొలగిస్తే పాల పొడి వస్తుంది.",
            "दूध का अधिकांश पानी निकालने पर दूध पाउडर बनता है।",
        )),
    ),
    "whey_powder": (
        _purpose(_DAIRY, LocalizedText(
            "Whey powder is a milk product made by drying whey.",
            "వేను ఎండబెట్టి తయారు చేసే పాల ఉత్పత్తి వే పొడి.",
            "व्हे पाउडर, व्हे को सुखाकर बनाया गया दुग्ध उत्पाद है।",
        )),
    ),
    "butter": (
        _purpose(_DAIRY, LocalizedText(
            "Butter is a fatty food made from milk.",
            "వెన్న పాలతో తయారయ్యే కొవ్వు పదార్థం.",
            "मक्खन दूध से बना वसायुक्त खाद्य है।",
        )),
        _SATURATED_FAT_CONTEXT,
    ),
    "ghee": (
        _purpose(_DAIRY, LocalizedText(
            "Ghee is milk fat with almost all the water and other milk solids removed.",
            "పాల కొవ్వు నుంచి దాదాపు మొత్తం నీటిని, ఇతర పాల ఘనపదార్థాలను తొలగిస్తే నెయ్యి వస్తుంది.",
            "घी दूध की वसा है जिसमें से लगभग सारा पानी और अन्य दुग्ध ठोस निकाल दिए जाते हैं।",
        )),
        _SATURATED_FAT_CONTEXT,
    ),
    "cheese_powder": (
        _purpose(_CATEGORIES, LocalizedText(
            "Cheese powder is a dried cheese ingredient.",
            "చీజ్ పొడి అనేది ఎండబెట్టిన చీజ్ పదార్థం.",
            "चीज़ पाउडर सुखाए हुए चीज़ से बनी सामग्री है।",
        )),
        _SATURATED_FAT_CONTEXT,
    ),
    "edible_vegetable_oil": (
        _purpose(_LABELLING, LocalizedText(
            "This is a general name for edible oils from plants. FSSAI rules ask labels to name the specific oil.",
            "మొక్కల నుంచి వచ్చే వంట నూనెలకు ఇది సాధారణ పేరు. ఏ నూనెనో లేబుల్‌పై తెలపాలని FSSAI నియమాలు కోరుతున్నాయి.",
            "यह पौधों से मिलने वाले खाद्य तेलों का सामान्य नाम है। FSSAI के नियम लेबल पर खास तेल का नाम लिखने को कहते हैं।",
        )),
    ),
    "palm_oil": (
        _purpose(_OILS, LocalizedText(
            "Palm oil comes from the fruit of the oil palm.",
            "ఆయిల్ పామ్ పండు నుంచి పామాయిల్ వస్తుంది.",
            "पाम तेल ऑयल पाम के फल से मिलता है।",
        )),
        _PALM_CONTEXT,
    ),
    "palmolein": (
        _purpose(_OILS, LocalizedText(
            "Palmolein is the liquid part of palm oil.",
            "పామాయిల్‌లోని ద్రవ భాగం పామోలిన్.",
            "पामोलीन, पाम तेल का तरल भाग है।",
        )),
        _PALM_CONTEXT,
    ),
    "sunflower_oil": (
        _purpose(_OILS, LocalizedText(
            "Sunflower oil comes from sunflower seeds.",
            "పొద్దుతిరుగుడు గింజల నుంచి ఈ నూనె వస్తుంది.",
            "सूरजमुखी का तेल सूरजमुखी के बीजों से मिलता है।",
        )),
        _Finding("consumption_context", "established", LocalizedText(
            "WHO lists sunflower oil among oils that contain unsaturated fat.",
            "అసంతృప్త కొవ్వు ఉండే నూనెల్లో పొద్దుతిరుగుడు నూనెను WHO పేర్కొంది.",
            "WHO सूरजमुखी के तेल को असंतृप्त वसा वाले तेलों में गिनता है।",
        ), _LABEL_AMOUNT, (_WHO_DIET,)),
    ),
    "groundnut_oil": (
        _purpose(_OILS, LocalizedText(
            "Groundnut oil comes from groundnuts, also called peanuts.",
            "వేరుశెనగల నుంచి వేరుశెనగ నూనె తీస్తారు.",
            "मूंगफली का तेल मूंगफली से निकाला जाता है।",
        )),
    ),
    "rice_flour": (
        _purpose(_GRAINS, LocalizedText(
            "Rice flour is rice ground into powder.",
            "బియ్యాన్ని పొడి చేస్తే బియ్యం పిండి వస్తుంది.",
            "चावल को पीसकर चावल का आटा बनता है।",
        )),
    ),
    "maize_starch": (
        _purpose(_GRAINS, LocalizedText(
            "Maize starch, often sold as corn flour, is starch from maize.",
            "మొక్కజొన్న నుంచి తీసే పిండి పదార్థం ఇది. దీన్ని తరచుగా కార్న్ ఫ్లోర్ పేరుతో అమ్ముతారు.",
            "यह मक्का से मिलने वाला स्टार्च है, जो अक्सर कॉर्न फ्लोर नाम से बिकता है।",
        )),
    ),
    "potato": (
        _purpose(_CATEGORIES, LocalizedText(
            "Potato is a vegetable.",
            "బంగాళాదుంప ఒక కూరగాయ.",
            "आलू एक सब्ज़ी है।",
        )),
    ),
    "peanut": (
        _purpose(_LABELLING, LocalizedText(
            "Peanuts are also called groundnuts. FSSAI lists them among foods known to cause allergy.",
            "అలెర్జీ కలిగించే ఆహారాల జాబితాలో వేరుశెనగలను FSSAI చేర్చింది.",
            "FSSAI मूंगफली को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है।",
        )),
    ),
    "cashew": (
        _purpose(_LABELLING, LocalizedText(
            "Cashew is a tree nut. FSSAI lists tree nuts among foods known to cause allergy.",
            "జీడిపప్పు ఒక చెట్టు కాయ. అలెర్జీ కలిగించే ఆహారాల జాబితాలో చెట్టు కాయలను FSSAI చేర్చింది.",
            "काजू पेड़ का मेवा है। FSSAI पेड़ के मेवों को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है।",
        )),
    ),
    "almond": (
        _purpose(_LABELLING, LocalizedText(
            "Almond is a tree nut. FSSAI lists tree nuts among foods known to cause allergy.",
            "బాదం ఒక చెట్టు కాయ. అలెర్జీ కలిగించే ఆహారాల జాబితాలో చెట్టు కాయలను FSSAI చేర్చింది.",
            "बादाम पेड़ का मेवा है। FSSAI पेड़ के मेवों को एलर्जी पैदा करने वाले खाद्य पदार्थों की सूची में रखता है।",
        )),
    ),
    "cocoa_solids": (
        _purpose(_LABELLING, LocalizedText(
            "Cocoa solids is a label name for cocoa beans, nibs, mass or powder.",
            "కోకో గింజలు, ముక్కలు, మాస్ లేదా పొడికి లేబుల్‌పై వాడే పేరు కోకో ఘనపదార్థాలు.",
            "कोको ठोस कोको बीन, निब, मास या पाउडर के लिए लेबल पर इस्तेमाल होने वाला नाम है।",
        )),
    ),
    "liquid_glucose": (
        _purpose(_SUGAR, LocalizedText(
            "Liquid glucose is a sugar syrup that sweetens food.",
            "ద్రవ గ్లూకోజ్ ఆహారానికి తీపినిచ్చే చక్కెర సిరప్.",
            "तरल ग्लूकोज खाने को मीठा करने वाला शर्करा सिरप है।",
        )),
        _FREE_SUGAR_CONTEXT,
    ),
    "invert_sugar": (
        _purpose(_SUGAR, LocalizedText(
            "Invert sugar is a sugar ingredient that sweetens food.",
            "ఇన్వర్ట్ చక్కెర ఆహారానికి తీపినిచ్చే చక్కెర పదార్థం.",
            "इन्वर्ट चीनी खाने को मीठा करने वाली शर्करा सामग्री है।",
        )),
        _FREE_SUGAR_CONTEXT,
    ),
    "dextrose": (
        _purpose(_DEXTROSE, LocalizedText(
            "Dextrose is another name for glucose, a sugar with a sweet taste.",
            "డెక్స్ట్రోజ్ అనేది గ్లూకోజ్‌కు మరో పేరు. ఇది తియ్యని చక్కెర.",
            "डेक्सट्रोज ग्लूकोज का दूसरा नाम है। यह मीठे स्वाद वाली शर्करा है।",
        )),
        _FREE_SUGAR_CONTEXT,
    ),
    "maltodextrin": (
        _purpose(_LABELLING, LocalizedText(
            "Maltodextrin can be made from wheat or another source. The name alone does not say which.",
            "మాల్టోడెక్స్ట్రిన్‌ను గోధుమ లేదా మరో మూలం నుంచి తయారు చేయవచ్చు. ఏ మూలమో పేరుతో మాత్రమే తెలియదు.",
            "माल्टोडेक्सट्रिन गेहूँ या किसी अन्य स्रोत से बन सकता है। केवल नाम से स्रोत पता नहीं चलता।",
        )),
    ),
    "onion_powder": (
        _purpose(_SEASONINGS, LocalizedText(
            "Onion powder is dried onion used as a seasoning.",
            "ఎండబెట్టిన ఉల్లిపాయతో చేసే ఈ పొడిని రుచి కోసం వాడతారు.",
            "प्याज पाउडर सुखाया हुआ प्याज है, जो स्वाद के लिए इस्तेमाल होता है।",
        )),
    ),
    "garlic_powder": (
        _purpose(_SEASONINGS, LocalizedText(
            "Garlic powder is dried garlic used as a seasoning.",
            "ఎండబెట్టిన వెల్లుల్లితో చేసే ఈ పొడిని రుచి కోసం వాడతారు.",
            "लहसुन पाउडर सुखाया हुआ लहसुन है, जो स्वाद के लिए इस्तेमाल होता है।",
        )),
    ),
    "red_chilli_powder": (
        _purpose(_SEASONINGS, LocalizedText(
            "Red chilli powder is ground dried chillies used as a spice.",
            "ఎండు మిరపకాయలను పొడి చేసి మసాలాగా వాడతారు.",
            "लाल मिर्च पाउडर सूखी मिर्च को पीसकर बना मसाला है।",
        )),
    ),
    "spices_condiments": (
        _purpose(_LABELLING, LocalizedText(
            "This is a group name for spices and seasonings. It does not say which ones were used.",
            "ఇది మసాలా దినుసులకు వాడే సమూహ పేరు. వేటిని వాడారో ఇది చెప్పదు.",
            "यह मसालों का सामूहिक नाम है। इससे पता नहीं चलता कि कौन से मसाले डाले गए।",
        )),
    ),
    "ammonium_hydrogen_carbonate": (
        _purpose(_AMMONIUM, LocalizedText(
            "This raising agent releases gas and helps baked foods rise.",
            "ఈ పదార్థం వాయువును విడుదల చేసి, బేకింగ్ చేసే ఆహారం పొంగడానికి సహాయపడుతుంది.",
            "यह पदार्थ गैस छोड़कर बेक किए जाने वाले खाने को फूलने में मदद करता है।",
        )),
        _no_numeric_limit(_AMMONIUM),
    ),
    "disodium_guanylate": (
        _purpose(_GUANYLATE, LocalizedText(
            "This flavour enhancer makes savoury tastes stronger.",
            "ఈ పదార్థం ఆహారంలోని రుచిని పెంచుతుంది.",
            "यह पदार्थ खाने के नमकीन स्वाद को बढ़ाता है।",
        )),
        _no_numeric_limit(_GUANYLATE),
    ),
    "disodium_inosinate": (
        _purpose(_INOSINATE, LocalizedText(
            "This flavour enhancer makes savoury tastes stronger.",
            "ఈ పదార్థం ఆహారంలోని రుచిని పెంచుతుంది.",
            "यह पदार्थ खाने के नमकीन स्वाद को बढ़ाता है।",
        )),
        _no_numeric_limit(_INOSINATE),
    ),
    "silicon_dioxide": (
        _purpose(_SILICA, LocalizedText(
            "Silicon dioxide stops powders from clumping.",
            "పొడులు గడ్డకట్టకుండా సిలికాన్ డయాక్సైడ్ సహాయపడుతుంది.",
            "सिलिकॉन डाइऑक्साइड पाउडर में गाँठ बनने से रोकता है।",
        )),
        _no_numeric_limit(_SILICA),
    ),
    "acetylated_distarch_adipate": (
        _purpose(_STARCH_ADIPATE, LocalizedText(
            "This modified starch thickens food and keeps its texture stable.",
            "ఈ మార్పు చేసిన పిండి పదార్థం ఆహారాన్ని చిక్కగా చేసి దాని రూపం స్థిరంగా ఉండేలా చూస్తుంది.",
            "यह संशोधित स्टार्च खाने को गाढ़ा करता है और उसकी बनावट स्थिर रखता है।",
        )),
        _no_numeric_limit(_STARCH_ADIPATE),
    ),
    "hydroxypropyl_distarch_phosphate": (
        _purpose(_STARCH_PHOSPHATE, LocalizedText(
            "This modified starch thickens food and keeps its texture stable.",
            "ఈ మార్పు చేసిన పిండి పదార్థం ఆహారాన్ని చిక్కగా చేసి దాని రూపం స్థిరంగా ఉండేలా చూస్తుంది.",
            "यह संशोधित स्टार्च खाने को गाढ़ा करता है और उसकी बनावट स्थिर रखता है।",
        )),
        _no_numeric_limit(_STARCH_PHOSPHATE),
    ),
    "disodium_diphosphate": (
        _purpose(_DIPHOSPHATE, LocalizedText(
            "Disodium diphosphate helps baked foods rise and controls acidity.",
            "డైసోడియం డైఫాస్ఫేట్ ఆహారం పొంగడానికి, ఆమ్లతను నియంత్రించడానికి సహాయపడుతుంది.",
            "डाइसोडियम डाइफॉस्फेट खाने को फूलने और अम्लता नियंत्रित करने में मदद करता है।",
        )),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "JECFA set one intake limit for phosphorus from all sources together.",
            "అన్ని మూలాల నుంచి వచ్చే ఫాస్ఫరస్‌కు కలిపి JECFA ఒకే మోతాదు పరిమితిని నిర్ణయించింది.",
            "JECFA ने सभी स्रोतों से मिलने वाले फॉस्फोरस के लिए मिलाकर एक सेवन सीमा तय की।",
        ), _LABEL_AMOUNT, (_DIPHOSPHATE,)),
    ),
    "sulphite_ammonia_caramel": (
        _purpose(_CARAMEL_IV, LocalizedText(
            "Sulphite ammonia caramel is a brown food colour.",
            "సల్ఫైట్ అమ్మోనియా కారమెల్ ఆహారానికి గోధుమ రంగును ఇస్తుంది.",
            "सल्फाइट अमोनिया कैरमेल भूरा खाद्य रंग है।",
        )),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "JECFA set a daily intake limit for this caramel colour in 1985.",
            "ఈ కారమెల్ రంగుకు JECFA 1985లో రోజువారీ మోతాదు పరిమితిని నిర్ణయించింది.",
            "JECFA ने 1985 में इस कैरमेल रंग के लिए दैनिक सेवन सीमा तय की।",
        ), _LABEL_AMOUNT, (_CARAMEL_IV,)),
    ),
    "carotenes": (
        _purpose(_CAROTENES, LocalizedText(
            "Carotenes give food a yellow to orange colour.",
            "కెరోటిన్లు ఆహారానికి పసుపు నుంచి నారింజ రంగును ఇస్తాయి.",
            "कैरोटीन खाने को पीला से नारंगी रंग देते हैं।",
        )),
        _Finding("exposure", "limited", LocalizedText(
            "JECFA withdrew its intake limit for beta-carotenes. In 2026 it could not say what its higher intake estimates mean for health.",
            "బీటా కెరోటిన్లకు ఉన్న మోతాదు పరిమితిని JECFA ఉపసంహరించింది. పెరిగిన మోతాదు అంచనాలు ఆరోగ్యానికి ఏమి సూచిస్తాయో 2026లో చెప్పలేకపోయింది.",
            "JECFA ने बीटा-कैरोटीन की सेवन सीमा वापस ले ली। 2026 में वह नहीं बता सका कि बढ़े हुए सेवन अनुमानों का स्वास्थ्य के लिए क्या अर्थ है।",
        ), _LABEL_AMOUNT, (_CAROTENES,)),
    ),
    "paprika_extract": (
        _purpose(_PAPRIKA, LocalizedText(
            "Paprika extract gives food an orange to red colour.",
            "పాప్రికా సారం ఆహారానికి నారింజ నుంచి ఎరుపు రంగును ఇస్తుంది.",
            "पैप्रिका अर्क खाने को नारंगी से लाल रंग देता है।",
        )),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "In 2014 JECFA estimated that intake of paprika extract used as a colour was below its daily limit.",
            "రంగుగా వాడే పాప్రికా సారం మోతాదు రోజువారీ పరిమితి కంటే తక్కువగా ఉందని JECFA 2014లో అంచనా వేసింది.",
            "JECFA ने 2014 में अनुमान लगाया कि रंग के रूप में पैप्रिका अर्क का सेवन उसकी दैनिक सीमा से कम था।",
        ), _LABEL_AMOUNT, (_PAPRIKA,)),
    ),
    "sulphur_dioxide": (
        _purpose(_jecfa("jecfa_sulphur_dioxide", "Sulfur dioxide (INS 220)", 985, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "sodium_sulphite": (
        _purpose(_jecfa("jecfa_sodium_sulphite", "Sodium sulfite (INS 221)", 2821, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "sodium_hydrogen_sulphite": (
        _purpose(_jecfa("jecfa_sodium_hydrogen_sulphite", "Sodium hydrogen sulfite (INS 222)", 2269, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "sodium_metabisulphite": (
        _purpose(_jecfa("jecfa_sodium_metabisulphite", "Sodium metabisulfite (INS 223)", 1824, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "potassium_metabisulphite": (
        _purpose(_jecfa("jecfa_potassium_metabisulphite", "Potassium metabisulfite (INS 224)", 2272, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "potassium_sulphite": (
        _purpose(_jecfa("jecfa_potassium_sulphite", "Potassium sulfite (INS 225)", 2483, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_DECLARATION,
    ),
    "calcium_hydrogen_sulphite": (
        _purpose(_jecfa("jecfa_calcium_hydrogen_sulphite", "Calcium hydrogen sulfite (INS 227)", 81, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "potassium_hydrogen_sulphite": (
        _purpose(_jecfa("jecfa_potassium_hydrogen_sulphite", "Potassium hydrogen sulfite (INS 228)", 2445, "Accessed 2026-12-18",
            "Functional class"), _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "calcium_sulphite": (
        _purpose(_EFSA_SULPHITES, _SULPHITE_PURPOSE),
        _SULPHITE_EXPOSURE,
        _SULPHITE_DECLARATION,
    ),
    "sodium_carbonate": (
        _purpose(_SODIUM_CARBONATE, LocalizedText("Sodium carbonate is used to control acidity.",
            "ఆమ్లతను నియంత్రించడానికి సోడియం కార్బోనేట్‌ను వాడతారు.",
            "सोडियम कार्बोनेट का उपयोग अम्लता नियंत्रित करने के लिए होता है।")),
        _SODIUM_CONTEXT,
    ),
    "sodium_hydrogen_carbonate": (
        _purpose(_BICARBONATE, LocalizedText("Sodium hydrogen carbonate, or baking soda, helps baked foods rise.",
            "బేకింగ్ సోడా అనే సోడియం హైడ్రోజన్ కార్బోనేట్ బేకింగ్ చేసే పదార్థాలు పొంగడానికి సహాయపడుతుంది.",
            "सोडियम हाइड्रोजन कार्बोनेट यानी बेकिंग सोडा बेक किए जाने वाले खाद्य पदार्थों को फूलने में मदद करता है।")),
        _SODIUM_CONTEXT,
    ),
    "cane_jaggery": (
        _purpose(_JAGGERY, LocalizedText("Cane jaggery sweetens food and is made from sugarcane juice.",
            "చెరకు రసం నుంచి తయారయ్యే చెరకు బెల్లం ఆహారానికి తీపిని ఇస్తుంది.",
            "गन्ने के रस से बना गुड़ खाद्य पदार्थों को मिठास देता है।")),
        _Finding("consumption_context", "established", LocalizedText(
            "When cane jaggery is added to food, its sugars contribute to free-sugar intake.",
            "చెరకు బెల్లాన్ని ఆహారంలో కలిపితే దానిలోని చక్కెరలు తీసుకునే స్వేచ్ఛా చక్కెరల మోతాదుకు తోడవుతాయి.",
            "खाने में गन्ने का गुड़ मिलाने पर उसकी शर्करा मुक्त शर्करा के सेवन में जुड़ती है।",
        ), _LABEL_AMOUNT, (_JAGGERY, _SUGAR)),
    ),
    "turmeric": (
        _purpose(_TURMERIC, LocalizedText("Turmeric is used as a spice in foods.",
            "పసుపును ఆహారంలో మసాలాగా వాడతారు.", "हल्दी का उपयोग खाने में मसाले के रूप में होता है।")),
        _Finding("health_effect", "limited", LocalizedText(
            "NCCIH finds insufficient evidence for definitive health benefits from turmeric or curcumin for most studied conditions.",
            "పరిశీలించిన చాలా ఆరోగ్య పరిస్థితులకు పసుపు లేదా కర్కుమిన్ ప్రయోజనం నిర్ధారించడానికి ఆధారాలు తగినంత లేవని NCCIH తెలిపింది.",
            "NCCIH के अनुसार अधिकांश अध्ययन की गई स्थितियों में हल्दी या करक्यूमिन के निश्चित स्वास्थ्य लाभ के प्रमाण पर्याप्त नहीं हैं।",
        ), LocalizedText(
            "Findings from extracts and supplements cannot establish the effect of turmeric seasoning in a packaged product.",
            "సారాలు, సప్లిమెంట్లపై అధ్యయనాలు ప్యాకెట్ ఆహారంలో మసాలాగా వాడిన పసుపు ప్రభావాన్ని నిర్ధారించవు.",
            "अर्क और सप्लीमेंट के अध्ययन पैकेटबंद भोजन में मसाले के तौर पर डाली गई हल्दी का असर तय नहीं करते।",
        ), (_TURMERIC,)),
    ),
    "ginger": (
        _purpose(_GINGER, LocalizedText("Ginger is used as a seasoning.",
            "అల్లాన్ని రుచి కోసం వాడతారు.", "अदरक का उपयोग स्वाद के लिए होता है।")),
        _Finding("health_effect", "limited", LocalizedText(
            "NCCIH notes that most ginger studies used supplements rather than foods, so they cannot establish a benefit from a food serving.",
            "అల్లంపై చాలా అధ్యయనాలు ఆహారాన్ని కాకుండా సప్లిమెంట్లను పరిశీలించాయని NCCIH తెలిపింది. అందువల్ల ఒక ఆహార సర్వింగ్ వల్ల ప్రయోజనం నిర్ధారణ కాదు.",
            "NCCIH के अनुसार अदरक के अधिकांश अध्ययन खाद्य पदार्थों की जगह सप्लीमेंट पर हुए हैं, इसलिए उनसे एक खाद्य परोस का लाभ तय नहीं होता।",
        ), _LABEL_AMOUNT, (_GINGER,)),
    ),
    "malic_acid": (
        _purpose(_MALIC, LocalizedText("DL-malic acid can be used to adjust acidity and flavour.",
            "DL-మాలిక్ ఆమ్లాన్ని ఆమ్లత, రుచి సరిచేయడానికి వాడవచ్చు.",
            "DL-मैलिक अम्ल का उपयोग अम्लता और स्वाद नियंत्रित करने के लिए हो सकता है।")),
        _Finding("consumption_context", "scoped_assessment", LocalizedText(
            "JECFA excludes the D form and its salts from the group intake assessment for very young infants.",
            "అతి చిన్న శిశువులకు సంబంధించిన సమూహ మోతాదు అంచనా నుంచి D రూపం, దాని లవణాలను JECFA మినహాయించింది.",
            "JECFA ने बहुत छोटे शिशुओं के लिए समूह सेवन आकलन से D रूप और उसके लवणों को बाहर रखा है।",
        ), _LABEL_AMOUNT, (_MALIC,)),
    ),
    "lactic_acid": (
        _purpose(_LACTIC, LocalizedText("Lactic acid can be used to adjust acidity and flavour.",
            "లాక్టిక్ ఆమ్లాన్ని ఆమ్లత, రుచి సరిచేయడానికి వాడవచ్చు.",
            "लैक्टिक अम्ल का उपयोग अम्लता और स्वाद नियंत्रित करने के लिए हो सकता है।")),
        _Finding("consumption_context", "scoped_assessment", LocalizedText(
            "JECFA distinguished D and DL lactic acid from the L form for infant foods.",
            "శిశు ఆహారాల విషయంలో లాక్టిక్ ఆమ్లం D, DL రూపాలను L రూపం నుంచి JECFA వేరు చేసింది.",
            "JECFA ने शिशु आहार के संदर्भ में लैक्टिक अम्ल के D और DL रूपों को L रूप से अलग माना।",
        ), LocalizedText(
            "A generic lactic acid label does not specify the form and cannot establish infant suitability.",
            "లాక్టిక్ ఆమ్లం అనే సాధారణ పేరు రూపాన్ని తెలియజేయదు. దానితో శిశువులకు తగినదో నిర్ధారించలేం.",
            "सामान्य लैक्टिक अम्ल नाम से उसका रूप पता नहीं चलता और इससे शिशु के लिए उपयुक्तता तय नहीं होती।",
        ), (_LACTIC_INFANT,)),
    ),
    "l_ascorbic_acid": (
        _purpose(_ASCORBIC, _ANTIOXIDANT_PURPOSE),
        _assessment(_ASCORBIC, LocalizedText(
            "EFSA found no safety concern at the reported additive uses and levels it evaluated in 2015.",
            "2015లో పరిశీలించిన నివేదిత ఉపయోగాలు, మోతాదుల వద్ద భద్రతాపరమైన ఆందోళన లేదని EFSA తెలిపింది.",
            "EFSA को 2015 में आकलित योजक उपयोगों और मात्राओं पर सुरक्षा संबंधी चिंता नहीं मिली।",
        )),
    ),
    "citric_acid": (
        _purpose(_CITRIC_FUNCTION, LocalizedText("Citric acid helps control acidity.",
            "సిట్రిక్ ఆమ్లం ఆమ్లతను నియంత్రించడంలో సహాయపడుతుంది.", "सिट्रिक अम्ल अम्लता नियंत्रित करने में मदद करता है।")),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "JECFA did not set a numerical daily intake limit for the group covering citric acid and specified citrate salts.",
            "సిట్రిక్ ఆమ్లం, నిర్దిష్ట సిట్రేట్ లవణాల సమూహానికి JECFA సంఖ్యాత్మక రోజువారీ మోతాదు పరిమితిని నిర్ణయించలేదు.",
            "JECFA ने सिट्रिक अम्ल और निर्दिष्ट सिट्रेट लवणों के समूह के लिए संख्यात्मक दैनिक सेवन सीमा तय नहीं की।",
        ), LocalizedText(
            "The designation concerns evaluated food uses and does not imply unrestricted consumption.",
            "ఈ నిర్ణయం పరిశీలించిన ఆహార ఉపయోగాలకు సంబంధించినది. పరిమితి లేకుండా తీసుకోవచ్చని దీని అర్థం కాదు.",
            "यह निष्कर्ष आकलित खाद्य उपयोगों के लिए है। इसका मतलब असीमित सेवन नहीं है।",
        ), (_CITRIC,)),
    ),
    "wheat_flour_atta": (
        _purpose(_WHEAT, LocalizedText("Atta is milled wheat flour.",
            "ఆటా అనేది గోధుమలను దంచి తయారు చేసిన పిండి.", "आटा पिसे हुए गेहूँ का आटा है।")),
        _WHEAT_GLUTEN,
    ),
    "refined_wheat_flour": (
        _purpose(_WHEAT, LocalizedText("Maida is refined wheat flour.",
            "మైదా శుద్ధి చేసిన గోధుమ పిండి.", "मैदा परिष्कृत गेहूँ का आटा है।")),
        _WHEAT_GLUTEN,
    ),
    "semolina": (
        _purpose(_CELIAC, LocalizedText("This catalog entry denotes wheat semolina.",
            "ఈ కేటలాగ్ నమోదు గోధుమ రవ్వను సూచిస్తుంది.", "यह कैटलॉग प्रविष्टि गेहूँ की सूजी के लिए है।")),
        _WHEAT_GLUTEN,
    ),
    "curcumin": (
        _purpose(_CURCUMIN, LocalizedText("Curcumin is used as a yellow colour additive.",
            "కర్కుమిన్‌ను పసుపు రంగు కోసం వాడతారు.", "करक्यूमिन का उपयोग पीला रंग देने के लिए होता है।")),
        _assessment(_CURCUMIN, LocalizedText(
            "In a maximum-use model, EFSA estimated that some European children could exceed its intake reference.",
            "గరిష్ఠ ఉపయోగ నమూనాలో కొంతమంది యూరోపియన్ పిల్లలు మోతాదు సూచికను మించవచ్చని EFSA అంచనా వేసింది.",
            "अधिकतम उपयोग वाले मॉडल में EFSA ने अनुमान लगाया कि कुछ यूरोपीय बच्चों का सेवन संदर्भ से ऊपर हो सकता है।",
        )),
    ),
    "carmoisine": (
        _purpose(_CARMOISINE, LocalizedText("Carmoisine is a red food colour.",
            "కార్మోయిసిన్ ఆహారానికి ఎరుపు రంగును ఇస్తుంది.", "कार्मोइसिन लाल खाद्य रंग है।")),
        _assessment(_CARMOISINE, LocalizedText(
            "EFSA estimated possible exceedances in high-intake children under maximum permitted use assumptions. Refined scenarios stayed within the reference.",
            "గరిష్ఠ అనుమతించిన ఉపయోగాన్ని ఊహించినప్పుడు ఎక్కువగా తీసుకునే పిల్లలు మోతాదు సూచికను మించవచ్చని EFSA అంచనా వేసింది. మరింత ఖచ్చితమైన నమూనాల్లో అంచనాలు సూచికలోపే ఉన్నాయి.",
            "अधिकतम अनुमत उपयोग मानने पर EFSA ने अधिक सेवन वाले बच्चों में संदर्भ पार होने की संभावना आँकी। परिष्कृत परिदृश्य संदर्भ के भीतर रहे।",
        )),
    ),
    "brilliant_blue_fcf": (
        _purpose(_BRILLIANT_BLUE, LocalizedText("Brilliant Blue FCF adds blue colour.",
            "బ్రిలియంట్ బ్లూ FCF నీలం రంగును ఇస్తుంది.", "ब्रिलियंट ब्लू FCF नीला रंग देता है।")),
        _assessment(_BRILLIANT_BLUE, LocalizedText(
            "EFSA's 2010 refined estimates based on reported use levels were below its intake reference.",
            "నివేదించిన ఉపయోగ మోతాదుల ఆధారంగా EFSA 2010 అంచనాలు మోతాదు సూచిక కంటే తక్కువగా ఉన్నాయి.",
            "बताई गई उपयोग मात्राओं पर आधारित EFSA के 2010 के परिष्कृत अनुमान सेवन संदर्भ से नीचे थे।",
        )),
    ),
    "plain_caramel": (
        _purpose(_CARAMEL, LocalizedText("Plain caramel (E 150a) is a brown food colour.",
            "ప్లెయిన్ కారమెల్ (E 150a) ఆహారానికి గోధుమ రంగును ఇస్తుంది.",
            "सादा कैरमेल (E 150a) भूरा खाद्य रंग है।")),
        _assessment(_CARAMEL, LocalizedText(
            "EFSA's 2012 update estimated lower exposure to plain caramel colour than its earlier assessment.",
            "ప్లెయిన్ కారమెల్ రంగుకు EFSA 2012లో అంచనా వేసిన మోతాదు మునుపటి అంచనా కంటే తక్కువగా ఉంది.",
            "EFSA के 2012 के आकलन में सादे कैरमेल रंग का अनुमानित सेवन पिछले आकलन से कम था।",
        )),
    ),
    "xylitol": (
        _purpose(_XYLITOL, LocalizedText("Xylitol is a sugar alcohol used for sweetness.",
            "జైలిటాల్ తీపి కోసం వాడే షుగర్ ఆల్కహాల్.", "ज़ाइलिटॉल मिठास के लिए इस्तेमाल होने वाला शुगर अल्कोहल है।")),
        _Finding("health_effect", "established", LocalizedText(
            "Human studies reviewed by JECFA reported digestive symptoms, including diarrhoea, with higher intakes.",
            "JECFA సమీక్షించిన మానవ అధ్యయనాల్లో ఎక్కువ మోతాదుల్లో విరేచనాలతో సహా జీర్ణ సంబంధ లక్షణాలు కనిపించాయి.",
            "JECFA की समीक्षा वाले मानव अध्ययनों में अधिक सेवन पर दस्त सहित पाचन संबंधी लक्षण पाए गए।",
        ), _LABEL_AMOUNT, (_XYLITOL,)),
    ),
    "polysorbate_80": (
        _purpose(_POLYSORBATE, LocalizedText("Polysorbate 80 helps keep mixtures such as oil and water dispersed.",
            "పాలీసోర్బేట్ 80 నూనె, నీరు వంటి మిశ్రమాలు విడిపోకుండా ఉంచటానికి సహాయపడుతుంది.",
            "पॉलीसॉर्बेट 80 तेल और पानी जैसे मिश्रणों को मिला हुआ रखने में मदद करता है।")),
        _assessment(_POLYSORBATE, LocalizedText(
            "EFSA modelled intake for the polysorbate group. Some high exposure estimates exceeded its group reference.",
            "EFSA పాలీసోర్బేట్ల సమూహానికి తీసుకునే మోతాదును అంచనా వేసింది. కొన్ని అధిక అంచనాలు సమూహ సూచికను మించాయి.",
            "EFSA ने पॉलीसॉर्बेट समूह का सेवन मॉडल किया। कुछ अधिक सेवन वाले अनुमान समूह संदर्भ से ऊपर थे।",
        )),
    ),
    "mono_and_diglycerides": (
        _purpose(_GLYCERIDES, LocalizedText("Mono- and diglycerides help keep fat and water mixed.",
            "మోనో, డైగ్లిసరైడ్లు కొవ్వు, నీరు కలిసేలా ఉంచుతాయి.", "मोनो और डाइग्लिसराइड वसा और पानी को मिला हुआ रखते हैं।")),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "EFSA's 2017 assessment compared estimated fatty acids from E 471 with dietary fat intake. A 2021 follow-up assessed specified infant formula uses separately.",
            "2017లో EFSA E 471 నుంచి వచ్చే కొవ్వు ఆమ్లాల అంచనా మోతాదును ఆహార కొవ్వు మోతాదుతో పోల్చింది. 2021లో నిర్దిష్ట శిశు ఫార్ములా ఉపయోగాలను విడిగా పరిశీలించింది.",
            "EFSA ने 2017 में E 471 से मिलने वाले अनुमानित वसीय अम्लों की तुलना आहार से ली गई वसा से की। 2021 में निर्दिष्ट शिशु फ़ॉर्मूला उपयोगों का अलग आकलन हुआ।",
        ), _EU_SCOPE, (_GLYCERIDES, _GLYCERIDES_INFANT)),
    ),
    "sodium_alginate": (
        _purpose(_ALGINATE, LocalizedText("Sodium alginate can thicken foods and form gels.",
            "సోడియం ఆల్జినేట్ ఆహారాన్ని చిక్కగా చేసి జెల్‌లను ఏర్పరచగలదు.",
            "सोडियम एल्जिनेट खाद्य पदार्थों को गाढ़ा कर सकता है और जेल बना सकता है।")),
        _assessment(_ALGINATE, LocalizedText(
            "EFSA found no safety concern at the refined exposure estimated for reported alginate uses in its 2017 assessment.",
            "నివేదించిన ఆల్జినేట్ ఉపయోగాలకు 2017లో అంచనా వేసిన మోతాదు వద్ద భద్రతాపరమైన ఆందోళన లేదని EFSA తెలిపింది.",
            "EFSA को 2017 में बताए गए एल्जिनेट उपयोगों के परिष्कृत सेवन अनुमान पर सुरक्षा संबंधी चिंता नहीं मिली।",
        )),
    ),
    "carrageenan": (
        _purpose(_CARRAGEENAN, LocalizedText("Food-grade carrageenan is used to thicken or stabilize food.",
            "ఆహారంలో వాడే కారజీనన్ ఆహారాన్ని చిక్కగా చేయడానికి లేదా స్థిరత్వాన్ని కాపాడడానికి ఉపయోగపడుతుంది.",
            "खाद्य-ग्रेड कैरेजीनन खाद्य पदार्थ को गाढ़ा या स्थिर करने के लिए इस्तेमाल होता है।")),
        _Finding("exposure", "limited", LocalizedText(
            "EFSA's 2018 opinion identified data gaps affecting its exposure and toxicology conclusions for food-grade carrageenan.",
            "ఆహారంలో వాడే కారజీనన్ మోతాదు, విష ప్రభావాల నిర్ధారణలను ప్రభావితం చేసే సమాచార లోటులను EFSA 2018 అభిప్రాయం గుర్తించింది.",
            "EFSA की 2018 की राय में खाद्य-ग्रेड कैरेजीनन के सेवन और विषविज्ञान निष्कर्षों को प्रभावित करने वाली डेटा कमियाँ बताई गईं।",
        ), LocalizedText(
            "Degraded carrageenan is a different material. Findings about it cannot be assigned to food-grade E 407.",
            "విఘటించిన కారజీనన్ వేరే పదార్థం. దానికి సంబంధించిన నిర్ధారణలను ఆహారంలో వాడే E 407కు వర్తింపజేయలేం.",
            "अपघटित कैरेजीनन अलग पदार्थ है। उसके निष्कर्ष खाद्य-ग्रेड E 407 पर लागू नहीं किए जा सकते।",
        ), (_CARRAGEENAN,)),
    ),
    "locust_bean_gum": (
        _purpose(_LOCUST_BEAN, _GUM_PURPOSE),
        _assessment(_LOCUST_BEAN, LocalizedText(
            "For infants under 16 weeks consuming special medical-purpose formula, EFSA's 2023 assessment found an adequate safety margin at reported typical use levels, but not at the maximum levels modelled.",
            "16 వారాల లోపు శిశువులు తీసుకునే ప్రత్యేక వైద్య అవసరాల ఫార్ములాలో, నివేదించిన సాధారణ ఉపయోగ మోతాదుల వద్ద తగిన భద్రతా అంతరం ఉందని EFSA 2023 అంచనా తెలిపింది. నమూనాలో పరిశీలించిన గరిష్ఠ మోతాదుల వద్ద ఆ అంతరం సరిపోలేదు.",
            "विशेष चिकित्सकीय जरूरत वाला फ़ॉर्मूला लेने वाले 16 सप्ताह से कम उम्र के शिशुओं में EFSA के 2023 आकलन ने बताई गई सामान्य उपयोग मात्राओं पर पर्याप्त सुरक्षा अंतर पाया। मॉडल में ली गई अधिकतम मात्राओं पर यह अंतर पर्याप्त नहीं था।",
        )),
    ),
    "guar_gum": (
        _purpose(_GUAR, _GUM_PURPOSE),
        _Finding("exposure", "limited", LocalizedText(
            "EFSA's 2024 follow-up found that submitted data were insufficient to demonstrate safety for specified infant and young-child food categories.",
            "నిర్దిష్ట శిశు, చిన్నపిల్లల ఆహార వర్గాల్లో భద్రతను నిర్ధారించడానికి సమర్పించిన సమాచారం సరిపోలేదని EFSA 2024 సమీక్ష తెలిపింది.",
            "EFSA की 2024 की समीक्षा में निर्दिष्ट शिशु और छोटे बच्चों के खाद्य वर्गों के लिए सुरक्षा सिद्ध करने हेतु दिए गए आँकड़े अपर्याप्त पाए गए।",
        ), LocalizedText(
            "This finding applies to those categories. Insufficient evidence does not show that harm occurred.",
            "ఈ నిర్ధారణ ఆ వర్గాలకే వర్తిస్తుంది. తగిన ఆధారాలు లేకపోవడం వల్ల హాని జరిగిందని చెప్పలేం.",
            "यह निष्कर्ष उन्हीं वर्गों के लिए है। अपर्याप्त प्रमाण से यह साबित नहीं होता कि नुकसान हुआ।",
        ), (_GUAR,)),
    ),
    "phosphoric_acid": (
        _purpose(_PHOSPHORIC, LocalizedText("Phosphoric acid is used to adjust acidity.",
            "ఆమ్లతను సరిచేయడానికి ఫాస్ఫారిక్ ఆమ్లాన్ని వాడతారు.", "फॉस्फोरिक अम्ल का उपयोग अम्लता नियंत्रित करने के लिए होता है।")),
        _assessment(_PHOSPHORIC, LocalizedText(
            "EFSA considered phosphorus exposure from the whole diet. Its group intake reference does not apply to people with moderately or severely reduced kidney function.",
            "EFSA మొత్తం ఆహారం నుంచి వచ్చే ఫాస్ఫరస్ మోతాదును పరిశీలించింది. మూత్రపిండ పనితీరు మధ్యస్థంగా లేదా తీవ్రంగా తగ్గినవారికి సమూహ మోతాదు సూచిక వర్తించదు.",
            "EFSA ने पूरे आहार से मिलने वाले फॉस्फोरस का आकलन किया। समूह सेवन संदर्भ मध्यम या गंभीर रूप से कम गुर्दा कार्य वाले लोगों पर लागू नहीं होता।",
        )),
    ),
    "tertiary_butylhydroquinone": (
        _purpose(_TBHQ, _ANTIOXIDANT_PURPOSE),
        _assessment(_TBHQ, LocalizedText(
            "EFSA distinguished estimated intake from reported uses from estimates assuming maximum permitted levels.",
            "నివేదించిన ఉపయోగాల ఆధారంగా వచ్చే మోతాదును, గరిష్ఠ అనుమతించిన పరిమాణాలను ఊహించిన అంచనాల నుంచి EFSA వేరు చేసింది.",
            "EFSA ने बताए गए उपयोगों पर आधारित सेवन को अधिकतम अनुमत स्तर मानकर लगाए गए अनुमान से अलग रखा।",
        )),
    ),
    "butylated_hydroxyanisole": (
        _purpose(_BHA, _ANTIOXIDANT_PURPOSE),
        _Finding("health_effect", "limited", LocalizedText(
            "EFSA reviewed effects in the forestomach of rodents and questioned how relevant that finding was to human dietary risk.",
            "ఎలుకల ముందుజీర్ణాశయంలో కనిపించిన ప్రభావాలను EFSA పరిశీలించి, మానవ ఆహార ప్రమాదానికి అవి ఎంతవరకు వర్తిస్తాయో ప్రశ్నించింది.",
            "EFSA ने कृंतकों के अग्र-जठर पर देखे गए प्रभावों की समीक्षा की और मानव आहार जोखिम में उनकी प्रासंगिकता पर प्रश्न उठाया।",
        ), LocalizedText(
            "An animal finding alone does not establish disease or risk from a particular human intake.",
            "జంతు అధ్యయనంలో కనిపించిన ప్రభావంతో మాత్రమే మనుషుల్లో వ్యాధి లేదా ఒక మోతాదు ప్రమాదాన్ని నిర్ధారించలేం.",
            "केवल पशु अध्ययन से मनुष्यों में बीमारी या किसी विशेष सेवन का जोखिम तय नहीं होता।",
        ), (_BHA,)),
    ),
    "butylated_hydroxytoluene": (
        _purpose(_BHT, _ANTIOXIDANT_PURPOSE),
        _assessment(_BHT, LocalizedText(
            "EFSA estimated that intake could exceed its reference in some high-intake European child scenarios.",
            "అధికంగా తీసుకునే కొన్ని యూరోపియన్ పిల్లల నమూనాల్లో మోతాదు సూచికను మించవచ్చని EFSA అంచనా వేసింది.",
            "EFSA के कुछ यूरोपीय बाल-सेवन परिदृश्यों में अधिक सेवन पर संदर्भ पार होने का अनुमान था।",
        )),
    ),
    "honey": (
        _purpose(_SUGAR, LocalizedText("Honey adds sweetness. WHO counts sugars naturally present in honey as free sugars.",
            "తేనె తీపిని ఇస్తుంది. తేనెలో సహజంగా ఉండే చక్కెరలను WHO స్వేచ్ఛా చక్కెరలుగా పరిగణిస్తుంది.",
            "शहद मिठास देता है। WHO शहद में स्वाभाविक रूप से मौजूद शर्करा को मुक्त शर्करा मानता है।")),
        _Finding("consumption_context", "established", LocalizedText(
            "Honey can carry spores linked to infant botulism. WHO advises against feeding honey to infants under one year old.",
            "శిశు బోటులిజంతో సంబంధమున్న బీజకణాలు తేనెలో ఉండవచ్చు. ఏడాది లోపు శిశువులకు తేనె ఇవ్వవద్దని WHO సూచిస్తుంది.",
            "शहद में शिशु बोटुलिज़्म से जुड़े बीजाणु हो सकते हैं। WHO एक वर्ष से कम उम्र के शिशुओं को शहद न देने की सलाह देता है।",
        ), LocalizedText(
            "This is age-specific public-health guidance. An ingredient list cannot show whether spores are present.",
            "ఈ ప్రజారోగ్య సూచన నిర్దిష్ట వయసుకు సంబంధించినది. పదార్థాల జాబితా ద్వారా బీజకణాలు ఉన్నాయో తెలియదు.",
            "यह एक खास आयु समूह के लिए जनस्वास्थ्य मार्गदर्शन है। सामग्री सूची से बीजाणुओं की मौजूदगी पता नहीं चलती।",
        ), (_WHO_BOTULISM,)),
    ),
    "calcium_propionate": (
        _purpose(_PROPIONATE, LocalizedText("Calcium propionate is used as a preservative.",
            "కాల్షియం ప్రొపియోనేట్‌ను నిల్వకారకంగా వాడతారు.", "कैल्शियम प्रोपियोनेट का उपयोग परिरक्षक के रूप में होता है।")),
        _assessment(_PROPIONATE, LocalizedText(
            "EFSA found no safety concern at the European food additive uses and levels it assessed in 2014.",
            "2014లో పరిశీలించిన యూరోపియన్ ఆహార ఉపయోగాలు, మోతాదుల వద్ద భద్రతాపరమైన ఆందోళన కనిపించలేదని EFSA తెలిపింది.",
            "EFSA को 2014 में आकलित यूरोपीय खाद्य उपयोगों और मात्राओं पर सुरक्षा संबंधी चिंता नहीं मिली।",
        )),
    ),
    "ponceau_4r": (
        _purpose(_PONCEAU, LocalizedText("Ponceau 4R adds red colour.",
            "పోన్సో 4R ఎరుపు రంగును ఇస్తుంది.", "पोंसो 4R लाल रंग देता है।")),
        _assessment(_PONCEAU, LocalizedText(
            "EFSA's refined exposure estimates for Ponceau 4R were lower than in its earlier European evaluation.",
            "పోన్సో 4R కోసం EFSA నవీకరించిన మోతాదు అంచనాలు మునుపటి యూరోపియన్ అంచనాల కంటే తక్కువగా ఉన్నాయి.",
            "पोंसो 4R के लिए EFSA के सुधारे गए सेवन अनुमान पिछले यूरोपीय आकलन से कम थे।",
        )),
    ),
    "allura_red_ac": (
        _purpose(_ALLURA, LocalizedText("Allura Red AC adds red colour.",
            "అల్లూరా రెడ్ AC ఎరుపు రంగును ఇస్తుంది.", "एलूरा रेड AC लाल रंग देता है।")),
        _assessment(_ALLURA, LocalizedText(
            "When EFSA updated its European estimates with additional data in 2015, none of the modelled groups exceeded its intake reference.",
            "2015లో అదనపు సమాచారంతో EFSA యూరోపియన్ అంచనాలను నవీకరించినప్పుడు, పరిశీలించిన ఏ సమూహమూ మోతాదు సూచికను మించలేదు.",
            "2015 में अतिरिक्त डेटा से यूरोपीय अनुमान अद्यतन करने पर EFSA के किसी भी मॉडल समूह का सेवन संदर्भ से ऊपर नहीं था।",
        )),
    ),
    "benzoic_acid": (
        _purpose(_BENZOATES, LocalizedText("Benzoic acid is used as a preservative.",
            "బెంజోయిక్ ఆమ్లాన్ని నిల్వకారకంగా వాడతారు.", "बेंजोइक अम्ल का उपयोग परिरक्षक के रूप में होता है।")),
        _BENZOATE_EXPOSURE,
    ),
    "sodium_benzoate": (
        _purpose(_BENZOATES, LocalizedText("Sodium benzoate is a preservative and a salt of benzoic acid.",
            "సోడియం బెంజోయేట్ బెంజోయిక్ ఆమ్లపు లవణం, దీనిని నిల్వకారకంగా వాడతారు.",
            "सोडियम बेंजोएट बेंजोइक अम्ल का लवण है और परिरक्षक के रूप में इस्तेमाल होता है।")),
        _BENZOATE_EXPOSURE,
    ),
    "sorbic_acid": (
        _purpose(_SORBATES, LocalizedText("Sorbic acid is used as a preservative.",
            "సోర్బిక్ ఆమ్లాన్ని నిల్వకారకంగా వాడతారు.", "सोर्बिक अम्ल का उपयोग परिरक्षक के रूप में होता है।")),
        _SORBATE_EXPOSURE,
    ),
    "potassium_sorbate": (
        _purpose(_SORBATES, LocalizedText("Potassium sorbate is the potassium salt of sorbic acid, used as a preservative.",
            "పొటాషియం సోర్బేట్ సోర్బిక్ ఆమ్లపు పొటాషియం లవణం, దీనిని నిల్వకారకంగా వాడతారు.",
            "पोटैशियम सोर्बेट सोर्बिक अम्ल का पोटैशियम लवण है और परिरक्षक के रूप में इस्तेमाल होता है।")),
        _SORBATE_EXPOSURE,
    ),
    "sodium_nitrite": (
        _purpose(_NITRITE, LocalizedText("Sodium nitrite is used in some cured meats to help control microbial growth.",
            "కొన్ని క్యూర్ చేసిన మాంస ఉత్పత్తుల్లో సూక్ష్మజీవుల పెరుగుదలను నియంత్రించేందుకు సోడియం నైట్రైట్‌ను వాడతారు.",
            "कुछ क्योर किए गए मांस उत्पादों में सूक्ष्मजीवों की वृद्धि नियंत्रित करने में सोडियम नाइट्राइट मदद करता है।")),
        _Finding("health_effect", "established", LocalizedText(
            "At sufficient exposure, nitrite can increase methaemoglobin, a form of haemoglobin that carries oxygen poorly. Nitrite can also contribute to nitrosamine formation.",
            "తగినంత అధిక మోతాదులో నైట్రైట్ వల్ల ఆక్సిజన్‌ను సరిగా మోయలేని మెట్‌హీమోగ్లోబిన్ పెరగవచ్చు. నైట్రోసమీన్లు ఏర్పడటానికి కూడా నైట్రైట్ దోహదం చేయవచ్చు.",
            "पर्याप्त अधिक मात्रा में नाइट्राइट से मेथेमोग्लोबिन बढ़ सकता है, जो हीमोग्लोबिन का कम ऑक्सीजन ढोने वाला रूप है। नाइट्राइट नाइट्रोसामीन बनने में भी योगदान दे सकता है।",
        ), LocalizedText(
            "The amount and conditions matter. The ingredient name does not measure nitrosamines or establish an individual's risk.",
            "మోతాదు, పరిస్థితులు ముఖ్యం. పదార్థం పేరు నైట్రోసమీన్ల పరిమాణాన్ని లేదా వ్యక్తిగత ప్రమాదాన్ని తెలియజేయదు.",
            "मात्रा और परिस्थितियाँ मायने रखती हैं। सामग्री का नाम नाइट्रोसामीन की मात्रा या व्यक्तिगत जोखिम नहीं बताता।",
        ), (_NITRITE,)),
    ),
    "tartrazine": (
        _purpose(_TARTRAZINE, LocalizedText("Tartrazine adds yellow colour.",
            "టార్ట్రజీన్ పసుపు రంగును ఇస్తుంది.", "टार्ट्राज़ीन पीला रंग देता है।")),
        _Finding("health_effect", "limited", LocalizedText(
            "EFSA reviewed reports of intolerance reactions in a small number of people.",
            "కొద్దిమందిలో కనిపించిన అసహన ప్రతిచర్యల నివేదికలను EFSA సమీక్షించింది.",
            "EFSA ने कुछ लोगों में असहिष्णुता की प्रतिक्रियाओं की रिपोर्टों की समीक्षा की।",
        ), LocalizedText(
            "The evidence does not establish an immune-mediated allergy or predict who will react at a given intake.",
            "ఈ ఆధారాలు రోగనిరోధక వ్యవస్థతో సంబంధమున్న అలెర్జీని నిర్ధారించవు. ఒక మోతాదుకు ఎవరు ప్రతిస్పందిస్తారో కూడా చెప్పలేవు.",
            "इन साक्ष्यों से प्रतिरक्षा-तंत्र वाली एलर्जी सिद्ध नहीं होती और यह भी नहीं पता चलता कि किसी मात्रा पर कौन प्रतिक्रिया देगा।",
        ), (_TARTRAZINE,)),
    ),
    "sunset_yellow_fcf": (
        _purpose(_SUNSET, LocalizedText("Sunset Yellow FCF adds yellow-orange colour.",
            "సన్‌సెట్ యెల్లో FCF పసుపు-నారింజ రంగును ఇస్తుంది.", "सनसेट येलो FCF पीला-नारंगी रंग देता है।")),
        _assessment(_SUNSET, LocalizedText(
            "In its 2014 refined European assessment, EFSA estimated exposure below its intake reference for the population groups studied.",
            "EFSA 2014 యూరోపియన్ అంచనాలో పరిశీలించిన జనాభా సమూహాలు తీసుకునే మోతాదు సూచిక కంటే తక్కువగా ఉందని తెలిపింది.",
            "EFSA के 2014 के परिष्कृत यूरोपीय आकलन में अध्ययन किए गए आबादी समूहों का अनुमानित सेवन संदर्भ से नीचे था।",
        )),
    ),
    "acesulfame_potassium": (
        _purpose(_ACESULFAME, LocalizedText("Acesulfame potassium is a non-sugar sweetener.",
            "అసెసల్ఫేమ్ పొటాషియం చక్కెర కాని తీపి పదార్థం.", "एसेसल्फेम पोटैशियम गैर-शर्करा मिठास देने वाला पदार्थ है।")),
        _assessment(_ACESULFAME, LocalizedText(
            "EFSA updated its intake reference in 2025 using an animal study. Its assessment compared modelled dietary exposure with that reference.",
            "జంతు అధ్యయనం ఆధారంగా 2025లో EFSA మోతాదు సూచికను నవీకరించింది. అంచనా వేసిన ఆహార మోతాదును ఆ సూచికతో పోల్చింది.",
            "EFSA ने 2025 में पशु अध्ययन के आधार पर सेवन संदर्भ अद्यतन किया और अनुमानित आहार सेवन से उसकी तुलना की।",
        )),
    ),
    "sucralose": (
        _purpose(_SUCRALOSE, LocalizedText("Sucralose is a non-sugar sweetener.",
            "సుక్రలోజ్ చక్కెర కాని తీపి పదార్థం.", "सुक्रालोज़ गैर-शर्करा मिठास देने वाला पदार्थ है।")),
        _assessment(_SUCRALOSE, LocalizedText(
            "EFSA's 2026 assessment found estimated exposure below its intake reference for then-authorised European uses.",
            "2026లో EFSA అప్పటి యూరోపియన్ అనుమతుల పరిధిలో అంచనా వేసిన మోతాదు సూచిక కంటే తక్కువని తెలిపింది.",
            "EFSA के 2026 के आकलन में उस समय यूरोप में अनुमत उपयोगों का अनुमानित सेवन संदर्भ से नीचे था।",
        )),
        _Finding("consumption_context", "limited", LocalizedText(
            "EFSA could not rule out unwanted compounds forming during prolonged high-temperature heating, such as some baking or frying.",
            "కొన్ని బేకింగ్ లేదా వేయింపు విధానాల్లో మాదిరిగా ఎక్కువ ఉష్ణోగ్రత వద్ద ఎక్కువసేపు వేడి చేస్తే అవాంఛిత సమ్మేళనాలు ఏర్పడే అవకాశాన్ని EFSA తోసిపుచ్చలేదు.",
            "कुछ बेकिंग या तलने जैसी लंबे समय की तेज़ गर्मी में अवांछित यौगिक बनने की संभावना को EFSA ने खारिज नहीं किया।",
        ), LocalizedText(
            "Formation depends on processing conditions. The uncertainty does not establish harm from a particular product.",
            "సమ్మేళనాలు ఏర్పడటం తయారీ పరిస్థితులపై ఆధారపడుతుంది. ఒక ఉత్పత్తి హాని చేస్తుందని ఈ అనిశ్చితి నిర్ధారించదు.",
            "यौगिक बनना प्रसंस्करण की परिस्थितियों पर निर्भर है। यह अनिश्चितता किसी खास उत्पाद से नुकसान सिद्ध नहीं करती।",
        ), (_SUCRALOSE,)),
    ),
    "erythritol": (
        _purpose(_ERYTHRITOL, LocalizedText("Erythritol is a sugar alcohol used as a sweetener.",
            "ఎరిథ్రిటాల్ తీపి కోసం వాడే షుగర్ ఆల్కహాల్.", "एरिथ्रिटॉल एक शुगर अल्कोहल है जो मिठास के लिए इस्तेमाल होता है।")),
        _Finding("health_effect", "established", LocalizedText(
            "Human studies reviewed by EFSA found diarrhoea at sufficiently high intakes.",
            "EFSA సమీక్షించిన మానవ అధ్యయనాల్లో ఎక్కువ మోతాదుల్లో విరేచనాలు కనిపించాయి.",
            "EFSA की समीक्षा वाले मानव अध्ययनों में अधिक मात्रा में सेवन से दस्त देखे गए।",
        ), _LABEL_AMOUNT, (_ERYTHRITOL,)),
        _Finding("exposure", "limited", LocalizedText(
            "Studies linking blood erythritol levels with cardiovascular outcomes did not establish whether the blood levels reflected dietary intake.",
            "రక్తంలోని ఎరిథ్రిటాల్ స్థాయిలను గుండె, రక్తనాళాల ఫలితాలతో పోల్చిన అధ్యయనాలు ఆ స్థాయిలు ఆహారం నుంచి వచ్చాయో నిర్ధారించలేదు.",
            "खून में एरिथ्रिटॉल के स्तर और हृदय-वाहिका परिणामों को जोड़ने वाले अध्ययनों ने यह सिद्ध नहीं किया कि वे स्तर आहार से आए थे।",
        ), LocalizedText(
            "An association in blood measurements does not establish a causal effect from eating the additive.",
            "రక్త పరీక్షల్లో కనిపించిన సంబంధం ఈ పదార్థాన్ని తినడం వల్ల ప్రభావం వచ్చిందని నిర్ధారించదు.",
            "खून के माप में संबंध दिखना इस योजक को खाने से कारणात्मक प्रभाव सिद्ध नहीं करता।",
        ), (_ERYTHRITOL,)),
    ),
    "lecithin": (
        _purpose(_LECITHIN, LocalizedText("Lecithins help oil and water remain mixed. INS 322 alone does not say which food they come from.",
            "లెసిథిన్లు నూనె, నీరు కలిసేలా ఉంచటానికి సహాయపడతాయి. అవి ఏ ఆహారం నుంచి వచ్చాయో INS 322 మాత్రమే చెప్పదు.",
            "लेसिथिन तेल और पानी को मिला हुआ रखने में मदद करते हैं। केवल INS 322 से पता नहीं चलता कि वे किस खाद्य से आए हैं।")),
        _assessment(_LECITHIN, LocalizedText(
            "EFSA found no safety concern above one year of age at the exposure it assessed for reported food-additive uses.",
            "నివేదించిన ఉపయోగాలకు పరిశీలించిన మోతాదుల్లో ఒక సంవత్సరం పైబడినవారికి భద్రతాపరమైన ఆందోళన కనిపించలేదని EFSA తెలిపింది.",
            "EFSA को बताए गए खाद्य योजक उपयोगों के आकलित सेवन पर एक वर्ष से अधिक उम्र वालों में सुरक्षा संबंधी चिंता नहीं मिली।",
        )),
    ),
    "monosodium_glutamate": (
        _purpose(_MSG, LocalizedText("Monosodium glutamate (MSG) is a flavour enhancer.",
            "మోనోసోడియం గ్లుటామేట్ (MSG) రుచిని పెంచే పదార్థం.", "मोनोसोडियम ग्लूटामेट (MSG) स्वाद बढ़ाने वाला पदार्थ है।")),
        _assessment(_MSG, LocalizedText(
            "EFSA estimated that some high-intake diets could exceed its group intake reference for added glutamates.",
            "గ్లుటామేట్లు కలిపిన ఆహారాన్ని ఎక్కువగా తీసుకునే కొన్ని సందర్భాల్లో సమూహ మోతాదు సూచికను మించవచ్చని EFSA అంచనా వేసింది.",
            "EFSA ने अनुमान लगाया कि अधिक सेवन वाले कुछ आहारों में मिलाए गए ग्लूटामेट का समूह सेवन संदर्भ पार हो सकता है।",
        )),
    ),
    "white_sugar": (
        _Finding("purpose", "established", LocalizedText(
            "White sugar adds sweetness. Sugar added to foods or drinks counts as free sugar in WHO guidance.",
            "తెల్ల చక్కెర తీపిని ఇస్తుంది. ఆహారం లేదా పానీయాల్లో కలిపిన చక్కెరను WHO స్వేచ్ఛా చక్కెరగా పరిగణిస్తుంది.",
            "सफेद चीनी मिठास देती है। खाने या पेय में मिलाई गई चीनी को WHO मुक्त शर्करा मानता है।",
        ), LocalizedText(
            "The ingredient list alone does not give the grams of free sugar.",
            "పదార్థాల జాబితాతో మాత్రమే స్వేచ్ఛా చక్కెర ఎన్ని గ్రాములో తెలియదు.",
            "केवल सामग्री सूची से मुक्त शर्करा की मात्रा ग्राम में पता नहीं चलती।",
        ), (_SUGAR,)),
        _Finding("health_effect", "established", LocalizedText(
            "Higher free-sugar intake contributes to tooth decay. The guidance concerns intake across the diet.",
            "స్వేచ్ఛా చక్కెరలను ఎక్కువగా తీసుకోవడం దంతక్షయానికి దోహదం చేస్తుంది. ఈ మార్గదర్శకం మొత్తం ఆహారంలో తీసుకునే పరిమాణానికి సంబంధించినది.",
            "मुक्त शर्करा का अधिक सेवन दाँतों में सड़न में योगदान देता है। यह मार्गदर्शन पूरे आहार से होने वाले सेवन पर लागू होता है।",
        ), LocalizedText(
            "A single ingredient listing cannot predict whether a person will develop tooth decay.",
            "పదార్థాల జాబితాలో ఒక పదార్థం కనిపించడం వల్ల ఎవరికైనా దంతక్షయం వస్తుందో చెప్పలేం.",
            "सामग्री सूची में एक नाम देखकर किसी व्यक्ति में दाँतों की सड़न का अनुमान नहीं लगाया जा सकता।",
        ), (_SUGAR,)),
        _Finding("consumption_context", "established", LocalizedText(
            "The portion eaten and free sugars from other foods matter when considering total intake.",
            "మొత్తం తీసుకునే పరిమాణాన్ని అర్థం చేసుకోవడానికి తిన్న భాగం, ఇతర ఆహారాల నుంచి వచ్చే స్వేచ్ఛా చక్కెరలు రెండూ ముఖ్యం.",
            "कुल सेवन समझने के लिए खाई गई मात्रा और अन्य खाद्य पदार्थों से मिलने वाली मुक्त शर्करा दोनों मायने रखती हैं।",
        ), LocalizedText(
            "A total-sugars value cannot by itself distinguish free sugars from all other sugars.",
            "మొత్తం చక్కెరల విలువతో మాత్రమే స్వేచ్ఛా చక్కెరలను ఇతర చక్కెరల నుంచి వేరు చేయలేం.",
            "कुल शर्करा का मान अकेले मुक्त शर्करा और अन्य शर्करा में अंतर नहीं बताता।",
        ), (_SUGAR,)),
    ),
    "aspartame": (
        _Finding("purpose", "established", LocalizedText(
            "Aspartame is a non-sugar sweetener.", "అస్పార్టేమ్ చక్కెర కాని తీపి పదార్థం.",
            "एस्पार्टेम एक गैर-शर्करा मिठास देने वाला पदार्थ है।",
        ), LocalizedText(
            "This function does not establish nutritional benefit or the amount used.",
            "ఈ ఉపయోగం వల్ల పోషక ప్రయోజనం లేదా వాడిన పరిమాణం నిర్ధారణ కాదు.",
            "इस उपयोग से पोषण लाभ या इस्तेमाल की गई मात्रा तय नहीं होती।",
        ), (_JECFA,)),
        _Finding("health_effect", "limited", LocalizedText(
            "IARC classified aspartame as possibly carcinogenic to humans (Group 2B), based on limited human evidence.",
            "మనుషులపై పరిమిత ఆధారాల మేరకు, అస్పార్టేమ్‌కు క్యాన్సర్ కలిగించే అవకాశం ఉందని IARC గ్రూప్ 2Bలో వర్గీకరించింది.",
            "मनुष्यों में सीमित साक्ष्य के आधार पर IARC ने एस्पार्टेम को लोगों में संभवतः कैंसरकारी (समूह 2B) माना।",
        ), LocalizedText(
            "The classification describes a possible hazard. It does not show that a particular serving causes cancer.",
            "ఈ వర్గీకరణ ఒక సంభావ్య హానిని సూచిస్తుంది. ఒక నిర్దిష్ట సర్వింగ్ వల్ల క్యాన్సర్ వస్తుందని ఇది చెప్పదు.",
            "यह वर्गीकरण संभावित खतरे का वर्णन करता है। इससे यह सिद्ध नहीं होता कि कोई खास परोस कैंसर पैदा करता है।",
        ), (_IARC,)),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "JECFA reviewed dietary exposure in 2023 and found the evidence of a link with cancer in humans unconvincing.",
            "2023లో JECFA ఆహారం ద్వారా తీసుకునే మోతాదును పరిశీలించి, మనుషుల్లో క్యాన్సర్‌తో సంబంధానికి ఆధారాలు నమ్మదగినవిగా లేవని తెలిపింది.",
            "JECFA ने 2023 में आहार से होने वाले सेवन की समीक्षा की और मनुष्यों में कैंसर से संबंध के साक्ष्य को ठोस नहीं पाया।",
        ), LocalizedText(
            "The risk assessment evaluates intake. The label ingredient name cannot establish a person's exposure.",
            "ఈ ప్రమాద అంచనా తీసుకునే మోతాదును పరిశీలిస్తుంది. లేబుల్‌లోని పదార్థం పేరుతో ఒక వ్యక్తి ఎంత తీసుకున్నారో తెలియదు.",
            "जोखिम आकलन में सेवन की मात्रा देखी जाती है। लेबल पर केवल नाम होने से किसी व्यक्ति का सेवन तय नहीं होता।",
        ), (_JECFA,)),
        _Finding("consumption_context", "regulatory_label", LocalizedText(
            "Aspartame releases phenylalanine during digestion. India's FSSAI rules include a warning for people with phenylketonuria (PKU) on applicable aspartame labels.",
            "జీర్ణక్రియలో అస్పార్టేమ్ నుంచి ఫెనైల్అలనైన్ విడుదలవుతుంది. వర్తించే అస్పార్టేమ్ లేబుళ్లపై ఫెనైల్‌కీటోన్యూరియా (PKU) ఉన్నవారికి హెచ్చరిక ఇవ్వాలని భారతదేశ FSSAI నియమాలు పేర్కొంటాయి.",
            "पाचन के दौरान एस्पार्टेम से फेनिलएलनिन निकलता है। भारत के FSSAI नियम लागू एस्पार्टेम लेबल पर फेनिलकीटोन्यूरिया (PKU) वाले लोगों के लिए चेतावनी देते हैं।",
        ), LocalizedText(
            "This explains one label warning. It is not a complete regulatory checklist or medical advice.",
            "ఇది లేబుల్‌లోని ఒక హెచ్చరికను వివరిస్తుంది. ఇది పూర్తి నియంత్రణ తనిఖీ జాబితా లేదా వైద్య సలహా కాదు.",
            "यह लेबल की एक चेतावनी समझाता है। यह पूरी नियामक सूची या चिकित्सकीय सलाह नहीं है।",
        ), (_FSSAI, _JECFA)),
    ),
    "xanthan_gum": (
        _Finding("purpose", "established", LocalizedText(
            "Xanthan gum thickens and stabilizes foods.",
            "జాంతన్ గమ్ ఆహారాన్ని చిక్కగా చేసి దాని స్థిరత్వాన్ని కాపాడుతుంది.",
            "ज़ैंथन गम खाद्य पदार्थों को गाढ़ा और स्थिर बनाता है।",
        ), LocalizedText(
            "Its function does not indicate how much was used.",
            "ఈ ఉపయోగంతో ఎంత వాడారో తెలియదు.",
            "इसके उपयोग से इस्तेमाल की गई मात्रा पता नहीं चलती।",
        ), (_XANTHAN,)),
        _Finding("health_effect", "limited", LocalizedText(
            "Some adults reported abdominal discomfort after large repeated intakes in studies reviewed by EFSA.",
            "EFSA సమీక్షించిన అధ్యయనాల్లో, ఎక్కువ మోతాదులను పదేపదే తీసుకున్న కొంతమంది పెద్దలకు కడుపులో అసౌకర్యం కనిపించింది.",
            "EFSA की समीक्षा वाले अध्ययनों में बार-बार बड़ी मात्रा लेने पर कुछ वयस्कों ने पेट में असहजता बताई।",
        ), LocalizedText(
            "Those adult observations cannot predict symptoms from an ordinary packaged-food serving.",
            "ఆ పెద్దల పరిశీలనలతో సాధారణ ప్యాకెట్ ఆహార సర్వింగ్ వల్ల లక్షణాలు వస్తాయో చెప్పలేం.",
            "उन वयस्क अध्ययनों से किसी सामान्य पैकेटबंद खाद्य परोस के बाद के लक्षणों का अनुमान नहीं लगाया जा सकता।",
        ), (_XANTHAN,)),
        _Finding("exposure", "scoped_assessment", LocalizedText(
            "In 2017, EFSA found no safety concern for the general population at the dietary exposure it assessed.",
            "2017లో EFSA పరిశీలించిన ఆహార మోతాదుల వద్ద సాధారణ జనాభాకు భద్రతాపరమైన ఆందోళన కనిపించలేదు.",
            "2017 में EFSA ने जिन आहार मात्राओं का आकलन किया, उन पर सामान्य आबादी के लिए सुरक्षा संबंधी चिंता नहीं पाई।",
        ), LocalizedText(
            "The 2017 conclusion did not cover infants under 12 weeks. The 2023 follow-up assessed particular special medical-purpose infant foods separately, including for infants under 16 weeks.",
            "2017 నిర్ధారణలో 12 వారాల లోపు శిశువులు లేరు. 2023 సమీక్షలో 16 వారాల లోపు శిశువులతో సహా, ప్రత్యేక వైద్య అవసరాల కోసం ఉద్దేశించిన నిర్దిష్ట శిశు ఆహారాలను విడిగా అంచనా వేశారు.",
            "2017 का निष्कर्ष 12 सप्ताह से कम उम्र के शिशुओं को शामिल नहीं करता था। 2023 की समीक्षा ने विशेष चिकित्सकीय जरूरत वाले कुछ शिशु आहारों का अलग आकलन किया, जिसमें 16 सप्ताह से कम उम्र के शिशु भी शामिल थे।",
        ), (_XANTHAN, _XANTHAN_FOLLOWUP)),
    ),
})


def get_health_knowledge(ingredient_id: str, locale: Locale) -> HealthKnowledgeResult:
    """Look up a confirmed catalog ID. Missing entries carry no health assessment."""
    exposure_note = _EXPOSURE_NOTE.render(locale)
    profile = _PROFILES.get(ingredient_id, ())
    findings = tuple(
        HealthFinding(item.topic, item.level, item.text.render(locale), item.limitations.render(locale), item.sources)
        for item in profile
    )
    return HealthKnowledgeResult(
        SCHEMA_VERSION, KNOWLEDGE_VERSION, INGREDIENT_CATALOG_VERSION, REVIEWED_ON, locale, ingredient_id,
        "available" if findings else "not_curated", findings, exposure_note,
    )
