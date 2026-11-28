# Putting the platform on Cloudflare Pages (free)

You get a `https://<project>.pages.dev` address that redeploys whenever you push to GitHub.
Dashboard menu names change now and then; look for the closest match.

## Before you start
* **Make the GitHub repository private.** It holds your study PDFs and every exam answer.
* Commit and push the Cloudflare files (`functions/`, `cloud/`, `lib/routes.js` and the other changes).

## 1. Create the database
Cloudflare dashboard, **Storage & Databases > D1**, **Create database**, name it `eisa`.

## 2. Create the Pages project
**Workers & Pages > Create > Pages > Connect to Git**, pick the repository, then:

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | *(leave empty)* |
| Build output directory | `public` |

Make sure it is a **Pages** project, not a Worker. If the screen asks for a **Deploy command**
(`npx wrangler deploy`), you are in the Worker flow: do not deploy. Go back and look for the **Pages** tab or link.

## 3. Connect the database and Node support
In the project's **Settings**, for the **Production** environment:

* **Bindings > Add > D1 database**: variable name `DB` (exactly), database `eisa`.
* **Runtime > Compatibility flags**: add `nodejs_compat`. Set the compatibility date to today or recent.

Then **Deployments > Retry deployment** so the settings take effect.

## 4. Create your admin login
On your PC, in the project folder:

```powershell
node scripts/cloud-admin.js qhawe "Your Name" "AStrongPassword"
```

Open the new file `cloud-admin.sql`. In Cloudflare, open the `eisa` database, **Console**, and run the two
statements one at a time. Delete `cloud-admin.sql` afterwards.

## 5. Add your friend
Open your `.pages.dev` address, sign in, go to **Admin > Logins** and add a **learner**.
Accounts and progress on your PC are separate and are not copied.

## 6. Check it before your friend uses it
1. Sign in as the learner (not admin) and finish a lesson.
2. Take a topic test or practice paper and submit it.
3. Sign in as admin and open the learner: you should see the result.
4. In the project, **Deployments > Retry deployment**, then check the progress is still there.

If something fails, the project's **Functions logs** show the reason. "Exceeded CPU time" (error 1102)
means the free plan's 10 ms limit was hit.

## Later changes
Push to GitHub and Cloudflare redeploys. If you **add or remove** content or sound files, first run
`node tools/build-cloud.js` and commit what it updates. Avoid deploying while a test is being written.

## What was and was not tested
The Cloudflare code passed the full end-to-end test on a PC, with SQLite standing in for D1
(`node tools/cloud-local.js`). It has **not** been built or run on Cloudflare itself, so the build step and
the 10 ms limit are unproven until your first deployment.
