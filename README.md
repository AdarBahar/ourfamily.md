# OurFamily.md

**A family tree you own, with a record of how you know what you know.**

Your aunt remembers a crossing in 1948. A passenger list says 1950. A cousin has already searched the first 17 pages of a register. Keep both accounts, the original scan, and a note to start on page 18. The next person or AI agent can pick up there.

OurFamily.md turns a folder of ordinary files into a family website. Explore the tree, follow a life on the timeline, or trace a journey across the globe. Use any editor or file-capable agent. No account, database or API key required.

![The fictional Marin family in the tree view](docs/tree.png)

## Try the fictional family

Install [Node.js 24](https://nodejs.org/) and Git. Run these commands in a terminal.

```sh
git clone https://github.com/idogoldd/ourfamily.md.git
cd ourfamily.md
npm ci
npm run demo
```

Open [127.0.0.1:8820](http://127.0.0.1:8820). Click Rosa to explore her life. Stop the demo with Ctrl+C.

<p>
  <img src="docs/profile.png" width="31%" alt="Rosa’s life story">
  <img src="docs/timeline.png" width="31%" alt="The family timeline">
  <img src="docs/globe.png" width="31%" alt="The family's journey on a globe">
</p>

## Browse the evidence

Open **Sources** to browse files and citations in a grid or list. Files and Citations have separate tabs. On narrow screens, open Filters to change the sort order or narrow the results. Search by name, place, file name, translation or archive reference. Narrow by person, type or availability. Date order uses the earliest linked event year, with undated items last.

Open a record to read a translation, zoom an image, page through a PDF or follow a link back to a person. Select **Citations** to see the complete bibliography. The gallery reads the indexed files in `media/` and references in `sources/`. Loose files in `documents/` stay out of the viewer. Shared editions still require explicit media approval.

![The Sources gallery with fictional sample documents](docs/sources.png)

## Start your own

Run `npm start`. It creates an empty `family/` folder on first use and opens a local server. Refresh the page after edits. Your private archive lives outside the software's tracked files. Back up the entire folder, including original documents.

Open the checkout in Codex, Claude Code or another agent with file access. Attach or select the material you want it to use, then paste this.

> Read family/AGENTS.md and family/OURFAMILY.md. Migrate the family history I shared with you into family/. First tell me what you can actually access. Preserve the originals, spelling variants and sources. Keep competing explanations separate. Record what we searched, even unsuccessful attempts, and what to try next. Leave unknowns unknown. Run npm run validate, reconcile counts against the input, list anything left out and update OURFAMILY.md. Keep everything local. Ask me before sharing or contacting anyone.

If your agent cannot read an earlier chat, export it or paste the relevant parts. Check its data sharing settings before giving it private material. You can also edit the JSON by hand. The website is a viewer with a contribution inbox. The folder is where you edit the tree.

**Already have a GEDCOM?** Import into a fresh directory. The importer handles a subset of 5.5, 5.5.1 and 7.0. It saves the original and reports unmapped tags. Review relationship types, sources and media before relying on the import.

```sh
npm run import -- ../tree.ged imported
npm run validate -- imported
npm start -- imported
```

## What's in the folder?

| File or directory | What it holds |
| --- | --- |
| OURFAMILY.md | A hand-written introduction and a handoff for the next researcher |
| family.json | Title, starting person, view, interface language, color, contribution settings and media permissions |
| people, relationships | One JSON file per person or direct connection |
| events, places | Shared events, conflicting dates, local names and migration routes |
| sources, media, documents, notes | Citations, file descriptions, original bytes and family accounts |
| research | Questions, searches, readings, claims, tasks, organizations and external IDs |
| AGENTS.md, CLAUDE.md, guides, schema | Agent instructions, research methods, field definitions and a fictional example |

For an event with two participants, both profiles and the timeline use the same record. A place with coordinates also works on the globe. A claim can cite the exact page and crop of a document that supports or contradicts it. Review the [format](FORMAT.md), [JSON schemas](web/public/records.json) and [example research](test/study.json).

### Website language

Set `site.language` in the archive’s `family.json` to `"he"` for Hebrew (right to left), `"en"` for English (left to right), or `"auto"` for the default. Automatic mode follows the archive title. Before the title is available, it follows the browser language. Visitors can switch in the header, including on the password screen. Their choice takes priority and is saved in that browser for this site. Family names, accounts and documents stay in their original languages.

The Tree tab opens the ancestor fan. Use its layout menu to switch to the classic tree. Links to specific classic trees still open in that layout.

### Useful commands

Run from the software directory. Replace `family` with another archive path as needed.

```sh
npm run init -- practice --example
npm run find -- practice "Rosa"
npm run resume -- practice people:rosa
npm run schema -- claims
npm run validate -- family
npm run export -- family private-snapshot.json
```

A snapshot contains the private graph and research log. It omits document bytes and site settings. Use a full directory backup to restore everything. Validation checks structure and links. People still need to judge the evidence.

## Invite your family

- **For relatives who use Git**, put the family folder in its own private repository. Grant access only to people who may read its entire history. The folder includes instructions and a pull request template. [Collaboration guide](docs/sharing.md)
- **For everyone else**, make a reviewed edition and run its password-protected site. A relative can suggest a memory or correction. The owner decides what to accept. [Hosting guide](docs/sharing.md#host-an-edition)
- **For public sharing**, start from a fresh edition, inspect every field, and publish only the intended files in a new repository. A site password cannot protect public Git history.

```sh
npm run edition -- family edition
```

An edition excludes living and unknown-status people, private records, research logs, and by default all media. Review names, IDs, URLs and free text for personal details. This command stays on your computer.

Optional [family Q&A and web search](docs/sharing.md#optional-assistant) use your own OpenAI API key and incur API charges. Visitors can submit suggestions for review. The assistant cannot write to the tree. You can use all core features with AI switched off.

## Project

Early release. The archive loads into memory. See [limits and interoperability](FORMAT.md#file-map-and-retrieval) and [contributing](CONTRIBUTING.md). After updating the software run `npm ci` and `npm run build`.

[MIT](LICENSE) covers the software. You retain control of your family records. Check permission to redistribute material from archives. Third-party notices are [included](web/public/notices.txt).
