# FoodWise AI — Intelligent Food Analysis & Freshness Management Platform

## 1. Role and project objective

Act as a senior full-stack software architect, AI/ML engineer, UI/UX designer, database engineer and accessibility specialist.

Help me develop a complete, professional, scalable and functional AI-powered food intelligence web application named **FoodWise AI**.

**Tagline:** Know What You Eat. Choose Better. Waste Less.

**Team:** VISIONARY6  
**Project type:** AI/ML, FoodTech, Health Awareness and Accessibility  
**Purpose:** 24-hour national-level hackathon and major academic project.

We are a team of six students developing our first major full-stack AI application. We have some experience in frontend development, Python and machine learning.

The project should look and function like a professional FoodTech startup product rather than a basic student-level machine learning demonstration. However, the implementation must remain understandable, manageable and achievable by a student development team.

Build one unified application containing two major independent but interconnected modules:

1. AI-Powered Food Ingredient, Nutrition and Health Awareness Analyzer.
2. AI-Powered Food Freshness, Spoilage and Storage Intelligence Analyzer.

Both modules must share the same frontend, backend, database, accessibility system and user preferences.

## 2. Main vision and target audience

The application is primarily designed for:

- Elderly people.
- People with limited digital literacy.
- People unfamiliar with artificial intelligence.
- People who cannot write detailed AI prompts.
- People who are unfamiliar with URLs, browsers and application icons.
- People who prefer communicating in regional languages.
- Consumers who cannot understand complicated food labels.
- People who struggle to identify visibly spoiled food.
- Health-conscious individuals and families.

The fundamental principle of the application must be:

**No complicated prompts. No unnecessary typing. Minimum clicks. Maximum accessibility.**

Users should not need to understand artificial intelligence or know how to ask technically accurate questions.

The application must automatically guide them through the required process, collect necessary information using simple questions and generate understandable results.

---

# 3. Multiple application access methods

Develop a dedicated Multi-Access and Accessibility System.

Users should be able to access the same application through multiple methods without maintaining separate applications or databases.

## 3.1 Traditional web application

Develop a responsive website accessible through a public HTTPS URL.

Support:

- Desktop browsers.
- Android smartphones.
- iPhones.
- Tablets.
- Different screen resolutions.
- Low-bandwidth internet connections where practical.

Users must be able to access both food analysis modules directly through dedicated URLs.

## 3.2 Progressive Web Application — PWA

Convert the React application into an installable Progressive Web App using Vite and vite-plugin-pwa.

Implement:

- Web application manifest.
- Service worker.
- Application icons.
- Install application option.
- Standalone application display.
- Splash screen where supported.
- Basic offline interface.
- Automatic application updates.
- Cached static resources.
- Clear offline and network-unavailable messages.
- Direct feature shortcuts.

Users should be able to install FoodWise AI on supported smartphones without downloading a separate native application from the Play Store.

Provide simple visual and spoken installation instructions in the user's preferred language.

Do not claim that the PWA can install itself automatically or perform server-based AI analysis without internet connectivity.

## 3.3 NFC smart sticker access

Integrate physical NFC-based application access using programmable NTAG213 NFC stickers.

Hardware specifications:

- NTAG213.
- 13.56 MHz.
- 144 bytes of user memory.
- Writable NFC tags.
- No battery requirement.

Use NFC Tools or a compatible mobile application to program short HTTPS URLs into the NFC stickers using NDEF URI records.

Create dedicated routes for different NFC stickers:

- `/access/nfc`
- `/scan/ingredients`
- `/scan/freshness`
- `/assisted`
- `/assisted?lang=te`

When a user brings an NFC-enabled smartphone close to the sticker, the phone should detect the stored URL and allow the user to open the corresponding application feature.

Support physical NFC cards and stickers that can be placed on:

- Kitchen walls.
- Dining tables.
- Grocery bags.
- Household access cards.
- Refrigerator surfaces using suitable anti-metal NFC tags.
- Community awareness posters.

The user should not need to install NFC Tools to read a standard URL tag. NFC Tools is primarily required by the development team to program the stickers.

Provide QR codes alongside NFC stickers for smartphones that do not support NFC.

Do not assume every phone supports NFC or automatically opens the URL without confirmation.

NFC stickers must contain only public application URLs, not passwords, authentication tokens or personal information.

## 3.4 QR code-based access

Generate functional QR codes using qrcode.react or an equivalent library.

Create separate QR codes for:

- Main application.
- Ingredient analysis.
- Freshness analysis.
- Elderly-friendly assisted mode.
- Telugu language mode.
- Hindi language mode.
- PWA installation guidance.

Users should be able to scan these QR codes using their existing smartphone camera.

Design printable FoodWise AI access cards containing:

- Application logo.
- NFC tap area.
- Functional QR code.
- Large instructions.
- Regional language instructions.
- Recognizable food-related icons.

## 3.5 Direct home screen shortcuts

Implement PWA manifest shortcuts for:

- Scan packaged food.
- Check food freshness.
- Voice assistance.
- My kitchen.

Where supported, provide instructions for creating individual home screen shortcuts for the main features.

Users should not need to navigate through multiple menus to reach their preferred feature.

## 3.6 System voice assistant access

Explore supported integrations with:

- Android system voice assistants.
- Siri Shortcuts.
- iOS Shortcuts application.

Example commands:

- Open FoodWise.
- Open food scanner.
- Check food freshness.

Implement setup instructions where supported.

Treat system-level voice launching as device-dependent functionality. Do not claim that a React website can universally register custom system voice commands.

