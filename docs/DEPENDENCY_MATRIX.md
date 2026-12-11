# FoodWise AI dependency compatibility matrix

Reviewed 11 December 2026. Target Windows x64, Python 3.12.10 in the existing .venv, Temurin JDK 17, Node 26.13.0, npm 11.12.1 and existing MySQL Server 8.0. Exact versions below are release candidates for a first reproducible setup, with registry and publisher evidence. **Metadata compatibility is a pre-install check.** Clean builds, resolved transitive locks and real imports remain separate checks. No packages, datasets or weights were downloaded.

## Foundation and MVP frontend

| Dependency | Exact version | Scope and compatibility |
|---|---|---|
| create-vite | 8.0.0 | One-time approved scaffold. Node ^20.19 or >=22.12 includes 26.13.0. [Registry](https://registry.npmjs.org/create-vite/8.0.0) |
| React / React DOM | 19.2.7 / 19.2.7 | Foundation. React DOM requires React ^19.2.7. [React](https://registry.npmjs.org/react/19.2.7) · [React DOM](https://registry.npmjs.org/react-dom/19.2.7) |
| Vite / @vitejs/plugin-react | 8.0.16 / 6.0.1 | Foundation. Plugin peer requires Vite ^8.0.0. Node 26 meets both engine ranges. Keep React Compiler disabled for the first slice. [Vite](https://registry.npmjs.org/vite/8.0.16) · [Plugin](https://registry.npmjs.org/@vitejs%2fplugin-react/6.0.1) |
| Tailwind CSS / @tailwindcss/postcss / PostCSS | 4.2.4 / 4.2.4 / 8.5.15 | Foundation. PostCSS 8.5.15 satisfies both Tailwind PostCSS (^8.5.6) and Vite (^8.5.15). Use one Tailwind integration. [Tailwind integration](https://registry.npmjs.org/@tailwindcss%2fpostcss/4.2.4) · [PostCSS](https://registry.npmjs.org/postcss/8.5.15) |
| React Router | 7.17.0 | Foundation, library mode. Node >=20 and React/React DOM >=18. [Registry](https://registry.npmjs.org/react-router/7.17.0) |
| i18next / react-i18next | 26.0.3 / 17.0.2 | Foundation. Binding needs i18next >=26.0.1 and React >=16.8. TypeScript is unnecessary for the JavaScript scaffold. [i18next](https://registry.npmjs.org/i18next/26.0.3) · [Binding](https://registry.npmjs.org/react-i18next/17.0.2) |
| Recharts / react-is | 3.8.1 / 19.2.7 | MVP reports. Recharts supports React 19 and requires a compatible react-is peer. [Recharts](https://registry.npmjs.org/recharts/3.8.1) · [react-is](https://registry.npmjs.org/react-is/19.2.7) |
| vite-plugin-pwa / qrcode.react | 1.3.0 / 4.2.0 | MVP access. PWA peer allows Vite 8 and uses Workbox ^7.4.1. QR peer allows React 19. [PWA plugin](https://registry.npmjs.org/vite-plugin-pwa/1.3.0) · [QR](https://registry.npmjs.org/qrcode.react/4.2.0) |
| lucide-react | 0.577.0 | Optional visual polish when UI work needs icons. React 19 peer accepted. [Registry](https://registry.npmjs.org/lucide-react/0.577.0) |

Development and release testing candidates are Vitest 4.1.0 with jsdom 28.1.0, Testing Library React 16.3.2 (DOM peer ^10.0.0), and Playwright 1.58.2. Verified Node and major peer ranges cover this baseline. [Vitest](https://registry.npmjs.org/vitest/4.1.0) · [jsdom](https://registry.npmjs.org/jsdom/28.1.0) · [Testing Library](https://registry.npmjs.org/@testing-library%2freact/16.3.2) · [Playwright](https://registry.npmjs.org/@playwright%2ftest/1.58.2)
 
Vite, Tailwind and their transitive packages include platform-specific binaries. Verify the exact npm resolution and Windows build after approval. Vite plugin React 6.0.1 pulls a prerelease-tagged pluginutils transitively. The selected direct plugin itself is stable. Inspect that transitive choice and advisory status before freezing the lock. Browser Fetch, camera and speech have no npm requirement. Test real browsers and speech availability independently.

## Java backend and database

| Dependency | Exact baseline | Scope |
|---|---|---|
| Spring Boot | 4.2.0 | Java 17 supported. Use its parent/BOM for Spring Web MVC, Validation, Actuator and Spring Boot Test. [System requirements](https://docs.spring.io/spring-boot/system-requirements.html) |
| Maven distribution | 3.9.16 | Official Maven Wrapper only-script distribution. Verify origin and pin SHA-256 before the first wrapper run. Meets Boot's Maven >=3.6.3 floor. No global Maven. [Apache Maven downloads](https://maven.apache.org/download.cgi) · [Wrapper](https://maven.apache.org/tools/wrapper/) |
| springdoc WebMVC UI | 3.2.1 | Use springdoc-openapi-starter-webmvc-ui for contract documentation with Boot 4.2. [Compatibility matrix](https://springdoc.org/faq.html) |
| MySQL Server | Existing 8.0 installation | Local client reports 8.0.46. Confirm authenticated server version in an approved FoodWise environment. Keep datasource, migrations and Connector/J off the first guest-only scaffold. [Connector/J compatibility](https://dev.mysql.com/doc/connector-j/en/connector-j-versions.html) |
| Database and security starters | Boot BOM: Hibernate 7.4.15.Final, Connector/J 26.10.0, Flyway 12.11.0, Spring Security 7.2.0 | Enable JPA, the driver and Flyway MySQL support only with approved persistence, and Security with approved accounts. JUnit Jupiter 6.1.3 is managed for testing. [Boot BOM](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/4.2.0/spring-boot-dependencies-4.2.0.pom) |

## FastAPI foundation and Windows CPU models

| Dependency | Exact version | Scope and check |
|---|---|---|
| FastAPI | 0.135.1 | Foundation. Python >=3.10, Pydantic >=2.7. Use the base distribution. [PyPI](https://pypi.org/project/fastapi/0.135.1/) |
| Uvicorn | 0.41.0 | Foundation. Base distribution supports Python >=3.10; avoids unrelated extras. [PyPI](https://pypi.org/project/uvicorn/0.41.0/) |
| Pydantic | 2.12.5 | Foundation. Requires pydantic-core 2.41.5, which publishes a CPython 3.12 Windows x64 wheel. [PyPI](https://pypi.org/project/pydantic/2.12.5/) |
| python-multipart | 0.0.22 | Foundation upload. Python >=3.10. Use this distribution with FastAPI's multipart parser. [PyPI](https://pypi.org/project/python-multipart/0.0.22/) |
| pytest / httpx | 9.0.2 / 0.28.1 | Development only. FastAPI route tests use TestClient with the resolved Starlette release. [pytest](https://pypi.org/project/pytest/9.0.2/) · [httpx](https://pypi.org/project/httpx/0.28.1/) |
| EasyOCR | 1.7.2 | MVP label OCR. Pulls PyTorch, torchvision, OpenCV headless, NumPy, SciPy, scikit-image and other packages. Enable model acquisition only after permission; configure explicitly managed local model files. [PyPI](https://pypi.org/project/easyocr/1.7.2/) |
| PyTorch / torchvision | 2.10.0+cpu / 0.25.0+cpu | MVP label OCR. Match the versions and CPU build variant using the official PyTorch CPU index for these wheels only. Both matching CPython 3.12 Windows x64 CPU wheel entries were verified in the index. [Release pair](https://pytorch.org/get-started/previous-versions/) · [CPU index](https://download.pytorch.org/whl/cpu/) |
| OpenCV headless | 4.12.0.88 | MVP images. Windows x64 abi3 wheel, with NumPy >=2 and <2.3 on Python 3.12. [PyPI](https://pypi.org/project/opencv-python-headless/4.12.0.88/) |
| NumPy / scikit-image | 2.2.6 / 0.25.2 | Shared model runtime and OCR support. Both publish Python 3.12 Windows x64 wheels. scikit-image requires NumPy >=1.24. [NumPy](https://pypi.org/project/numpy/2.2.6/) · [scikit-image](https://pypi.org/project/scikit-image/0.25.2/) |
| TensorFlow / Keras | 2.21.0 / 3.13.2 | MVP freshness. TensorFlow publishes a Python 3.12 Windows x64 wheel and declares NumPy >=1.26, Keras >=3.12, h5py >=3.11 and <3.15 and protobuf >=6.31.1 and <8. Keras 3.13.2 supports Python >=3.11. Native Windows CPU path. [TensorFlow](https://pypi.org/project/tensorflow/2.21.0/) · [Keras](https://pypi.org/project/keras/3.13.2/) · [TensorFlow platform guidance](https://www.tensorflow.org/install/pip) |

### Conflict analysis and remaining checks

- **NumPy:** The OpenCV and TensorFlow ranges intersect at >=2 and <2.3. NumPy 2.2.6 sits in that intersection; torchvision declares NumPy without an extra range. A third-party wheel built only against NumPy 1.x can still fail to import. Verify PyTorch NumPy conversion, cv2, TensorFlow and OCR support packages in the same Python process after approval.
- **OpenCV:** EasyOCR already requires the headless distribution. Install only one cv2 provider. Installing opencv-python alongside it puts two distributions in the same cv2 namespace.
- **PyTorch:** torchvision 0.25.0 declares torch 2.10.0. Use matched CPU builds. A mismatch may resolve package names but fail at runtime. Keep the CPU wheel index separate from general PyPI resolution and record exact wheel URLs/hashes in the approved lock process. Disable CUDA for OCR.
- **TensorFlow/Keras:** Keras 3.13.2 satisfies TensorFlow 2.21.0's metadata. Select the TensorFlow backend before importing Keras. Avoid CUDA extras, standalone legacy keras packages and redundant OpenCV installs. Use one FastAPI process initially. Verify imports in both load orders, synthetic CPU tensor operations and .keras save/reload without external weights. Then, after separate weight approval, measure first and warm inference and peak RAM with the enabled models together. Check the Windows native runtime prerequisites published by TensorFlow if a DLL fails to load.
- **Optional tooling:** Add RapidFuzz, spaCy, pandas, scikit-learn similarity, ZXing, animations, advanced speech and authentication only when their phases justify them. Select and verify versions in those phases; they do not constrain the initial lock. Install browser test binaries separately only with approval.

## Exact scaffold sequence after approval

From the existing Git root. Review the three folders and the installation commands before approving downloads. The first scaffold milestone is React → Spring → FastAPI health plus clearly labeled guest upload fixtures. Keep MySQL and ML weights outside this slice.

1. **React:** Run the pinned generator with `npm.cmd create vite@8.0.0 frontend -- --template react`. Decline automatic dependency installation or dev server startup if offered. Review and pin the generated manifest to the foundation versions above. Remove unused template tooling entries together with their template-only configuration if they are outside the agreed scaffold. Add the Tailwind PostCSS integration, locale setup and a dev proxy for /api to local Spring on 8080. From frontend/, run `npm.cmd install` after approval to generate the first lock, then `npm.cmd run build` and `npm.cmd run dev`. Use `npm.cmd ci` on subsequent fresh checkouts.
2. **Spring Boot:** At Spring Initializr choose Maven, Java, Spring Boot 4.2.0, Jar, JDK 17, group com.foodwise, artifact foodwise-api and package com.foodwise. Select Spring Web, Validation and Actuator. Generate directly into backend/ by extracting the approved scaffold. Confirm mvnw, mvnw.cmd and .mvn/wrapper/ are present. Pin the official Maven 3.9.16 distribution and verified SHA-256 there. From backend/, run `.\mvnw.cmd --version`, `.\mvnw.cmd clean install`, `.\mvnw.cmd test` and `.\mvnw.cmd spring-boot:run`. Add springdoc and the agreed public health/upload adapters as the contract slice is implemented. [Spring Initializr](https://start.spring.io/)
3. **FastAPI:** In ai-service/, create main.py, requirements.txt and tests/ when implementation is authorized. Pin FastAPI, Uvicorn, Pydantic and python-multipart as above. Start with the health routes, DTOs and explicit upload fixture mode. From the root, use `.\.venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt` and `.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir ai-service --host 127.0.0.1 --port 8000`. Point Spring at that loopback URL. Run `.\.venv\Scripts\python.exe -m pip check` after installation.
4. **Verify and document:** Check both health routes, a valid fixture upload, unsupported media, and an unavailable FastAPI instance through the React → Spring workflow. Record exact resolved versions, commands, test results and known gaps in README and the progress tracker. Do not advance beyond approved scope.
