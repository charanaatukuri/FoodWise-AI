# Health evidence and translation review

Snapshot `1.2.1`, schema 1, ingredient catalog `1.1.0`. This records the source and wording audit of the 46 curated profiles on 2026-12-16. Independent scientific and native-language sign-off remains pending.

## Audit coverage

| Profiles checked | Boundaries verified against the cited assessments |
| --- | --- |
| White sugar, honey, cane jaggery, atta, maida, wheat semolina | Free sugars and total sugars remain distinct. Honey carries infant-specific WHO guidance. Wheat-derived gluten evidence is specific to the named ingredient and celiac context. |
| Turmeric, ginger | Culinary uses remain separate from research on supplements and extracts. |
| L-ascorbic acid, citric acid, sodium carbonate, sodium hydrogen carbonate, lactic acid, DL-malic acid, phosphoric acid | Food-additive function is separate from intake. Sodium is considered across dietary sources. Acid forms and infant limitations remain distinct, and the phosphate reference excludes moderate or severe renal impairment. |
| Sorbic acid, potassium sorbate, benzoic acid, sodium benzoate, sodium nitrite, calcium propionate | Group assessments are cited only for included additives. Nitrite's dose-related effects and possible nitrosamine formation do not establish the amount or risk from a food. |
| Curcumin, tartrazine, Sunset Yellow FCF, carmoisine, Ponceau 4R, Allura Red AC, Brilliant Blue FCF, plain caramel | Curcumin colour is distinct from culinary turmeric. Intolerance reports are distinct from immune-mediated allergy. Historical maximum-use and refined exposure estimates retain their scenario and scope. Plain caramel is E 150a. |
| Acesulfame potassium, aspartame, sucralose, xylitol, erythritol | IARC hazard classification is separate from JECFA dietary risk assessment. FSSAI PKU context is scoped to applicable Indian labels. Sucralose high-heat uncertainty and erythritol observational evidence are separate from documented findings. |
| Polysorbate 80, mono- and diglycerides, lecithin | Group estimates do not quantify a single food. E 471 infant formula follow-up is separate from the broader fatty-acid assessment. The cited refined lecithin conclusion concerns ages above one year. |
| Sodium alginate, carrageenan, locust bean gum, guar gum, xanthan gum | Food-grade carrageenan is distinct from degraded material. Infant conclusions are kept separate, including where evidence was insufficient and where maximum-level exposures differed from typical-use models. |
| TBHQ, BHA, BHT, monosodium glutamate | Oxidation prevention is a food function. Animal findings and modelled dietary exposure do not demonstrate individual harm. Glutamate group estimates retain their dietary scenario. |

Besan, black pepper, coriander seed and cumin remain unassessed. The earlier review substantiated their identities and culinary use, with no curated health assessment for ordinary packaged-food exposure.

Cross-checked the linked sources and publisher copies or agency summaries. The FSSAI compendium passage for aspartame was available via its indexed official text. [FSSAI compendium](https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=36) · [IARC and JECFA aspartame results](https://www.iarc.who.int/news-events/aspartame-hazard-and-risk-assessment-results-released) · [EFSA locust bean gum assessment](https://doi.org/10.2903/j.efsa.2023.7775) · [EFSA E 471 follow-up](https://doi.org/10.2903/j.efsa.2021.6885)

## Independent review before controlled API integration

- [ ] A scientific reviewer checks each ingredient ID and finding against the exact source passage, evidence type, jurisdiction, population, dose or scenario, and any newer assessment. Check label rules against applicable effective dates.
- [ ] Native-language reviewers check Telugu and Hindi against the reviewed English in context. Back-translate passages about hazard, causality, absence of evidence, age, quantities and exceptions. Check terminology and whether qualifiers remain attached to their claims.
- [ ] Record each finding by snapshot, ingredient ID, locale, and source locator. Resolve any unsupported claim, changed negation, age or dose mismatch, or medical instruction before sign-off.
- [ ] Before user-facing integration, verify the API and UI retain evidence level, source links, qualifications and the unassessed state. Ensure summaries never convert a hazard into a personal prediction or an assessment into a safety guarantee.
