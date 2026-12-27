# Sharing a family

## Private collaboration

The software checkout and family history should have separate Git histories. After reviewing every file you intend to share, you can create a private remote with the GitHub CLI. Replace YOUR_HANDLE first.

```sh
git -C family init -b main
git -C family add .
git -C family diff --cached --stat
# Inspect the staged content before continuing.
git -C family commit -m "Start our family archive"
gh repo create YOUR_HANDLE/family-archive --private --source=family --remote=origin --push
```

Anyone you invite can read the complete tracked archive, including old revisions. Documents can be tracked. The generated ignore file excludes the inbox, GEDCOM originals and import report. Check file sizes and back up excluded files separately. For a narrower audience use a reviewed edition with fresh history. Never change the private repo to public to share an edition.

Send an invited relative this prompt with the link to **your family repository**.

> Open the repository I shared, read OURFAMILY.md and AGENTS.md, and help me explore my branch. Ask what I remember. Show me the evidence for any conclusions. Put my corrections on a new branch, label my recollections as reported and show me the diff. Run validation from the OurFamily.md software checkout. Ask me before pushing or opening a pull request. Leave the final review to the family.

## Host an edition

From the software checkout, generate a fresh folder and inspect it. This is a one-way snapshot. Keep the private master separate.

```sh
npm run edition -- family edition
npm run validate -- edition
```

Only people explicitly marked deceased are eligible. The filter removes private records and records with hidden participants. It cannot redact information in prose, IDs, links, image metadata or file contents. For documents, inspect and redact copies first, list the selected media IDs in family.json under shareMedia, and run `npm run edition -- family new-edition --media`. Only reviewed files should ever reach the host. Keep the edition outside dist and web/public.

For a local test, set FAMILY_PASSWORD to a unique passphrase of at least 16 characters in your server environment. With Bash you can enter it without leaving it in command history.

```bash
read -rs -p "Family password: " FAMILY_PASSWORD
export FAMILY_PASSWORD
npm run host -- edition
```

Go to http://127.0.0.1:8820. The password is shared. Sessions expire after 24 hours or on restart. Restart after replacing an edition or rotating the password. The website reads the hosted snapshot at startup. Anyone with the password can copy all the records it displays.

For internet access, use a server with persistent storage and a TLS reverse proxy. Set PUBLIC_ORIGIN to the full HTTPS origin, for example `https://family.example.org`. Forward the original Host header to 127.0.0.1:8820. Serve at the origin root and disable proxy caching. Keep that port private. Never expose the local preview or serve the archive directory as static files. A static GitHub Pages site cannot run this server.

For Docker Compose, place the reviewed folder at ./edition, set FAMILY_PASSWORD and PUBLIC_ORIGIN as above, then run the following as the user who owns the edition.

```sh
mkdir -p edition/.inbox
export FAMILY_UID=$(id -u) FAMILY_GID=$(id -g)
docker compose up --build -d
```

The archive is mounted read-only except for the inbox. Keep the inbox backed up and move it separately when replacing an edition. Never commit passwords or API keys.

## Review contributions

```sh
npm run inbox -- edition
npm run accept -- edition PROPOSAL_ID family
```

Review the message before accepting it. The last argument is the destination archive. Use the same person IDs as the edition. If the edition runs elsewhere, securely copy the inbox back to your local edition first. Track which proposals you reviewed before replacing the remote inbox. Acceptance creates a private, reported note and marks the local proposal reviewed. Establish the facts before updating the tree or generating another edition. Set site.contributions to false in the edition's family.json to turn off submissions.

## Optional assistant

The server only enables chat when FAMILY_CHAT=1, OPENAI_API_KEY and OPENAI_MODEL are all set. Choose a [Responses API model](https://developers.openai.com/api/docs/quickstart) on your account. In Compose use FAMILY_OPENAI_KEY for the key. Use a dedicated project with spending alerts. Everyone with access shares your API bill. FAMILY_CHAT_LIMIT defaults to 30 requests per server process per hour. It resets on restart and does not cap dollars.

With consent, family Q&A sends the question, up to six recent messages and an excerpt of eligible records to OpenAI. It has limited context, cannot see document bytes, and may make mistakes. Review free text before enabling it. For optional [web search](https://developers.openai.com/api/docs/guides/tools-web-search), also set FAMILY_WEB=1 and choose a compatible model. Public search sends only the current question as user content. Keep private details out of queries. The assistant has no write access. Treat every suggested change as unverified.