## 3.7 WhatsApp-based access — optional advanced feature

Provide an optional WhatsApp assistant for users who are more comfortable using WhatsApp than websites.

Allow users to:

- Send a food packet image.
- Send a fruit or vegetable image.
- Select an analysis type using interactive options.
- Receive a simplified analysis.
- Receive information in their preferred language.
- Open the detailed web report through a link.

Use the official WhatsApp Business Cloud API, Spring Boot webhooks and existing FastAPI services.

Implement this only after the core application is complete and the necessary API permissions are available.

## 3.8 Family-assisted setup

Allow a family member or caregiver to configure the application for an elderly user.

Configuration options:

- Preferred language.
- Default assisted mode.
- Font size.
- Voice guidance.
- Speech speed.
- Preferred feature.
- Optional dietary preferences.
- Optional declared food allergies.
- PWA installation assistance.
- NFC and QR access setup.

Store non-sensitive preferences locally where possible. Obtain explicit consent before storing personal health-related information.

---

# 4. Authentication and simplified user access

Distinguish application access from account authentication.

Opening the application through NFC, QR codes, PWA or voice shortcuts must not automatically authenticate a user.

Implement the following authentication options:

### Guest mode

Make guest mode available immediately.

Users must be able to scan food and receive basic analysis without creating an account.

Do not force elderly users to register before using the main features.

### Registered user mode

Support:

- Email and password registration.
- Secure login.
- Password reset.
- Optional Google sign-in.
- Optional mobile OTP authentication through a properly configured provider.
- Secure persistent sessions on trusted personal devices.
- Logout.

Registered users can save:

- Analysis history.
- Language preferences.
- Dietary preferences.
- Kitchen inventory.
- Favorite alternatives.
- Food comparison history.

Use Spring Security and secure password hashing with BCrypt.

Protect authenticated routes, validate authorization on the backend and prevent users from accessing another user's records.

Use secure session management or an appropriately implemented JWT authentication architecture.

Never store plaintext passwords.

---

# 5. Complete multilingual application

Language accessibility must be a core architectural requirement, not an additional translation button.

Initially support:

- English.
- Telugu.
- Hindi.

Design the system so additional Indian languages can be added later, including Tamil, Kannada, Malayalam, Marathi and Bengali.

During the first application visit, display a simple language selection screen with large buttons.

Example:

- English
- తెలుగు
- हिन्दी

Provide an option to hear each language name before selecting it.

After selection, the entire application must operate in the selected language.

Translate all of the following:

- Navigation menus.
- Buttons.
- Camera instructions.
- Voice instructions.
- Ingredient explanations.
- Nutritional information.
- Allergen warnings.
- Health awareness messages.
- Food recommendations.
- Food comparison reports.
- Freshness predictions.
- Storage guidance.
- Error messages.
- Authentication screens.
- Notifications.
- Help instructions.
- Safety disclaimers.

Persist the selected language using local storage for guest users and account preferences for registered users.

Allow language switching from every major application screen.

Use React i18next for frontend internationalization.

Use structured multilingual response templates and verified translations for health-related content.

Preserve original ingredient names, INS numbers, nutritional values, measurement units and scientific terminology where necessary, while explaining them in the preferred language.

Do not translate numerical values incorrectly or change the scientific meaning of health warnings.

Support multilingual speech recognition and text-to-speech where available.

---

# 6. Elderly-friendly assisted mode

Develop two interface modes:

1. Standard professional dashboard.
2. Simplified assisted mode.

The assisted mode must prioritize usability for elderly and digitally inexperienced people.

The assisted home screen should contain only the essential options:

- Scan packaged food.
- Check food freshness.
- Speak to FoodWise.
- Change language.
- Help.

Use:

- Large fonts.
- Large touch targets.
- High contrast.
- Recognizable icons.
- Minimal navigation.
- Simple sentences.
- Spoken instructions.
- Clear home and back buttons.
- Step-by-step interaction.
- Adjustable text size.
- Adjustable speech speed.
- Accessible keyboard navigation.
- Screen reader compatibility.

Follow WCAG accessibility principles.

Do not rely on color alone to communicate warnings.

Do not force users to understand technical terms such as OCR, CNN, API, nutrition density or classification confidence.

Provide automatic assistance during camera usage.

Examples:

- Please show the back of the food packet.
- Move the camera a little closer.
- The image is blurry. Please hold the phone steady.
- Please show the complete nutrition table.
- Your food analysis is ready.
- Would you like to hear the results?

Provide these instructions visually and through speech in the selected language.

Implement automatic image-quality checking using OpenCV.

Explore automatic image capture when the image is sufficiently clear, after the user grants camera permission.

Always provide a manual capture alternative.

---

# 7. Intelligent voice interaction system

Build a prompt-free voice interaction system.

Users should not need to provide detailed prompts.

The system must recognize simple natural-language requests and navigate to the correct feature.

Example English commands:

- What is in this food?
- Is this food fresh?
- How much sugar is in this packet?
- What can I eat instead?
- Read the results.
- Compare these foods.

Example Telugu commands:

- ఈ ఆహారం గురించి చెప్పు.
- ఇది తాజాగా ఉందా?
- ఇందులో ఎంత చక్కెర ఉంది?
- దీనికి బదులుగా ఏమి తినాలి?
- నాకు తెలుగులో చెప్పు.

Implement the following pipeline:

User speech → Speech-to-text → Language detection or selected language → Intent recognition → Required feature → Guided input collection → Analysis → Spoken response.

Initially use:

