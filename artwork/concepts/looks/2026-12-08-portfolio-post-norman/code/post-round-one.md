---
layout: post
title: how to build your own portfolio website
date: 2026-12-07 12:00:00
description: One project shown twice, as a CV line and as a picture, and a short path to a website of your own with a free AI agent and GitHub Pages.
tags: design portfolio gen-ai mentorship career
categories: guides
related_posts: false
blog_nav_pool: personal
blog_nav_track: research
blog_nav_stage: 5
blog_nav_next:
  - /blog/2026/website-redesign-ai-agent/
permalink: /blog/2026/build-your-portfolio-website/
og_image: /assets/img/share/build-your-portfolio-website-1200x630.jpg
og_image_alt: The title how to build your own portfolio website under Sirui Tao's name, above one project shown twice, as a citation on a CV and as a picture on a website
og_image_width: 1200
og_image_height: 630
heuristics_preview: true
---

Here is one of my projects, twice. On the left is how my CV shows it. On the right is how my website shows it.

<figure class="pg-two-ways reading-wide">
  <div class="pg-two-ways-cv">
    <p class="pg-label">On my CV</p>
    <div class="pg-cv-sheet">
      <span class="pg-cv-rule" aria-hidden="true"></span>
      <span class="pg-cv-rule is-short" aria-hidden="true"></span>
      <p class="pg-cv-entry">Tao, S., Liang, I., Peng, C., Wang, Z., Palani, S., and Dow, S. P. 2025. DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design. <em>CHI 2025</em>.</p>
      <span class="pg-cv-rule" aria-hidden="true"></span>
      <span class="pg-cv-rule is-short" aria-hidden="true"></span>
    </div>
  </div>
  <div class="pg-two-ways-site">
    <p class="pg-label">On my website</p>
    <a class="pg-mini-browser" href="{{ '/projects/designweaver/' | relative_url }}">
      <span class="pg-mini-bar" aria-hidden="true"><span></span><span></span><span></span><span class="pg-mini-address">dylantao.github.io/projects/designweaver</span></span>
      <img src="{{ '/assets/img/publication_preview/designweaver.png' | relative_url }}" width="2294" height="1298" loading="eager" alt="DesignWeaver at a glance: a design specification document feeds a tag-based prompt box, which fills an image gallery. The title reads Dimensional Scaffolding for Novices.">
    </a>
  </div>
</figure>

Read the left one and you learn that a paper exists, who wrote it, and where it appeared. Glance at the right one and you see what it does: a design brief feeds a box of prompt tags, which fills a gallery of product pictures to compare. You did not need to read the title.

That is the case for a portfolio website. A CV tells people what you did. A website shows them, and it shows them faster.

