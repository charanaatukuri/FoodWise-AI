# FoodWise AI — Development progress

**Updated:** 11 December 2026  
**Stage:** Phase 1 documentation and inspection complete. Remaining setup awaits owner approval.

## Completed

- [x] Saved the [approved development plan](DEVELOPMENT_PLAN.md), including the proposed folder tree, architecture, scope, data, contracts, team assignments, phase gates and event schedule.
- [x] Started this tracker with decisions, checks, errors and pending work.
- [x] Inspected the existing workspace, Git history, tracking branch and remote.
- [x] Reviewed [AGENTS.md](../AGENTS.md), [PROJECT_REQUIREMENTS.md](../PROJECT_REQUIREMENTS.md) and [.gitignore](../.gitignore). Their tracked contents matched HEAD during inspection.
- [x] Checked installed tools and documented remaining dependencies and compatibility gates.
- [x] Documented GitHub connection options and proposed folders. The only new directory created was docs/.

## Workspace snapshot

| Check | Result |
|---|---|
| Workspace | C:\Users\jaswa\Documents\Jashu\FoodWise-AI is the existing Git root. |
| Starting Git state | Clean working tree. Local main tracks origin/main. Both local refs point to e9830f7, the existing initial commit. This is a local observation without fetching from GitHub. |
| Configured origin | https://github.com/charanaatukuri/FoodWise-AI.git for fetch and push. Remote ownership, access and live state were outside this check. |
| Tracked project files | AGENTS.md, PROJECT_REQUIREMENTS.md and .gitignore. |
| Current changes | Two untracked documentation files in docs/. No application scaffolds, manifests, migrations, commits, pushes, downloads or database writes. |
| Ignore rules | Existing rules cover .venv, Python caches, node_modules, dist, target, environment files and common trained weight formats. Spot checks confirmed .env.example can be tracked. Select dedicated raw dataset and artifact paths before adding corresponding exclusions. |

## Environment and compatibility checks

| Installation | Observed | Remaining check |
|---|---|---|
| Python and pip | Python 3.12.10 and pip 25.0.1 in the project .venv. | Reuse this interpreter. Check exact 64-bit Windows Python 3.12 wheels and shared NumPy constraints before choosing model packages. |
| Java | Temurin java and javac 17.0.20.1. | Use Java 17-compatible Spring Boot and matching springdoc. Confirm the chosen Maven distribution runs under this JDK via the wrapper after approval. |
| Node and npm | Node 26.13.0 and npm.cmd 11.12.1. | Node meets Vite 8's documented minimum. Review engine and peer ranges for the exact React, Vite, Tailwind and PWA versions together. |
| MySQL | MySQL80 running, client 8.0.46, localhost port 3306 reachable. | Check the server version and credentials through an approved authenticated connection to a dedicated FoodWise schema. Reuse the existing installation. |
| Git | 2.53.0.windows.2. | Confirm the intended remote and access with the owner before any remote change or push. GitHub's web UI and Git are sufficient. |
| Maven | Global mvn was not found on PATH. The backend wrapper has yet to be scaffolded. | Use the official checked-in wrapper only. Global Maven is unnecessary. |