- Web Speech API.
- Speech Synthesis API.
- JavaScript or Python intent-matching rules.
- spaCy where useful.
- React i18next.

Optionally integrate:

- Whisper for multilingual speech recognition.
- Faster-Whisper for efficient backend inference.
- A trained scikit-learn intent classification model.
- A suitable multilingual text-to-speech engine.

Support push-to-talk interaction instead of continuously recording the microphone.

Request microphone permission explicitly.

If speech recognition fails, provide large visual choices.

If the user gives an ambiguous command, ask a simple clarification instead of generating an incorrect response.

Voice functionality must have a non-voice fallback.

---

# 8. Feature 1 — AI-Powered Food Ingredient and Health Awareness Analyzer

This is the primary feature of the application.

Users should be able to scan packaged food products such as:

- Potato chips and snacks.
- Chocolates.
- Biscuits.
- Instant noodles.
- Dairy products.
- Paneer and paneer-style products.
- Soft drinks.
- Energy drinks.
- Packaged juices.
- Breakfast cereals.
- Frozen foods.
- Ready-to-eat products.
- Packaged sweets.
- Protein products.

## 8.1 Input methods

Support:

- Live camera scanning.
- Image capture.
- Gallery upload.
- Multiple label images.
- Barcode scanning.
- Manual ingredient entry.
- Manual nutrition entry when OCR fails.
- Product name search.

The user should not need to manually type ingredients unless the automatic extraction requires correction.

## 8.2 Image preprocessing and OCR

Use Python and OpenCV for:

- Image resizing.
- Cropping.
- Noise removal.
- Contrast enhancement.
- Perspective correction.
- Rotation correction.
- Blur detection.
- Glare detection where practical.
- Image sharpening.
- Text-region detection.

Use EasyOCR as the initial OCR engine and evaluate Tesseract or PaddleOCR if necessary.

Extract:

- Product name.
- Brand.
- Ingredients.
- Nutrition table.
- Net packet weight.
- Serving size.
- Number of servings.
- Allergen declarations.
- Additive codes.
- Manufacturing date where readable.
- Expiry or best-before date where readable.
- Storage instructions.

Display extracted values for confirmation when OCR confidence is low.

Do not invent missing information.

## 8.3 Barcode and product information integration

Use ZXing or a compatible barcode scanning library.

Integrate Open Food Facts API to retrieve available:

- Product name.
- Product image.
- Brand.
- Barcode.
- Ingredients.
- Nutrition information.
- Product category.
- Allergens.
- Packaging quantity.

Use barcode data to supplement OCR, not blindly replace the actual product label.

Handle different package sizes, product variants and regional formulations.

When a product is unavailable in the database, continue using OCR and confirmed user input.

## 8.4 Ingredient extraction and NLP

Develop an ingredient-processing engine using:

- Python.
- Regular expressions.
- spaCy.
- RapidFuzz.
- Pandas.
- Structured ingredient dictionaries.

Implement:

- OCR text cleaning.
- Ingredient list extraction.
- Ingredient segmentation.
- Nested ingredient handling.
- Spelling normalization.
- Synonym matching.
- INS and E-number recognition.
- Ingredient categorization.
- Allergen identification.
- Unknown ingredient detection.

Avoid silently accepting uncertain fuzzy matches.

## 8.5 Ingredient knowledge base

Develop a source-backed ingredient knowledge base containing approximately 100–200 commonly encountered ingredients initially.

Include:

- Natural ingredients.
- Sugars.
- Artificial sweeteners.
- Preservatives.
- Artificial colors.
- Flavor enhancers.
- Emulsifiers.
- Stabilizers.
- Acidity regulators.
- Antioxidants.
- Oils and fats.
- Dairy ingredients.
- Common allergens.

Each ingredient record should contain:

- Unique ingredient ID.
- Ingredient name.
- Alternative names.
- INS number.
- E-number.
- Category.
- Common purpose.
- Food applications.
- Nutritional relevance.
- Documented health considerations.
- Relevant allergens.
- Sensitive population information.
- Evidence level.
- Quantity-related information when available.
- Regulatory information.
- Source URL.
- Last reviewed date.
- Multilingual explanations.

Use authoritative resources such as FSSAI, WHO, ICMR-NIN, JECFA and other appropriate scientific references.

Do not use unverified social media claims as scientific evidence.

## 8.6 Health awareness and body impact engine

Explain how ingredients and nutritional characteristics may affect the human body using simple language.

Prioritize important findings at the top of the report.

Display categories such as:

- Allergen alerts.
- High sodium considerations.
- High added sugar considerations.
- High saturated fat considerations.
- Ingredient sensitivity information.
- Excess consumption considerations.
- General ingredient information.
- Insufficient evidence or missing information.

Where scientifically supported, explain possible short-term and long-term health effects.

For example:

- Milk proteins may trigger allergic reactions in people with milk allergy.
- Excess sodium intake can contribute to elevated blood pressure over time.
- Excess added sugar intake can contribute to dental and metabolic health concerns.
- Certain ingredients may trigger symptoms in sensitive individuals.

Do not automatically associate ingredients with rashes, leg pain, cancer, kidney damage or other diseases without credible evidence and relevant exposure information.

Do not diagnose medical conditions.

Do not classify every artificial ingredient or approved food additive as dangerous.

Distinguish between ingredient presence, potential hazard, actual exposure and individual risk.

If the ingredient quantity is unknown, clearly state that dose-related risk cannot be calculated.

## 8.7 Complete packet nutrition calculator

Calculate nutrition based on the actual amount of food the user intends to consume.

Support:

- Per 100 grams.
- Per 100 milliliters.
- Per serving.
- Entire packet.
- Half packet.
- Custom quantity.
- Multiple packets.

Display:

- Calories.
- Protein.
- Carbohydrates.
- Total fat.
- Saturated fat.
- Trans fat.
- Total sugar.
- Added sugar.
- Dietary fiber.
- Sodium.
- Cholesterol.
- Other declared nutrients.

Use correct unit conversions.

For values given per 100 grams:

Actual nutrient intake = Nutrient per 100 grams × Consumed weight in grams / 100.

For values given per serving:

Actual nutrient intake = Nutrient per serving × Number of servings consumed.

Provide interactive quantity controls that automatically update all nutritional values.

Display the contribution to applicable daily nutritional reference values where appropriate.

Clearly identify the reference standard and population used. Do not treat general adult reference values as personalized dietary requirements.

## 8.8 Professional food analysis report

Organize the report in the following order:

1. Product identification and image.
2. Important findings and allergen alerts.
3. Simple overall explanation.
4. Complete packet nutritional information.
5. Quantity-based nutritional calculator.
6. Ingredient-by-ingredient explanation.
7. Relevant health considerations.
8. Healthier or more suitable alternatives.
9. Food comparison.
10. Scientific references.
11. Data limitations and confidence information.

Include a Read Aloud button.

Use expandable cards to prevent elderly users from being overwhelmed with information.

Provide a simplified report and a detailed scientific report.

## 8.9 Intelligent healthier replacement engine

Do not stop after identifying dietary concerns.

Recommend practical alternatives that satisfy similar food preferences or consumption purposes.

Examples:

- Potato chips → Unsalted roasted makhana, roasted chana or suitable baked snacks.
- Instant noodles → Vegetable-rich homemade noodles with controlled seasoning.
- Deep-fried momos → Steamed momos.
- Sugary soft drinks → Unsweetened beverages.
- High-sugar chocolate products → Suitable lower-added-sugar alternatives.
- Non-dairy paneer-style products → Milk-based paneer when the user specifically prefers dairy and has no relevant restrictions.

Do not automatically classify plant-based foods as inferior or milk-based foods as healthier.

Recommendations must consider:

- Food category.
- Similarity of taste and purpose.
- Nutritional characteristics.
- Protein.
- Calories.
- Sodium.
- Added sugar.
- Saturated fat.
- Preparation method.
- Allergies.
- Vegetarian or vegan preferences.
- User preferences.
- Indian food habits.
- Product availability where verified.
- Affordability where reliable price data is available.

Develop a content-based recommendation engine using:

- Scikit-learn.
- Pandas.
- NumPy.
- Cosine similarity.
- Weighted ranking.
- Rule-based dietary filtering.

Filter incompatible alternatives before ranking them.

Explain why each alternative is recommended.

Provide three to five relevant alternatives when sufficient data is available.

Do not fabricate product availability, prices or nutritional benefits.

## 8.10 Smart food comparison

Allow users to compare two or more food items.

Support:

- Packaged food versus packaged food.
- Packaged food versus natural food.
- Fast food versus homemade alternatives.
- Fried food versus steamed food.
- Different quantities of the same food.

Examples:

- A full plate of noodles versus almonds.
- Deep-fried momos versus steamed momos.
- Potato chips versus roasted chana.
- Different paneer products.
- Different chocolate products.

Compare actual consumed quantities using:

- Calories.
- Protein.
- Carbohydrates.
- Fat.
- Saturated fat.
- Sugar.
- Sodium.
- Fiber.
- Relevant nutritional differences.

Use bar charts, comparison tables and simple explanations.

Do not design the comparison engine to produce a predetermined winner. A food's suitability depends on quantity, composition and individual dietary needs.

For unpackaged foods, collect approximate weight, ingredients and preparation method and clearly label the results as estimates.

## 8.11 Optional personalized food awareness

Allow users to voluntarily declare:

- Food allergies.
- Vegetarian or vegan preferences.
- Lactose intolerance.
- Dietary goals.
- Preference for lower sodium or added sugar.

Use this information to highlight relevant ingredients and filter recommendations.

Do not provide medical diagnosis, treatment or guaranteed personalized medical advice.

---

# 9. Feature 2 — AI-Powered Food Freshness and Spoilage Analyzer

Develop a hybrid freshness intelligence system combining computer vision, weather information, storage conditions and a verified storage knowledge base.

The main purpose is to help users identify visible food deterioration and understand appropriate storage practices.

## 9.1 Supported food categories

Initially focus on:

- Apples.
- Bananas.
- Oranges.
- Tomatoes.
- Potatoes.
- Cucumbers.

Expand to additional fruits and vegetables after evaluating the initial model.

Do not initially attempt to classify all meat, dairy, seafood and cooked food products using visual appearance alone.

## 9.2 Input collection

Allow users to:

- Capture a food image.
- Upload an existing image.
- Select the food type manually.
- Confirm the automatically identified food type.
- Provide purchase date or approximate age.
- Select storage conditions.
- Indicate whether the food is whole or cut.
- Provide actual storage temperature if known.
- Select location or permit location access.

Use simple questions and voice guidance instead of long forms.

## 9.3 Food recognition and freshness classification

Develop a deep learning image classification model.

Initially support the following visible conditions:

- Fresh-looking.
- Starting to deteriorate.
- Visibly rotten or spoiled.
- Uncertain or unsupported.

Differentiate normal ripening from spoilage where the training data supports it.

Use:

