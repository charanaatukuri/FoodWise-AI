# Ingredient allergen mapping audit and real-label checklist

## Mapping audit

The analyzer reports evidence from label text. Its references describe food sources and regulatory categories. They cannot establish a product’s composition, allergen concentration, cross-contact, exemption, or suitability for a particular person.

| Mapping | Evidence and scope |
| --- | --- |
| Milk, milk powder, egg, egg white, fish, soybeans and their exact aliases | FSSAI regulation 5(14)(iii), (iv), (v), and (vii) names these groups and covers their products. FoodWise retains only source-specific names. |
| Wheat, rye, barley, oats and spelt | FSSAI 5(14)(i) lists the cereals individually. Generic flour and starch remain unresolved. Listed exemptions, including certain cereal-derived syrups and maltodextrins, require facts outside the label-text analyzer. |
| Peanut and groundnut, tree nuts, almond and cashew | FSSAI 5(14)(vi) groups peanut and tree nuts for the Indian declaration. The analyzer preserves the named identity and does not substitute a specific nut for a generic group. |
| Crustaceans, shrimp and crab | FSSAI 5(14)(ii) supplies the category. FDA lists shrimp and crab as specific examples. Generic seafood remains unresolved. |
| Casein, sodium caseinate and whey, including whey powder and whey protein | FDA identifies the milk proteins directly. FSSAI provides the Indian milk-product category. The derivative names identify a source, and the analyzer does not estimate residual protein. |
| Source-qualified wheat flour, soy lecithin and whey | FDA illustrates these source relationships with parenthetical examples. Unqualified lecithin and additive codes alone remain unresolved. Conflicting source qualifiers remain ambiguous. |
| Sesame | FDA supports the food identity and U.S. allergen category. This mapping does not imply that sesame is a mandatory FSSAI allergen declaration. |

Sources reviewed on 2026-12-16. [FSSAI compendium, Version IX, page 19](https://fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=19) · [FDA food label guidance](https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label)

English, Telugu and Hindi lookup terms are exact FoodWise aliases for the food names in the table. Telugu and Hindi spelling variants and transliterations lack independent native-speaker label validation. The mapping intentionally excludes unknown-source flavours, starches, refined oils, code-only additives, and sulphite threshold determinations. Older and newer package formulations should be treated as separate labels.

## Permission-cleared Indian packaged food checklist

- [ ] Obtain permission that covers inspecting, transcribing, and storing each label. Keep images private and outside Git. Assign sample IDs and record permission scope, market, language, and formulation or capture date where known.
- [ ] Collect complete ingredient and allergen panels. Include English, Telugu and Hindi where available, plus bilingual panels, compound ingredients, derivatives, source qualifiers, precautionary statements, conflicting claims, and ambiguous or unfamiliar wording. Record any unrepresented language or case type.
- [ ] Have two reviewers independently transcribe the text and annotate the supporting spans. Ask fluent Telugu and Hindi readers to review regional spellings and transliterations. Adjudicate differences and leave unsupported cases unresolved.
- [ ] Run the standalone analyzer on the frozen transcriptions. Record declaration, precautionary, ingredient-derived, ambiguous and unknown outcomes separately. Compare food identity, source wording, exact character spans and jurisdiction. Test OCR errors separately when real OCR is available.
- [ ] Log false positives, misses, and disagreements with sample ID, supporting text and the mapping or parser rule involved. Flag any result promoted from a precaution, alternative, negation or source-neutral ingredient to definite evidence. Review false negatives separately for supported names and undocumented vocabulary.
- [ ] Before controlled API integration, resolve unsafe promotions and span errors, record accepted coverage limits, and have reviewers sign off on the tested labels. Report the sample count, languages, case coverage and limitations. Keep synthetic regression counts separate.

No permission-cleared real labels were evaluated in Phase 3E.2. API integration remains pending this review.