I keep making this case to the students I TA and to my research mentee. My mentor [Scott Klemmer](https://d.ucsd.edu/srk/) has a rule for advice you catch yourself repeating: write it up once, where people can find it without you and where your best version of it can keep improving. So here it is.

## Why a website

Scott once told me that for Cognitive Science students at UC San Diego, one of the biggest obstacles to a full-time job after graduation is simple: they do not have a proper portfolio. For a designer, that is often the first thing anyone asks to see.

It is not only jobs. A master's or Ph.D. committee reads your statement of purpose: a page of words about what you hope to do. A website shows what you have already done, and what you care about.

And it is easier to make one than it has ever been. An AI agent can do most of the typing now. You bring the work and the judgment.

There is a second reason, and it is the one I like more. Building a website is a design project in itself. You are the client, and everyone you send the link to is a user. You choose the type, the colors, the order, and, hardest of all, what to leave out. Then you watch it on someone else's phone and see what they actually notice. Nobody else's site will look like yours. Your individuality and creativity are part of the point.

Donald Schön called this reflection-in-action. You make a move, the material talks back, and you rethink the next move. A portfolio talks back a lot. Halfway through, you may notice that the project you most want to show does not exist yet. That is not the website failing. That is the website doing its job.

## How to build one

Four steps. The first three put a page online. The fourth is the one you keep coming back to.

Type the username you want, then step through to watch your page grow.

<figure class="pg-builder reading-wide" data-pg-builder>
  <div class="pg-builder-name">
    <label for="pg-username">Your GitHub username</label>
    <input id="pg-username" type="text" placeholder="your-username" maxlength="39" autocomplete="off" autocapitalize="off" spellcheck="false" data-pg-username>
    <p class="pg-builder-private">It stays in this page. Nothing is sent anywhere.</p>
  </div>
  <fieldset class="pg-builder-steps">
    <legend>Step</legend>
    <input type="radio" name="pg-step" id="pg-step-1" value="1" checked>
    <label for="pg-step-1"><span aria-hidden="true">1</span> An agent</label>
    <input type="radio" name="pg-step" id="pg-step-2" value="2">
    <label for="pg-step-2"><span aria-hidden="true">2</span> An account</label>
    <input type="radio" name="pg-step" id="pg-step-3" value="3">
    <label for="pg-step-3"><span aria-hidden="true">3</span> A first page</label>
    <input type="radio" name="pg-step" id="pg-step-4" value="4">
    <label for="pg-step-4"><span aria-hidden="true">4</span> A story</label>
  </fieldset>
  <div class="pg-window">
    <div class="pg-window-bar" aria-hidden="true">
      <span class="pg-window-dots"><span></span><span></span><span></span></span>
      <span class="pg-window-address">https://<b data-pg-user>your-username</b>.github.io</span>
    </div>
    <div class="pg-window-page">
      <div class="pg-page pg-page-1">
        <p class="pg-page-empty">No address yet. First, find a helper.</p>
      </div>
      <div class="pg-page pg-page-2">
        <p class="pg-page-empty">This address is yours. Nothing lives here yet.</p>
      </div>
      <div class="pg-page pg-page-3">
        <p class="pg-page-name" data-pg-user>your-username</p>
        <p class="pg-page-line">I design things that help people ____.</p>
      </div>
      <div class="pg-page pg-page-4">
        <div class="pg-page-head">
          <p class="pg-page-name" data-pg-user>your-username</p>
          <p class="pg-page-line">I design things that help people ____.</p>
        </div>
        <div class="pg-page-project">
          <svg class="pg-page-picture" viewBox="0 0 160 96" aria-hidden="true" focusable="false">
            <rect x="0" y="0" width="160" height="96" rx="6" />
            <circle cx="122" cy="28" r="12" />
            <path d="M0 96 L46 46 L78 74 L104 52 L160 96 Z" />
          </svg>
          <div class="pg-page-story">
            <p class="pg-page-title">Your best project</p>
            <p>What it lets someone do, in one line.</p>
            <p>The problem, what you tried, what you chose and why, and what happened.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="pg-builder-notes" aria-live="polite">
    <p class="pg-note pg-note-1"><strong>1. An agent.</strong> Nothing online yet. You find a helper that will walk you through the rest.</p>
    <p class="pg-note pg-note-2"><strong>2. An account.</strong> Your GitHub username becomes your address. The page is still empty.</p>
    <p class="pg-note pg-note-3"><strong>3. A first page.</strong> Your name and one line, live on the web for free.</p>
    <p class="pg-note pg-note-4"><strong>4. A story.</strong> One project, shown first with a picture, then told: what you chose and why.</p>
  </div>
  <div class="pg-builder-nav" data-pg-nav hidden>
    <button type="button" data-pg-prev>{% include icon.liquid name='arrow-left' %} Back</button>
    <button type="button" data-pg-next>Next {% include icon.liquid name='arrow-right' %}</button>
  </div>
</figure>

Under each step below is one message you can send your agent. Copy it, fill in the blanks, and let the agent lead you through the details.

### 1. Get an AI agent {#get-an-agent}

You do not need to pay to start. Any chat assistant can talk you through these steps. An agent that works on your laptop, such as Claude Code, Codex, Antigravity, or Copilot in VS Code, can also write and edit the files for you, which makes step four much faster. Your university may also give you one through your school account.

<div class="pg-offers">
  <p class="pg-offers-head">What students could get when I checked on December 7, 2026. Offers change often, so read the official page before you sign up.</p>
  <details>
    <summary><b>Gemini</b> · Google AI Pro free for a year</summary>
    <p>For eligible U.S. college students who are 18 or older. Redeem by December 31, 2026. It asks for a payment method and costs $19.99 a month after the year unless you cancel. <a href="https://gemini.google/students/">Official page</a></p>
  </details>
  <details>
    <summary><b>GitHub Copilot</b> · free for verified students</summary>
    <p>It comes with the <a href="https://github.com/education/students">GitHub Student Developer Pack</a>. <a href="https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students">Official page</a></p>
  </details>
  <details>
    <summary><b>Antigravity</b> · Google's coding agent, no charge</summary>
    <p>Its site lists it as available at no charge. <a href="https://antigravity.google/">Official page</a></p>
  </details>
  <details>
    <summary><b>ChatGPT</b> · the Free plan</summary>
    <p>The free ChatGPT Plus offer for U.S. students closed on October 31, 2026. The Free plan is still there. <a href="https://help.openai.com/en/articles/20001493-chatgpt-back-to-school-offer-for-students">Official page</a></p>
  </details>
  <details>
    <summary><b>Claude</b> · the Free plan, no student discount</summary>
    <p>The Free plan can guide you through this post. Claude Code, which edits the files on your laptop for you, starts with Pro at $20 a month, or $17 a month billed yearly. <a href="https://claude.com/pricing">Official page</a></p>
  </details>
</div>

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">Say to your agent</p>
  <div class="pg-prompt-text"><p>I want to build a personal portfolio website and publish it for free with GitHub Pages. I have not done this before. Go one step at a time, explain each step in plain words, and wait for me to say "done" before the next.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy</span></button>
</div>

### 2. Make a GitHub account {#make-a-github-account}

Sign up at [github.com](https://github.com/). Choose your username with care, because it becomes your address: <code>https://<span data-pg-user>your-username</span>.github.io</code>. You will put it on your CV, so pick one you would be happy to say out loud. If you are a student, apply for [GitHub Education](https://github.com/education/students) with your school email. It is free, and it adds GitHub Pro and Copilot.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">Say to your agent</p>
  <div class="pg-prompt-text"><p>Help me choose a GitHub username. It will become my web address, https://username.github.io, so I want something short that I would be happy to put on my CV. My name is ____.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy</span></button>
</div>

### 3. Put a first page online {#put-a-first-page-online}

GitHub Pages hosts a website for free, straight from a GitHub repository. GitHub's own tutorial, [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), is clear, and it is worth giving the same link to your agent so it knows exactly what you are trying to do.

The short version: make a public repository named <code><span data-pg-user>your-username</span>.github.io</code>, add a page called `index.md` or `index.html`, choose where it publishes from under Settings, then Pages, and wait up to ten minutes. Then open your own address. The first time feels great.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">Say to your agent</p>
  <div class="pg-prompt-text"><p>My GitHub username is <span data-pg-user>your-username</span>. Using GitHub's tutorial, https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site, help me make a public repository named <span data-pg-user>your-username</span>.github.io with one page: my name and one line about what I make. Then help me turn on GitHub Pages and check that https://<span data-pg-user>your-username</span>.github.io works.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy</span></button>
</div>

### 4. Tell your story, then keep revising {#tell-your-story}

Now imagine someone opening your link. They will not read it the way you wrote it, top to bottom. Most visitors give a page a few seconds. Some give it half a minute. A few, often the ones deciding, give it five minutes. Plan for all three.

<figure class="pg-depths reading-wide" data-pg-depths>
  <fieldset class="pg-depths-pick">
    <legend>A visitor who stays for</legend>
    <input type="radio" name="pg-depth" id="pg-depth-1" value="1" checked>
    <label for="pg-depth-1">5 seconds</label>
    <input type="radio" name="pg-depth" id="pg-depth-2" value="2">
    <label for="pg-depth-2">30 seconds</label>
    <input type="radio" name="pg-depth" id="pg-depth-3" value="3">
    <label for="pg-depth-3">5 minutes</label>
  </fieldset>
  <div class="pg-depths-view">
    <div class="pg-depths-page" aria-hidden="true">
      <div class="pg-zone pg-zone-1">
        <span class="pg-sk-dot"></span>
        <span class="pg-sk-lines"><span class="pg-sk-bar is-title"></span><span class="pg-sk-bar"></span></span>
        <span class="pg-sk-pic is-accent"></span>
      </div>
      <div class="pg-zone pg-zone-2">
        <span class="pg-sk-card"><span class="pg-sk-pic is-accent"></span><span class="pg-sk-bar"></span></span>
        <span class="pg-sk-card"><span class="pg-sk-pic"></span><span class="pg-sk-bar"></span></span>
        <span class="pg-sk-card"><span class="pg-sk-pic"></span><span class="pg-sk-bar"></span></span>
      </div>
      <div class="pg-zone pg-zone-3">
        <span class="pg-sk-pic is-accent is-wide"></span>
        <span class="pg-sk-text"><span class="pg-sk-bar is-title"></span><span class="pg-sk-bar"></span><span class="pg-sk-bar"></span><span class="pg-sk-bar is-short"></span></span>
        <span class="pg-sk-choices"><span class="pg-sk-choice"></span><span class="pg-sk-choice is-picked"></span><span class="pg-sk-choice"></span></span>
      </div>
    </div>
    <ol class="pg-depths-notes">
      <li class="pg-depth-note-1"><strong>5 seconds:</strong> who you are, what you make, and what you care about, in one line and one picture. Mine says I make AI tools that sharpen design judgment.</li>
      <li class="pg-depth-note-2"><strong>30 seconds:</strong> two or three projects, each with a picture and a line on what it lets someone do. Your best work, not all of it.</li>
      <li class="pg-depth-note-3"><strong>5 minutes:</strong> one project opened up: the problem, what you tried, what you chose and why, and what happened.</li>
    </ol>
  </div>
  <figcaption>One page, read three ways. Everyone gets the top. The careful reader decides at the bottom.</figcaption>
</figure>

Jakob Nielsen [makes the point about that last depth well](https://www.linkedin.com/posts/jakobnielsenphd_ux-designportfolio-careeradvice-share-7521466299072462848-Dt2u/): let people see the decisions behind a result, not only the result.

Then improve the site in small loops. The loop I used to [redesign this site with an AI coding agent]({{ '/blog/2026/website-redesign-ai-agent/' | relative_url }}) still works. Say what a rushed visitor should understand. Ask the agent for a plan before it writes code. Change one thing. Look at it on a laptop and on a phone. Remove what does not earn its place. Then write what you learned into a small markdown file of design rules, and give that file to your agent next time. Mine is in the resources below.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">Say to your agent</p>
  <div class="pg-prompt-text"><p>Read this guide first: {{ '/assets/guides/portfolio-website-agent-guide.md' | absolute_url }}. Then help me plan my homepage for three kinds of visit: what someone should take away in five seconds, in thirty seconds, and in five minutes. My best projects are ____ and ____. Ask me questions before you write any code.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy</span></button>
</div>

Use my website as a reference, not a costume. It started from [al-folio](https://github.com/alshedivat/al-folio), a free, open-source Jekyll theme for academic websites, and [its code is public](https://github.com/DylanTao/dylantao.github.io). Borrow structure and tricks freely, and credit where they came from. Keep the words, projects, pictures, and voice your own. Here is a quick test: put someone else's name on your homepage. If nothing looks wrong, it is not yours yet. (I borrowed that test from two design skills for coding agents, Hallmark and Taste Skill.)

<figure class="pg-checklist" data-pg-checklist>
  <figcaption>Before you close this tab</figcaption>
  <ul>
    <li><label><input type="checkbox" data-pg-check="agent"> <span>Open an agent and send it the first message above.</span></label></li>
    <li><label><input type="checkbox" data-pg-check="account"> <span>Make a GitHub account, and apply for GitHub Education if you are a student.</span></label></li>
    <li><label><input type="checkbox" data-pg-check="repo"> <span>Make a public repository named <code><span data-pg-user>your-username</span>.github.io</code>.</span></label></li>
    <li><label><input type="checkbox" data-pg-check="page"> <span>Add one page with your name and one line about what you make.</span></label></li>
    <li><label><input type="checkbox" data-pg-check="pages"> <span>Turn on Pages, wait a few minutes, and open your address.</span></label></li>
    <li><label><input type="checkbox" data-pg-check="friend"> <span>Send the link to one friend, and watch what they look at first.</span></label></li>
  </ul>
  <p class="pg-checklist-foot" data-pg-check-foot hidden><span data-pg-check-count>0 of 6 done.</span> Your ticks are kept in this browser only. <button type="button" data-pg-check-reset>Clear</button></p>
</figure>

## Resources for you and your agent

Everything here is a plain link or a plain markdown file, so you can read it yourself or paste it into your agent.

- **[The agent guide for this post]({{ '/assets/guides/portfolio-website-agent-guide.md' | relative_url }})**: the steps and advice above in one markdown file written for an AI agent.
- **[My website design heuristics]({{ '/WEBSITE_DESIGN_HEURISTICS.md' | relative_url }})**: the living file of design rules I use with agents on this site. You can preview it below.
- **[GitHub Pages documentation](https://docs.github.com/en/pages)** and **[al-folio](https://github.com/alshedivat/al-folio)**.

{% include heuristics_preview.liquid title='Preview my design heuristics' intro='The same living markdown file I give my own agents. Copy it, download it, or point your agent at the source.' id_prefix='portfolio-heuristics' %}

<details class="pg-more" markdown="1">
<summary>Design skills for coding agents, seven I read this month</summary>

They change every week, so look at what is new.

- [Hallmark](https://github.com/Nutlope/hallmark) by Together AI: one landing page per prompt, with a linter and a cold review.
- [Taste Skill](https://github.com/Leonxlnx/taste-skill) by Leonxlnx: design and copy rules for websites, with a checker.
- [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) by Next Level Builder: a searchable table from kind of product to style and rules.
- [Jakub Krehel's skills](https://github.com/jakubkrehel/skills): motion, polish, type, color, and accessibility for interfaces.
- [Diagram Design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery: clear diagrams drawn as SVG.
- [Scroll World](https://github.com/oso95/scroll-world) by cyw: scenes that move as you scroll.
- [Frontend Slides](https://github.com/zarazhangrui/frontend-slides) by zarazhangrui: slide decks made as web pages.

</details>

<details class="pg-more" markdown="1">
<summary>When you want things to move, five libraries</summary>

- [Three.js](https://github.com/mrdoob/three.js): 3D in the browser. The house on my homepage is built with it.
- [Rough.js](https://github.com/rough-stuff/rough): shapes and diagrams that look hand-drawn.
- [Lottie](https://github.com/airbnb/lottie-web): plays animations exported from After Effects.
- [HyperFrames](https://github.com/heygen-com/hyperframes) and [Remotion](https://github.com/remotion-dev/remotion): turn web pages into videos. Read Remotion's license first.

</details>

## What to read next

- [How to start doing research at UCSD]({{ '/blog/2026/how-to-start-doing-research-at-ucsd/' | relative_url }}), if your projects are research or you want them to be.
- [Research skills starter pack]({{ '/blog/2026/research-skills-starter-pack/' | relative_url }}), a self-study list for reading, scoping, and writing.
- [Science communication is kindness]({{ '/blog/2026/science-communication-is-kindness/' | relative_url }}), on explaining your work so people outside your field understand it.
- [What I learned redesigning my website with an AI coding agent]({{ '/blog/2026/website-redesign-ai-agent/' | relative_url }}), the longer story behind this site.

If this helps you build one, I would love to see it.

_First written on December 7, 2026, and rewritten on December 8. I will keep updating it as the tools and my advice change._

<script type="module" src="{{ '/assets/js/post-portfolio-guide.mjs' | relative_url | bust_file_cache }}"></script>