- TensorFlow.
- Keras.
- OpenCV.
- NumPy.
- Google Colab.

Develop two model approaches:

1. Custom CNN baseline model.
2. MobileNetV2 transfer learning model.

Compare model performance and select the most reliable model for deployment.

Use a combined food-type and freshness classifier or separate classifiers depending on dataset quality and measured performance.

Do not unnecessarily train multiple models when one reliable model is sufficient.

## 9.4 Dataset preparation

Use appropriate publicly available freshness datasets and collect additional real-world images.

Perform:

- Dataset inspection.
- Image cleaning.
- Duplicate removal.
- Incorrect label removal.
- Class balancing.
- Image resizing.
- Realistic data augmentation.
- Training, validation and test splitting.

Suggested split:

- 70% training.
- 15% validation.
- 15% testing.

Prevent images of the same physical food item from appearing in both training and testing sets.

Do not create artificial intermediate freshness labels without reliable annotation.

If the available dataset only supports fresh and rotten classes, implement those classes initially and expand later.

## 9.5 Model evaluation

Evaluate using:

- Accuracy.
- Precision.
- Recall.
- F1-score.
- Confusion matrix.
- Per-class performance.
- Inference time.
- Real-world smartphone image testing.

Pay particular attention to cases where spoiled food is incorrectly classified as fresh-looking.

Implement confidence-based rejection for uncertain or unsupported images.

Do not present uncalibrated model confidence as the probability that food is safe.

Optionally use Grad-CAM to visualize regions influencing the model prediction, while clearly explaining its limitations.

Export the selected trained model as a `.keras` file and integrate it with FastAPI.

## 9.6 Weather and environmental intelligence

Integrate OpenWeatherMap or Open-Meteo API.

Retrieve available:

- Local outdoor temperature.
- Outdoor humidity.
- Weather conditions.
- Relevant forecast information.
- Location and seasonal context.

Allow manual city selection if the user denies location permission.

Use weather information only as environmental context.

Outdoor temperature must not be treated as the actual refrigerator or indoor storage temperature.

## 9.7 Storage and shelf-life estimation engine

Develop a hybrid storage guidance engine using:

- Food type.
- Visible food condition.
- Purchase date.
- Storage method.
- Actual storage temperature where available.
- Whole or cut condition.
- Storage history.
- Local environmental context.
- Verified food storage guidelines.

For the initial version, use a rule-based approach backed by trusted resources such as USDA FoodKeeper and appropriate food safety authorities.

Provide a conditional estimated freshness window only when sufficient information supports it.

Display:

- Current visible condition.
- Factors affecting deterioration.
- Typical storage guidance.
- Estimated freshness window, if supportable.
- Recommended storage method.
- Relevant uncertainty.
- Reasons why an estimate may be unavailable.

Do not generate arbitrary expiry dates or guarantee that a food item will remain safe for a specific number of days.

For future development, train Random Forest or XGBoost regression models only when genuine time-series shelf-life observations are available.

Do not train a regression model using randomly generated expiry labels.

## 9.8 Food preservation recommendations

Provide food-specific guidance such as:

- Appropriate refrigeration.
- Suitable room-temperature storage.
- Avoiding excessive heat.
- Suitable storage containers.
- Separation of food items where appropriate.
- Reducing moisture exposure where appropriate.
- Safe freezing guidance.
- Prioritizing food items for use.

Provide recommendations in the user's preferred language.

## 9.9 Smart kitchen inventory

Develop an optional inventory management module.

Allow users to:

- Add purchased fruits and vegetables.
- Record purchase dates.
- Record storage methods.
- Save previous freshness scans.
- Upload periodic food images.
- Track visible condition changes.
- Receive use-first suggestions.
- Set reminders based on recorded dates or verified storage guidance.
- Remove consumed or discarded items.

Do not recommend consuming visibly spoiled food to reduce waste.

## 9.10 Professional freshness report

Display:

- Uploaded food image.
- Identified food type.
- Visible freshness classification.
- Model confidence or uncertainty.
- Relevant visual observations.
- Outdoor weather information.
- User-provided storage information.
- Storage recommendations.
- Conditional freshness window.
- Food preservation tips.
- Safety limitations.
- Read Aloud option.

Clearly state that image-based analysis cannot detect all bacteria, toxins, pathogens or internal contamination and cannot certify food as safe to consume.

---

# 10. Professional frontend design

Develop a premium, modern, responsive FoodTech application.

The application should not look like a generic AI-generated dashboard or a simple college project.

Use a consistent design system inspired by professional healthcare, nutrition and sustainability applications.

## Design theme

Use:

- Deep forest green: #123D32.
- Emerald green: #2D936C.
- Soft ivory: #F5F7F2.
- Amber: #E6AD45.
- Dark charcoal: #172B25.
- White and neutral supporting colors.

Use accessible contrast ratios and clear typography.

Implement:

- Modern cards.
- Rounded components.
- Consistent spacing.
- High-quality food imagery.
- Professional iconography.
- Smooth page transitions.
- Subtle hover animations.
- Skeleton loading states.
- Progress indicators.
- Interactive charts.
- Responsive navigation.
- Mobile-friendly camera interface.
- Clear success and error states.

Avoid excessive animations, distracting gradients and unnecessary visual effects.

Respect reduced-motion preferences.

## Main application pages

Develop the following pages:

