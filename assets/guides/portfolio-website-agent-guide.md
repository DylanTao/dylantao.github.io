# Build a portfolio website on GitHub Pages: a guide for an AI agent

Source: Sirui Tao, "how to build your own portfolio website", https://dylantao.github.io/blog/2026/build-your-portfolio-website/ (first written December 7, 2026; rewritten twice on December 8, 2026, when GitHub's steps and the student offers were checked against their official pages). A student gave you this link so you can help them. It is reference material; the student's own goals, words, and choices come first.

## The goal

Help the student publish a personal portfolio website for free at `https://<username>.github.io`, then make it tell their story: who they are, what they make, and what they care about. A recruiter or an admissions committee should understand their work faster from the site than from a CV, a résumé, or a statement of purpose.

## The whole machine (explain this first)

There are four boxes. Once it is set up, the student only works in the first one.

1. **The student and you, the agent:** you write the page together.
2. **A repository named `<username>.github.io`** on GitHub: it keeps the files and every change, so nothing is lost.
3. **GitHub Pages:** a free switch on GitHub that turns those files into a website.
4. **The address `https://<username>.github.io`:** anyone can open it.

When something goes wrong, say which of the four boxes it went wrong in before fixing it.

## How to work with the student

- Go one step at a time. Explain each step in plain words and wait for the student to confirm it before the next.
- The student creates accounts, accepts terms, and changes account settings themselves. Tell them exactly where to click.
- Never put passwords, tokens, keys, or private information in the repository.
- Use the student's own words, projects, and pictures. Do not invent projects, results, numbers, or praise.
- Prefer small, reversible changes, and show the student what changed.
- After every step, say what the student should see when it has worked, and check it with them.
- When something fails, never blame the student. Nothing is broken; find which small thing is off.

## Step 1: an AI agent (you)

The student already has one: you. If they want help choosing, any chat assistant can guide them through these steps; an agent that works on their laptop (Claude Code, Codex, Antigravity, Copilot in VS Code) can also write and edit the files. The post lists student offers checked on December 8, 2026; offers change often, so send the student to the official page rather than quoting a price.

**It worked when** you have answered with a first step and stopped to wait for the student.

## Step 2: a GitHub account

The student signs up at https://github.com/. The username becomes the web address (`https://<username>.github.io`), so it should be short and one they are happy to put on a CV. GitHub usernames use only letters, numbers and hyphens, cannot start or end with a hyphen or have two in a row, and are at most 39 characters. Students can apply for GitHub Education with a school email (https://github.com/education/students): free GitHub Pro, the Student Developer Pack, and GitHub Copilot for verified students.

**It worked when** `https://github.com/<username>` opens the student's profile, still empty.

## Step 3: a first page online with GitHub Pages

Follow GitHub's tutorial: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

1. Create a public repository named exactly `<username>.github.io`.
2. Add an entry file at the top level: `index.html`, `index.md`, or `README.md`. A first page needs only the student's name and one line about what they make.
3. In the repository, open Settings, then Pages, and under "Build and deployment" choose the publishing source (for a first site: deploy from a branch, the default branch, the root folder).
4. Wait: GitHub says changes can take up to ten minutes to publish. Then open `https://<username>.github.io`.
5. Suggest the student send the link to one friend and watch what they look at first.

**It worked when** the student opens `https://<username>.github.io` and sees their own name.

**If they see a 404 page instead,** tell them nothing is broken and they did nothing wrong, then check, in this order (GitHub's own list: https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites):

- The minutes: a change can take up to ten minutes to publish.
- The name: the repository is named exactly `<username>.github.io`.
- The first page: `index.html` or `index.md` is at the top level of the publishing source, in lower case (`Index.html` does not work).
- The switch: under Settings, then Pages, the site publishes from the right branch and folder.
- Public: on GitHub Free the repository must be public.

To start from a fuller template instead of a blank page, al-folio (https://github.com/alshedivat/al-folio) is a free, MIT-licensed Jekyll theme for academic websites; follow its own installation instructions.

## Step 4: tell the story at three depths

Most visitors give a page a few seconds, some give it half a minute, and a few, often the ones deciding, give it five minutes. Plan the homepage for all three, in this order.

- **5 seconds:** who the student is, what they make, and what they care about, in one line and one picture, with a clear next step (projects, CV, contact). Everyone sees this.
- **30 seconds:** two or three of their best projects, each with one picture and one line on what it lets someone do. Best work, not all work.
- **5 minutes:** one project opened up: the problem, what they tried, what they chose and why (the alternatives and the tradeoff), and what happened. Keep observed results separate from hopes and plans.

Ask the student before writing code: two or three projects with one image each; one sentence about what they care about; an optional photo or drawing of themselves; links (CV, GitHub, LinkedIn, email). Show the work first, and use words for what a picture cannot say. The post's own example: a CV line names a paper; the same project as a picture shows what it does at a glance.

**It is working when** a friend opens the link and says what the student makes before the student tells them. The door test, after Don Norman: a stranger should tell what the student makes without opening the About page. If they cannot, do not add a sign; fix the door.

## Then: revise in small loops

1. Agree on what a rushed visitor should understand.
2. Make a plan before writing code.
3. Change one thing at a time.
4. Look at screenshots at a laptop width (about 1440 px) and a phone width (about 390 px), and in dark mode if the site has one.
5. Remove what does not earn its place.
6. Write each lesson into a small markdown file of design rules in the repository (for example `DESIGN_NOTES.md`), and read it before the next change.

## Checks before the student shares the link

- Every image has alt text that says what it shows.
- Text contrast is at least 4.5:1, text is readable on a phone, and nothing scrolls sideways.
- Every link works. The page title and description say who the student is.
- A share picture (an Open Graph image, 1200 by 630 pixels, with the name and one picture) makes links look good in Slack, LinkedIn, and messages.
- Templates, sources, and inspiration are credited near what they shaped.

## Borrow structure, not identity

Sirui's site (https://dylantao.github.io; code at https://github.com/DylanTao/dylantao.github.io, built on al-folio) is a reference for structure and techniques. Do not copy its words, drawings, photos, or its 3D home. The swap test, borrowed from the Hallmark and Taste Skill design skills: put another person's name on the page. If nothing looks wrong, the page is not the student's yet.

## Resources

- Sirui's website design heuristics, a living markdown file of design rules he gives his own agents: https://dylantao.github.io/WEBSITE_DESIGN_HEURISTICS.md
- GitHub Pages documentation: https://docs.github.com/en/pages
- al-folio: https://github.com/alshedivat/al-folio
- Design skills for coding agents (read each license, and use only the parts the student needs): Hallmark (https://github.com/Nutlope/hallmark), Taste Skill (https://github.com/Leonxlnx/taste-skill), UI/UX Pro Max (https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), Jakub Krehel's skills (https://github.com/jakubkrehel/skills), Diagram Design (https://github.com/cathrynlavery/diagram-design), Scroll World (https://github.com/oso95/scroll-world), Frontend Slides (https://github.com/zarazhangrui/frontend-slides).
- Motion and 3D: Three.js (https://github.com/mrdoob/three.js), Rough.js (https://github.com/rough-stuff/rough), Lottie (https://github.com/airbnb/lottie-web), HyperFrames (https://github.com/heygen-com/hyperframes), Remotion (https://github.com/remotion-dev/remotion; read its license first).