No hard incompatibility was observed among the installed tools. The exact library combinations remain unverified because the manifests and lockfiles have yet to be created. Main risk areas are Vite plugin peer ranges, Spring Boot/springdoc alignment and Python native wheels, especially the PyTorch/torchvision pair and the NumPy ranges shared by OpenCV and TensorFlow. Select stable versions from publisher metadata first. Then, with download permission, verify dependency resolution, builds and small CPU inference jobs. Benchmark cold startup, RAM and warm latency with both ML stacks before choosing eager or lazy initialization. [Vite requirements](https://vite.dev/blog/announcing-vite8) · [Spring Boot requirements](https://docs.spring.io/spring-boot/system-requirements.html) · [springdoc compatibility](https://springdoc.org/faq.html) · [TensorFlow wheel requirements](https://www.tensorflow.org/install/pip) · [EasyOCR Windows setup](https://github.com/JaidedAI/EasyOCR)

### Dependencies pending approval

| When needed | Items |
|---|---|
| Foundation/basic app | Frontend scaffold and locked npm dependencies, official Spring Boot scaffold and Maven Wrapper distribution, Java dependencies, FastAPI/Uvicorn/Pydantic/multipart packages in the existing .venv, and test runners as the relevant layers are added. |
| OCR and nutrition | OpenCV headless, EasyOCR, compatible CPU PyTorch and torchvision, and separately authorized OCR weights. Start with rules and reviewed aliases. |
| Freshness | TensorFlow and compatible Keras, approved licensed training data, optional pretrained MobileNetV2 weights, and evaluated runtime artifact. CPU first. |
| Access and testing | PWA and QR libraries, actual target phones with Telugu and Hindi speech checks, an NTAG213 tag and compatible tag-writing app, and physical QR samples. Verify availability before purchasing anything. |
| Secondary scope | ZXing, spaCy, scikit-learn ranking, account and email integrations, inventory and reminders when the corresponding features justify them. |

## Phase 1 implementation checklist

The following items are planned. Continue after the project owner approves the next batch.

- [ ] Confirm hackathon rules covering prebuilt code, outside datasets, pretrained models and downloaded weights. Record allowed sources and applicable attribution.
- [ ] Confirm the team GitHub destination and access. Review the existing initial commit. Review the documentation diff before requesting approval for the next commit or any push.
- [ ] Review the proposed folder tree in the [development plan](DEVELOPMENT_PLAN.md#team-and-repository). Keep docs in the root docs/ folder and create each application directory only when its phase needs it. frontend/ is the UI, backend/ the public Java API, and ai-service/ the private Python analysis service. Keep training, data, SQL, shared tests and hardware guidance in their designated folders.
- [ ] Agree on the first mobile wireframes for language choice, assisted home, label capture and correction, and the quantity report. Include camera denial and manual entry.
- [ ] Agree on public Spring and private FastAPI contract examples for health, multipart upload, validation, unavailable services and localized results before parallel implementation.
- [ ] Establish a dedicated development schema and account plan and a separate test schema plan. Obtain permission before any database setup. Review incremental migrations with the backend owner.
- [ ] Resolve exact stable package releases against the installed runtimes. Record peer ranges, Python wheel availability and native constraints. Request separate approval before downloads.
- [ ] When scaffold work is authorized, generate the official wrapper and pin its Maven distribution/checksum. From backend/, verify .\mvnw.cmd --version, .\mvnw.cmd clean install and .\mvnw.cmd test. Document .\mvnw.cmd spring-boot:run. Use ./mvnw on Linux CI.
- [ ] When scaffold work is authorized, verify npm.cmd ci and the frontend build against a committed lockfile, and verify approved Python requirements using .\.venv\Scripts\python.exe.
- [ ] Draft README setup steps and placeholder-only environment examples when the real entry points and configuration names exist. Ask a second teammate to reproduce approved setup on Windows.
- [ ] Test Telugu and Hindi speech and visual fallback on target phones. Test a public HTTPS QR link and an NTAG213 NDEF URI link. Record device, browser, language, result and fallback.
- [ ] Before model downloads, review the shortlisted licences, class coverage, specimen grouping and event permissions. Agree on annotation instructions for real Indian food labels and independent test data.
- [ ] Record checks, errors and deferred items here. Review Phase 1 before starting Phase 2.

## Connecting the existing local repository to GitHub

A remote is a named URL for another copy of the repository. The current origin is already configured. If it is the intended team destination, keep it and confirm access on GitHub. If the team chooses a different new repository, the owner should create an empty GitHub repository without an initial README, licence or ignore file so it can accept the existing history.

From the current project directory, inspect Git first:

```powershell
git status -sb
git remote -v
git log -1 --oneline
```

Once the team has confirmed the new URL and authorized a local remote change, add it under a different name to keep the current origin available. Replace OWNER and REPOSITORY with the actual values:

```powershell
git remote add team https://github.com/OWNER/REPOSITORY.git
git remote -v
```

If the team explicitly chooses to replace origin, use `git remote set-url origin https://github.com/OWNER/REPOSITORY.git` instead. After separate push approval, the command for the new named remote is `git push -u team main`. For the confirmed origin, use `git push -u origin main`. The -u flag sets the upstream tracking association. Use short-lived feature branches and pull requests once the team is set up. If the new remote has its own commits, inspect its history before publishing. [GitHub remote management](https://docs.github.com/en/get-started/git-basics/managing-remote-repositories)

## Technical decisions, errors and test results

| Date | Check or decision | Result |
|---|---|---|
| 2026-12-11 | Development boundaries | Preserve the approved guest-first architecture, prioritize packaged-food analysis, and keep one FastAPI service. Current work is documentation and inspection only. |
| 2026-12-11 | Git baseline | Initial commit and origin already exist, superseding the earlier planning snapshot. Treat the existing history as the starting point. |
| 2026-12-11 | Python sandbox check | The Windows Store interpreter could not start in the sandbox. A read-only check outside it confirmed Python 3.12.10 and .venv pip 25.0.1. This required no environment repair. |
| 2026-12-11 | Read-only environment and ignore checks | Node/npm, Java, Git and the MySQL client responded. TCP 3306 responded. Representative ignored paths were excluded and the .env.example placeholder was eligible for tracking. |
| 2026-12-11 | Build, tests and database login | Application builds and tests await scaffolds and approved dependencies. MySQL login awaits dedicated credentials. Phone and model performance are unmeasured. |

**Next review:** Confirm whether the existing origin is the team destination and authorize the next Phase 1 batch. Begin with contracts, wireframes and exact dependency review. Keep all downloads, implementation, database changes and publishing pending their applicable approvals.