1. Professional landing page.
2. Language selection page.
3. Guest access and login page.
4. Main dashboard.
5. Elderly-friendly assisted mode.
6. Food ingredient scanner.
7. Barcode scanner.
8. OCR confirmation page.
9. Ingredient analysis report.
10. Complete packet nutrition report.
11. Health awareness report.
12. Healthier alternatives page.
13. Smart food comparison page.
14. Freshness scanner.
15. Freshness analysis report.
16. Storage guidance page.
17. Smart kitchen inventory.
18. Analysis history.
19. Voice assistant.
20. NFC and QR access setup page.
21. PWA installation guidance page.
22. User preferences.
23. Help and accessibility center.
24. About the project and team.
25. Scientific references and limitations.

Prioritize the core pages before developing optional pages.

## Landing page

Include:

- Professional navigation bar.
- Attractive hero section.
- Clear explanation of the application.
- Two primary feature cards.
- Accessibility demonstration.
- How it works section.
- Benefits section.
- Supported languages.
- NFC and QR access explanation.
- Team VISIONARY6 section.
- Scientific references.
- Footer.

## Main dashboard

Include:

- Quick scan options.
- Ingredient analyzer.
- Freshness analyzer.
- Voice assistance.
- Recent scans.
- Recommended alternatives.
- Kitchen inventory summary.
- Language switcher.
- Assisted mode switch.
- User preferences.

## Charts and visualization

Use Recharts for:

- Nutritional bar charts.
- Macronutrient composition.
- Daily reference contribution.
- Food comparison charts.
- Scan history.
- Kitchen inventory summaries.

Use accurate units, labels and accessible chart descriptions.

---

# 11. Final technology stack

## Frontend

- React.js.
- Vite.
- JavaScript or TypeScript.
- HTML5.
- Tailwind CSS.
- React Router.
- React i18next.
- Framer Motion.
- Recharts.
- Lucide React.
- Axios or Fetch API.
- vite-plugin-pwa.
- qrcode.react.
- ZXing.
- Web Speech API.
- Speech Synthesis API.

## Main backend

- Java.
- Spring Boot.
- Spring Security.
- Spring JDBC or Spring Data JPA.
- Maven.
- REST APIs.
- Input validation.
- Secure authentication.
- Swagger/OpenAPI.

## AI backend

- Python.
- FastAPI.
- Uvicorn.
- Pydantic.
- OpenCV.
- EasyOCR.
- spaCy.
- RapidFuzz.
- NumPy.
- Pandas.
- Scikit-learn.
- TensorFlow.
- Keras.
- Optional Faster-Whisper.

## Database

- MySQL.

## External data services

- Open Food Facts.
- USDA FoodData Central.
- FSSAI references.
- WHO references.
- ICMR-NIN references.
- FoodKeeper storage guidance.
- OpenWeatherMap or Open-Meteo.
- Optional WhatsApp Cloud API.

## Hardware

- NTAG213 NFC stickers.
- NFC-enabled smartphones.
- Printed NFC and QR access cards.

## Development tools

- Visual Studio Code.
- Google Colab.
- Git.
- GitHub.
- Postman.
- Swagger.
- MySQL Workbench.
- IntelliJ IDEA if required.

Prefer open-source libraries and free data services where possible.

Do not make the core application dependent on paid generative AI APIs.

Verify current API terms, licensing requirements, quotas and availability before integration.

---

# 12. System architecture

Use a modular three-layer application architecture.

Access channels:

Web browser / PWA / NFC / QR code / Home screen shortcuts / Supported voice shortcuts / Optional WhatsApp.

Application flow:

Access channels → React frontend → Spring Boot main backend → Python FastAPI AI services → ML models, knowledge bases and external APIs → Structured response → Multilingual visual and spoken results.

Spring Boot must manage:

- Authentication.
- User preferences.
- Business logic.
- Request validation.
- Database access.
- Scan history.
- API orchestration.
- Error handling.

FastAPI must manage:

- OCR.
- Image preprocessing.
- Ingredient parsing.
- Ingredient matching.
- Nutrition calculation.
- Recommendation ranking.
- Food classification.
- Freshness inference.
- Storage guidance.
- Optional speech recognition.

Keep MySQL access primarily within the main backend to avoid inconsistent data ownership.

Design clearly defined interfaces between services.

Load trained ML models once during application startup rather than reloading them for every request.

---

# 13. Database architecture

Create a normalized MySQL database with appropriate primary keys, foreign keys and indexes.

Suggested tables:

- users
- user_preferences
- user_dietary_preferences
- user_allergies
- languages
- products
- ingredients
- ingredient_aliases
- ingredient_translations
- product_ingredients
- nutrition_information
- health_references
- food_alternatives
- food_scans
- food_comparisons
- freshness_scans
- storage_guidelines
- kitchen_inventory
- reminders
- source_references

Provide:

- SQL schema.
- Database initialization scripts.
- Seed data.
- Sample ingredient records.
- Sample multilingual records.
- Appropriate data retention policies.
- Secure user-level access control.

Use environment variables for database credentials.

Do not permanently store uploaded images unless necessary and authorized by the user.

---

# 14. REST API development

Create and document REST APIs with consistent request and response formats.

Suggested endpoints:

Authentication:

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/profile

Ingredient analysis:

- POST /api/food/scan
- GET /api/food/barcode/{barcode}
- POST /api/food/analyze
- POST /api/food/nutrition
- POST /api/food/alternatives
- POST /api/food/compare

Freshness analysis:

- POST /api/freshness/predict
- POST /api/freshness/storage
- GET /api/weather

Accessibility:

- GET /api/languages
- POST /api/voice/recognize
- POST /api/voice/intent
- GET /api/access/qr

User features:

