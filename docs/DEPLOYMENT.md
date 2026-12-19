# Put FoodWise online

| Part | Where | Address |
|---|---|---|
| Website | GitHub Pages | https://charanaatukuri.github.io/FoodWise-AI/ |
| API (Spring) | Render, free | https://foodwise-api-charanaatukuri.onrender.com |
| AI service (Python) | Render, free | https://foodwise-ai-charanaatukuri.onrender.com |

If a name is already taken, Render adds letters to the address. Step 3 covers this.

## What works online

| Feature | Online |
|---|---|
| Scan a barcode or QR code with the camera or from a photo, then look up the product | Yes |
| Type or paste label text and get the result | Yes |
| My allergies, comparing packets, voice, English, Telugu and Hindi | Yes |
| **Read the words from a photo of a label** | **No** |

Label photo reading accepts only one exact Windows copy of Tesseract. Render runs Linux, so a label photo gives an error message online. For the same reason, the line about the analysis service says "Analysis service not connected", even when everything else works. To show label photo reading in the demo, run FoodWise on the Windows laptop as the [README](../README.md#run-locally) describes.

## Set it up once

Do the steps in this order. You need owner or admin access to the GitHub repository.

### 1. GitHub: turn on Pages, then merge

1. Open https://github.com/charanaatukuri/FoodWise-AI/settings/pages
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. There is nothing to save.
3. Open the pull request. Wait until all checks are green. The check "Online images start and work together" builds both Docker images and tries them.
4. Click **Merge pull request**, then **Confirm merge**.
5. Open the **Actions** tab and wait until **Website on GitHub Pages** is green. The website is now online, but it has no API yet.

### 2. Render: create both services

1. Open https://dashboard.render.com and sign in with GitHub.
2. Click **New**, then **Blueprint**.
3. Choose **charanaatukuri/FoodWise-AI**. If it is not in the list, give Render access to this repository on GitHub, then come back.
4. Type any blueprint name, such as `foodwise`. Keep the branch **main**.
5. Check that Render shows two web services, both on the **Free** plan. Click the button that deploys the blueprint.
6. Wait until both services say **Live**. The first build takes several minutes.

### 3. Check the addresses

1. In Render, open **foodwise-ai-charanaatukuri** and copy the address under its name. Do the same for **foodwise-api-charanaatukuri**.
2. Open the API address with `/api/health/live` at the end. It must show `"status":"up"`.
3. In the API service, open **Environment**. `FOODWISE_AI_URL` must be the address of the AI service, starting with `https://`. If it is empty or wrong, enter the address and save with a deploy.
4. If the API address is exactly https://foodwise-api-charanaatukuri.onrender.com, go to step 4. If it is different:
   1. Open https://github.com/charanaatukuri/FoodWise-AI/settings/variables/actions
   2. Click **New repository variable**. Name: `VITE_API_BASE_URL`. Value: the API address, with no slash at the end. Click **Add variable**.
   3. Open **Actions**, then **Website on GitHub Pages**, then **Run workflow**, and wait until it is green.

### 4. Try it

Open https://charanaatukuri.github.io/FoodWise-AI/ on a phone. Scan a barcode, then type some label text and analyze it.

## Before every demo

Render stops a free service after 15 minutes without visitors, and starting again takes about a minute. During that time FoodWise shows an error, because it does not wait that long.

1. Five minutes before the demo, open both addresses:
   - https://foodwise-ai-charanaatukuri.onrender.com/health/live
   - https://foodwise-api-charanaatukuri.onrender.com/api/health/live
2. Wait until both show `"status":"up"`.
3. Analyze one label on the website. Open the two addresses again if there is a break of more than 10 minutes.

Render gives 750 free hours a month for all services together. Two services that never sleep need about 1,440 hours, so do not use a tool that keeps them awake all month.

## If something goes wrong

| What you see | What to do |
|---|---|
| The **Website on GitHub Pages** deploy step fails | Do step 1.2, then use **Re-run all jobs** in Actions |
| The website opens, but every lookup and analysis fails | Open both addresses above and wait a minute. Then check step 3 |
| The API works in the browser, but not from the website | `FOODWISE_ALLOWED_ORIGIN` in Render must be exactly `https://charanaatukuri.github.io`, with no slash and no `/FoodWise-AI` |
| A service does not start | In Render, open the service, then **Logs** |

## Good to know

- Every push to main updates the website. Render rebuilds a service only when its own folder changes.
- There are no secrets in the files, and FoodWise needs none. It also needs no database online.
- Only https://charanaatukuri.github.io may call the API from a browser. This does not stop programs that are not browsers.
- Free Render services cannot receive private traffic, so the AI service has a public address. Anyone who finds it can call it.
- This setup is for the demo. The open security checks in the [README](../README.md#current-limits), such as limits on the number of requests, are not finished.

To build the website for Pages on your laptop:

```powershell
cd frontend
$env:VITE_API_BASE_URL = 'https://foodwise-api-charanaatukuri.onrender.com'
npm run build -- --mode pages
```
