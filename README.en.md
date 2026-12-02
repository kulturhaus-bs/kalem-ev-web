# KALEM e.V. – Developer handbook

## Supabase event management

Open `/admin/` to manage events and images. Disable public sign-up, apply the migrations in order, deploy both Edge Functions and create the first administrator in Supabase. Run `node scripts/import-events.mjs` for a dry run before importing. Activate `KALEM_CMS_PRIMARY` after verifying the imported records. The [deployment handbook](docs/SUPABASE.md) includes the exact commands, permissions, backup and recovery steps.

[Deutsch](README.md) · [English](README.en.md) · [Türkçe](README.tr.md)

## 1. From your first clone to a local preview

The site consists of static HTML pages. You edit text and images in the repository. Node.js builds the pages into a directory called `dist`. The local server displays the contents of that directory. Install Git and Node.js 22 (at least 22.12) with npm. Open PowerShell or a terminal and run each command in order.

```sh
git clone https://github.com/kulturhaus-bs/kalem-ev-web.git
cd kalem-ev-web
git status
node --version
npm ci
npm run build
npm start
```

Open http://127.0.0.1:8080/ in your browser. Press Ctrl+C to stop the preview. If you already have a checkout, start with `git status` in its directory. `npm ci` installs the versions recorded in the lockfile. Rebuild after every change, including CSS changes. You can build in a second terminal while the server is running.

## 2. Find the right source file
| Change | Where to start |
| --- | --- |
| Address, phone, email, WhatsApp, Instagram, map link, main menu, domain | `src/data/site.json` |
| Association history, activities, projects, partners | `src/data/{about,activities,projects,partners}.json` |
| Donation account, PayPal | `src/data/donations.json` |
| Homepage, page composition, event details, sitemap | `scripts/build.mjs` |
| Header, footer, social previews, page titles | `scripts/layout.mjs` |
| Colours, typography, spacing, mobile layout, printing | `src/assets/site.css` |
| Menu, search, filters, photo viewer, sharing | `src/assets/site.mjs` |
| Statutes, legal notice, privacy policy | `src/content/` |

## 3. Add, update or archive an event

1. Copy `docs/templates/veranstaltung.json` into `src/data/events/`. Name the copy something like `kulturabend-2027.json`. Open it in your editor. JSON uses double quotes and has no comma after the last field.

2. Set a unique `id`, stable `slug`, `title`, `description`, `startDate` (YYYY-MM-DD) and `category`. See `scripts/events.mjs` for accepted categories and statuses. The slug and year determine the public address. Update an event in its existing file. Preserve the old address with a redirect if the URL changes.

3. Add time (HH:MM), venue, image, registration URL and deadline as needed. For a retrospective add `report` and `gallery`. The build groups events using Berlin time. Check the listing, detail page, archive and calendar download where applicable. Open invitations with `directLink` directly. They are excluded from navigation, listings and the sitemap.

## 4. Images, galleries and partners

Put an approved original in `images/`. Use the exact path including letter case. The build uses `buildingPhoto` to select the first building photo. The logo is `images/logo.png` and the favicon is `images/favicon.png`. Sharp generates web variants from the referenced originals. Check the subject remains recognisable on a phone.

Use `docs/templates/projekt.json` as a model for a new project list entry. The order of `images` controls the gallery order. For events keep `galleryAlt` and `galleryCaptions` aligned with `gallery`. Maintain partner logos and websites in the partner record. Preserve `eventOnly` and the associated event IDs for invitation-specific partners.

## 5. Donations and membership

To update donation details, verify the recipient, IBAN, BIC, bank and PayPal URL in `donations.json`. The homepage and donations page use the same component in `scripts/membership.mjs`. After building, compare both pages with the confirmed bank details character by character and verify the PayPal recipient before payment.

The printable form is built in `scripts/membership.mjs`. The original Word file lives in `src/downloads/`. The online form runs separately in Google Apps Script. Copy `services/mitgliedschaft/Code.gs` and `Form.html` into the association's script project. To update it, use Manage deployments to deploy a new version of the same web app. Put its public URL ending in `/exec` in `site.json` as `membershipEndpoint`. An empty value hides the online button.