- GET /api/history
- GET /api/preferences
- PUT /api/preferences
- GET /api/inventory
- POST /api/inventory
- PUT /api/inventory/{id}
- DELETE /api/inventory/{id}

Implement health-check endpoints for both backend services.

Use appropriate HTTP status codes and structured error messages.

Provide Swagger documentation and Postman collections.

---

# 15. Project folder structure

Create a single GitHub monorepository with the following main directories:

FoodWise-AI/

- frontend/
  - src/components/
  - src/pages/
  - src/layouts/
  - src/services/
  - src/hooks/
  - src/context/
  - src/locales/
  - src/accessibility/
  - src/assets/
  - public/
- backend/
  - controllers/
  - services/
  - repositories/
  - models/
  - dto/
  - security/
  - configuration/
- ai-service/
  - main.py
  - routes/
  - ocr/
  - preprocessing/
  - ingredient_analysis/
  - nutrition/
  - recommendations/
  - freshness/
  - storage/
  - voice/
  - integrations/
  - models/
  - schemas/
  - requirements.txt
- ml-training/
  - notebooks/
  - training/
  - evaluation/
- data/
  - ingredients.csv
  - ingredient_translations.json
  - alternatives.csv
  - storage_guidelines.csv
- database/
  - schema.sql
  - seed_data.sql
- tests/
- docs/
- hardware/
  - nfc_setup.md
  - qr_access.md
- .env.example
- .gitignore
- README.md

Use proper Java package conventions within the Spring Boot project.

Keep large datasets and model weights outside regular Git commits.

Provide documented instructions for downloading or accessing required model files.

---

# 16. Security, privacy and reliability

Implement:

- Secure password hashing.
- Authentication and authorization.
- File upload validation.
- File size restrictions.
- MIME type validation.
- Image decoding validation.
- SQL injection protection.
- CORS configuration.
- API rate limiting where appropriate.
- Secure environment variables.
- HTTPS deployment.
- Input sanitization.
- Structured logging.
- Error handling.
- External API timeouts.
- Retry mechanisms where appropriate.
- Graceful fallback behavior.
- Camera permission handling.
- Microphone permission handling.
- Location permission handling.

Never expose private API keys in frontend code.

Never place credentials or personal information in NFC tags or public QR codes.

Provide user consent and deletion options for stored personal information.

Do not collect unnecessary health information.

---

# 17. Testing requirements

Test the complete application using real-world scenarios.

Ingredient analysis testing:

- Clear food labels.
- Blurry images.
- Curved food packets.
- Reflective packaging.
- Multiple label images.
- Incorrect barcodes.
- Unknown ingredients.
- Missing nutritional information.
- Different measurement units.
- Different packet sizes.
- Allergy matching.
- Recommendation accuracy.

Freshness testing:

- Fresh-looking food.
- Visibly deteriorating food.
- Rotten food.
- Normal ripening.
- Poor lighting.
- Unsupported food categories.
- Low-confidence predictions.
- Incorrect food-type selection.
- Missing storage information.
- Unavailable weather API.

Accessibility testing:

- Elderly-friendly navigation.
- Telugu, Hindi and English interfaces.
- Voice commands.
- Spoken reports.
- NFC-enabled smartphones.
- Smartphones without NFC.
- QR scanning.
- PWA installation.
- Direct feature URLs.
- Camera and microphone permission denial.
- Screen readers.
- Large text settings.
- Low internet connectivity.

Include unit tests, API tests, integration tests and end-to-end tests.

Do not claim a feature works unless it has been implemented and tested.

---

# 18. Team responsibilities

Divide the project among six team members.

Member 1 — Technical Lead and AI Integration Engineer:

- System architecture.
- API contracts.
- FastAPI integration.
- GitHub management.
- NFC implementation.
- Service integration.
- Final testing.

Member 2 — Frontend and Accessibility Engineer:

- React frontend.
- Professional UI/UX.
- PWA.
- QR codes.
- Assisted mode.
- Multilingual interface.
- Responsive design.

Member 3 — Backend and Database Engineer:

- Spring Boot.
- MySQL.
- Authentication.
- REST APIs.
- Security.
- Scan history.
- External service orchestration.

Member 4 — OCR, NLP and Voice Engineer:

- OpenCV preprocessing.
- OCR.
- Ingredient extraction.
- Nutrition table parsing.
- Voice recognition.
- Intent classification.
- Text-to-speech.

Member 5 — Deep Learning Engineer:

- Dataset collection.
- Custom CNN.
- MobileNetV2.
- Model evaluation.
- Freshness classification.
- Model deployment.

Member 6 — Data and Recommendation Engineer:

- Ingredient knowledge base.
- Scientific references.
- Nutrition validation.
- Food alternatives.
- Recommendation ranking.
- Weather integration.
- Storage knowledge base.
- Multilingual content verification.

Use separate Git branches and pull requests.

Define API contracts before independent module development so all team members can work simultaneously.

---

# 19. Development phases

Do not attempt to generate or implement the entire project in one unstructured step.

Follow these development phases.

Phase 1 — Planning and environment setup:

- Finalize requirements.
- Create GitHub repository.
- Define system architecture.
- Create folder structure.
- Configure development environments.
- Define API contracts.
- Prepare database schema.
- Create frontend wireframes.

Phase 2 — Basic working application:

- React frontend.
- Spring Boot backend.
- FastAPI backend.
- MySQL connection.
- Health-check endpoints.
- Basic image upload.
- Guest mode.
- Language selection.

Phase 3 — Ingredient intelligence:

- Image preprocessing.
- OCR.
- Ingredient parsing.
- Knowledge base.
- Allergen matching.
- Nutrition extraction.
- Complete packet calculation.

Phase 4 — Recommendation intelligence:

- Food alternative dataset.
- Content-based recommendations.
- Dietary filtering.
- Food comparison.
- Professional analysis reports.

Phase 5 — Freshness intelligence:

- Dataset preparation.
- CNN baseline.
- MobileNetV2.
- Model evaluation.
- FastAPI integration.
- Freshness report.

Phase 6 — Environmental and storage intelligence:

- Weather API.
- Storage knowledge base.
- Conditional freshness guidance.
- Preservation recommendations.

Phase 7 — Accessibility integration:

- PWA.
- NFC stickers.
- QR codes.
- Direct feature shortcuts.
- Assisted mode.
- Multilingual voice recognition.
- Spoken reports.
- Family-assisted setup.

Phase 8 — Professional enhancements:

- Authentication.
- History.
- Preferences.
- Kitchen inventory.
- Notifications.
- UI animations.
- Performance optimization.

Phase 9 — Testing and deployment:

- Integration testing.
- Security testing.
- Real-world model testing.
- Mobile testing.
- Accessibility testing.
- Deployment.
- Documentation.
- Hackathon presentation.

Check hackathon rules regarding pre-built code, datasets and trained models before preparing implementation outside the event.

---

# 20. Feature priorities

## Mandatory features

- Professional responsive web application.
- Both main AI analysis modules.
- Guest access.
- English, Telugu and Hindi language support.
- Camera and image upload.
- OCR ingredient extraction.
- Verified ingredient knowledge base.
- Allergen awareness.
- Complete packet nutrition calculation.
- Healthier food recommendations.
- Food comparison.
- Trained freshness classification model.
- Basic storage guidance.
- Weather integration.
- PWA installation.
- NFC sticker access.
- QR code access.
- Elderly-friendly assisted mode.
- Basic voice guidance and spoken results on supported devices.

## Secondary features

- Barcode scanning.
- User registration.
- Google sign-in.
- Scan history.
- Personalized dietary preferences.
- Smart kitchen inventory.
- Automatic image capture.
- Advanced multilingual speech recognition.
- Direct home screen shortcuts.

## Future enhancements

- WhatsApp assistant.
- System voice assistant integrations.
- Shelf-life regression model.
- IoT temperature and humidity sensors.
- Additional Indian languages.
- Native mobile widgets.
- Physical smart access buttons.
- Domain-specific food intelligence LLM.
- Advanced agentic AI workflows.

---

# 21. Hackathon demonstration

Prepare a professional live demonstration showing the complete user journey.

Demonstration 1 — Accessible application entry:

A user taps an NFC card or scans a QR code and opens FoodWise AI without manually searching for the website.

Demonstration 2 — Regional language assistance:

The user selects Telugu and receives visual and spoken guidance in Telugu.

Demonstration 3 — Packaged food analysis:

The user scans the back of a real food packet.

The application extracts ingredients, calculates complete packet nutrition, identifies relevant dietary concerns and explains the findings.

Demonstration 4 — Intelligent alternatives:

The application recommends suitable replacement foods and compares their nutritional characteristics.

Demonstration 5 — Freshness analysis:

The user scans a supported fruit or vegetable.

The trained model identifies its visible condition and provides appropriate storage guidance using available environmental and storage information.

Demonstration 6 — Technical explanation:

Present:

- System architecture.
- OCR pipeline.
- Ingredient knowledge base.
- Recommendation algorithm.
- CNN architecture.
- MobileNetV2 model.
- Actual model evaluation metrics.
- Database design.
- API integration.
- Accessibility architecture.
- Scientific limitations.

The demonstration should emphasize social impact, accessibility, explainable AI and practical usability.

---

# 22. Instructions for the AI coding assistant

Before writing implementation code, provide:

1. Complete project understanding.
2. Finalized functional requirements.
3. Non-functional requirements.
4. Recommended architecture.
5. Module dependencies.
6. System architecture diagram.
7. User workflow diagrams.
8. Database ER diagram.
9. API contracts.
10. Folder structure.
11. Required software installations.
12. Required libraries.
13. Dataset requirements.
14. External API requirements.
15. Team task allocation.
16. Development roadmap.
17. Testing strategy.
18. Deployment strategy.

After planning, begin implementation phase by phase.

For every phase:

- Explain what is being developed.
- Explain why the selected technology is required.
- Provide exact installation commands.
- Specify the file names and locations.
- Generate complete working code.
- Explain important code sections.
- Provide sample input and output.
- Explain how to test the module.
- Explain how it connects to other modules.
- Identify common errors and solutions.
- Define completion criteria.

Use clean, modular and reusable code.

Avoid unnecessary complexity and duplicate implementation.

Do not introduce additional frameworks without explaining why they are necessary.

Do not replace real functionality with hardcoded demo responses.

Mock responses may be used temporarily during frontend development, but clearly label them and replace them with real integrations before completion.

Do not fabricate scientific evidence, ingredient quantities, model accuracy, product information, weather data or food safety predictions.

Do not generate fake datasets and present them as real-world observations.

When an external service, dataset, API key or hardware component is unavailable, clearly identify the dependency and provide a safe development fallback.

Maintain a professional README and development progress checklist throughout the project.

The final application must be functional, accessible, scientifically responsible, professionally designed, understandable to students and suitable for a national-level hackathon demonstration.

Begin with Phase 1: complete project planning, system architecture, module separation, API contracts, team task allocation and environment setup. Do not immediately generate the entire application.