Test with a second email address you control. Open the link signed out of Google, verify the code, submit the form and inspect the PDF in both inboxes. The typed name records a simple electronic signature. The SEPA option requests a mandate. Manage sending permissions in the association's account. See the [form service guide](services/mitgliedschaft/README.md).

## 6. Translations and new pages

German uses the existing addresses. English starts at `/en/` and Turkish at `/tr/`. The language picker opens the current page in the selected language. Images, downloads, payment URLs and external services are shared. Edit the German source first and build. If translations are missing, `dist/missing-translations.json` lists the exact keys. Add both values for each key in `src/data/translations.json` and rebuild.

```json
"Mitglied werden": {
  "en": "Become a member",
  "tr": "Üye olun"
}
```

The example is one entry inside the existing JSON object. Preserve names and banking details exactly. To add a page type, add a `page(...)` call in `scripts/build.mjs`, set a title and description and link it from the relevant page. Test dynamic controls in `site.mjs` in each language. When updating statutes, check section IDs and cross-references. Have specialist translations reviewed before release.

## 7. Test, publish and reverse a change

```sh
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Lint checks JavaScript syntax. Static tests read the latest build. Playwright opens a real browser to check mobile navigation, filters and accessibility, among other things. Also inspect changed views using the keyboard in all three languages. For a date-dependent case in PowerShell, set e.g. `$env:KALEM_BUILD_DATE='2027-02-20T12:00:00+01:00'` before building. Clear it afterwards with `Remove-Item Env:KALEM_BUILD_DATE`.

Create a branch when starting a change. After testing, inspect the changes with `git diff`. The example stages only the specified file. Explicitly add any other files you edited.

```sh
git switch -c update/contact
git diff
git add src/data/site.json
git diff --staged
git commit -m "Update contact details"
git push -u origin HEAD
```

Open a pull request targeting `main` on GitHub and inspect the checks under Actions. Merging to `main` triggers deployment. Settings → Pages must use GitHub Actions. The workflow in `.github/workflows/static.yml` also builds daily and on manual runs. After deployment open the changed live URL. To undo a published change, use `git revert <commit>` on a new branch, test and open a pull request.

## 8. Troubleshoot and maintain this handbook

- **Seeing an old page?** Rebuild in the correct checkout, verify the local URL and refresh. For the live site, check the last successful deployment and its commit.

- **Missing image or invalid JSON?** Read the first terminal error. Check paths, letter case, commas and quotation marks. Compare unfamiliar fields with an existing event of the same type.

- **Registration closed?** Check event start, end, status, deadline and the last build time. **Google returns an error for the membership form?** The deployed version must include `doGet` and an HTML file named `Form`. Test signed out.

- **Changing a maintenance procedure?** Update the corresponding sections in all three README files in the same pull request. Keep examples, commands and expected results aligned. For new features update the tests and [changelog](docs/CHANGELOG.md). Further project notes: [content guide](docs/CONTENT-GUIDE.md), [architecture](docs/ARCHITECTURE.md), [open items](docs/TODO.md), [test report](docs/TEST-REPORT.md).

## 9. Three common changes, step by step

**Add a menu item.** Open `src/data/site.json`. Each item in `navigation` is a pair containing an internal path and its visible label. For example, insert `["/projekte/", "Projekte"]` at the desired position. The target page must already exist. Add the label to the translation catalogue if needed. Check the link in the desktop menu, in the expanded mobile menu and using the Tab key. Footer links are maintained separately in `scripts/layout.mjs`.

**Change the homepage layout.** Search the build script for `page('/'`. The sequence of sections there determines their reading order. Edit a section and check its heading in context. To change shared colours and spacing, edit variables in the `:root` block in `site.css`. For changes limited to the opening section use the existing `.hero` and `.hero-grid` classes. Check widths of at least 320 and 1440 pixels and inspect wrapping in Turkish.

**Add a gallery to a past event.** Put the photos under `images/`. In the existing event record, add for example `"gallery": ["images/kulturabend/gruppenfoto.jpg"]` and `"galleryAlt": ["Teilnehmende am gemeinsamen Tisch"]`. Replace the sample path with your actual image. Rebuild, open a photo, move to the next one with the arrow keys and press Escape to close. Focus should return to the image you opened.
