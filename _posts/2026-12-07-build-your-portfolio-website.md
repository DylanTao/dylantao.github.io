---
layout: post
title: how to build your own portfolio website
date: 2026-12-07 12:00:00
description: Why a website shows what you do better than a résumé, and a short path to building your own with a free AI agent and GitHub Pages.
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

I keep giving the same advice to the students I TA and to my research mentee: build your own portfolio website. My mentor [Scott Klemmer](https://d.ucsd.edu/srk/) has a rule for this. If you find yourself repeating something a lot, write it up once as a blog post. Then people can find it on their own, and you have one place to keep your best advice as it changes.

So this is that post. It has three parts: why a website is worth it, how to build one with an AI agent, and a list of resources that both you and your agent can read.

## Why a website

Scott surveyed Cognitive Science students at UC San Diego about what keeps them from getting a job in tech after they graduate. One of the biggest blockers was that they did not have a proper portfolio. For anyone applying to design jobs, that is often the first thing a recruiter asks for. It is also much easier to make one now, because an AI agent can do most of the building with you.

A website also tells people what you do faster than a CV, a résumé, or a statement of purpose, which are mostly a bunch of words. A recruiter, or later a master's or Ph.D. committee, can see what you made, what it lets someone do, and what you care about.

<figure class="portfolio-two-ways">
  <div class="portfolio-two-ways-cv">
    <p class="portfolio-label">On a CV</p>
    <div class="portfolio-cv-sheet">
      <span class="portfolio-cv-rule" aria-hidden="true"></span>
      <span class="portfolio-cv-rule" aria-hidden="true"></span>
      <span class="portfolio-cv-rule is-short" aria-hidden="true"></span>
      <p class="portfolio-cv-entry">Tao, S., Liang, I., Peng, C., Wang, Z., Palani, S., and Dow, S. P. 2025. DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design. <em>CHI 2025</em>.</p>
      <span class="portfolio-cv-rule" aria-hidden="true"></span>
      <span class="portfolio-cv-rule" aria-hidden="true"></span>
      <span class="portfolio-cv-rule is-short" aria-hidden="true"></span>
    </div>
  </div>
  <div class="portfolio-two-ways-site">
    <p class="portfolio-label">On a website</p>
    <a href="{{ '/projects/designweaver/' | relative_url }}">
      <img src="{{ '/assets/img/publication_preview/designweaver.png' | relative_url }}" width="2294" height="1298" loading="lazy" alt="DesignWeaver at a glance: a design specification document feeds a tag-based prompt box, which fills an image gallery. The title reads Dimensional Scaffolding for Novices.">
    </a>
  </div>
  <figcaption>The same project twice. The citation tells you it exists. The picture shows what it does: a design brief feeds a prompt box of tags for design dimensions, which fills a gallery of product images to compare.</figcaption>
</figure>

That is visual storytelling: show the work first, and use words for what a picture cannot say.

I also like building a website as a project in itself. You are the client, and everyone you send the link to is a user. You make real design choices about type, color, layout, and what to leave out, and you see what works on someone else's screen. That is a good way to learn design. And the site can look like nobody else's: your individuality and creativity are part of the point.

Donald Schön calls this kind of learning reflection-in-action. You make a move, the material talks back, and you rethink the next move. A portfolio talks back a lot. Halfway through, you may notice that the project you most want to show does not exist yet, or that an opportunity you passed on is worth trying. That counts as progress too.

## How to build one

<ol class="portfolio-path">
  <li>
    <span aria-hidden="true">01</span>
    <strong><a href="#get-an-agent">Get an AI agent</a></strong>
    <p>Several have free plans or student offers.</p>
  </li>
  <li>
    <span aria-hidden="true">02</span>
    <strong><a href="#make-a-github-account">Make a GitHub account</a></strong>
    <p>Your username becomes your web address.</p>
  </li>
  <li>
    <span aria-hidden="true">03</span>
    <strong><a href="#put-a-first-page-online">Put a first page online</a></strong>
    <p>GitHub Pages hosts it for free.</p>
  </li>
  <li>
    <span aria-hidden="true">04</span>
    <strong><a href="#tell-your-story">Tell your story</a></strong>
    <p>Show the work, then keep revising.</p>
  </li>
</ol>

### 1. Get an AI agent {#get-an-agent}

You do not need to pay to start. This is what students could get when I checked on December 7, 2026. Offers change often, so read the official page before you sign up.

| Agent                                                                                                                            | What students get                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Gemini](https://gemini.google/students/)                                                                                        | Google AI Pro free for a year for eligible U.S. college students who are 18 or older. Redeem by December 31, 2026. It asks for a payment method and costs $19.99 a month after the year unless you cancel. |
| [Antigravity](https://antigravity.google/)                                                                                       | Google's coding agent, which its site lists as available at no charge.                                                                                                                                     |
| [ChatGPT](https://help.openai.com/en/articles/20001493-chatgpt-back-to-school-offer-for-students)                                | The free ChatGPT Plus offer for U.S. students closed on October 31, 2026. The Free plan is still there.                                                                                                    |
| [Claude](https://claude.com/pricing)                                                                                             | No student discount. The Free plan can guide you through this post. Claude Code, which edits the files on your laptop for you, starts with Pro at $20 a month, or $17 a month billed yearly.               |
| [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students) | Free for verified students, along with the [GitHub Student Developer Pack](https://github.com/education/students).                                                                                         |

Your university may also provide an assistant through your school account, so check that too.

Any of these can talk you through the steps below. An agent that works on your laptop, such as Claude Code, Codex, Antigravity, or Copilot in VS Code, can also write and edit the files for you, which makes the later steps much faster.

### 2. Make a GitHub account {#make-a-github-account}

Sign up at [github.com](https://github.com/) and choose your username with care: your site will live at `https://your-username.github.io`. If you are a student, apply for [GitHub Education](https://github.com/education/students) with your school email. It is free, and it adds GitHub Pro and Copilot.

### 3. Put a first page online {#put-a-first-page-online}

GitHub Pages hosts a website for free, straight from a GitHub repository. Follow GitHub's tutorial, [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), and give the same link to your agent, so it knows exactly what you are trying to do. The short version: make a public repository named `your-username.github.io`, add an `index.html` or `index.md`, choose where it publishes from under Settings, then Pages, and wait up to ten minutes. Then open your own address. The first time feels great.

Here is a prompt you can paste into your agent to start:

{: .portfolio-prompt}

```text
I want to build a personal portfolio website and publish it for free with GitHub Pages.
Here is GitHub's tutorial: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
Walk me through it one step at a time, and wait for me to confirm each step before the next.
About me: I study ____, and the projects I most want to show are ____.
When the first page is live, help me plan and improve the site with this guide:
{{ '/assets/guides/portfolio-website-agent-guide.md' | absolute_url }}
```

### 4. Tell your story, then keep revising {#tell-your-story}

People read a portfolio at three depths. Plan for all three.

<figure class="portfolio-depths">
  <ol>
    <li>
      <span class="portfolio-sketch is-glance" aria-hidden="true">
        <span class="portfolio-sketch-dot"></span>
        <span class="portfolio-sketch-bar is-title"></span>
        <span class="portfolio-sketch-bar"></span>
        <span class="portfolio-sketch-pic is-accent"></span>
      </span>
      <p><strong>30 seconds.</strong> Who you are, what you make, and what you care about: one sentence and one picture. Mine says I make AI tools that sharpen design judgment.</p>
    </li>
    <li>
      <span class="portfolio-sketch is-minutes" aria-hidden="true">
        <span class="portfolio-sketch-bar is-title"></span>
        <span class="portfolio-sketch-pic is-accent"></span>
        <span class="portfolio-sketch-pic"></span>
        <span class="portfolio-sketch-pic"></span>
        <span class="portfolio-sketch-bar"></span>
        <span class="portfolio-sketch-bar"></span>
        <span class="portfolio-sketch-bar"></span>
      </span>
      <p><strong>2 minutes.</strong> Two or three projects, each with a picture and a line on what it lets someone do. Show your best work, not all of it.</p>
    </li>
    <li>
      <span class="portfolio-sketch is-deep" aria-hidden="true">
        <span class="portfolio-sketch-pic is-accent"></span>
        <span class="portfolio-sketch-bar"></span>
        <span class="portfolio-sketch-bar is-short"></span>
        <span class="portfolio-sketch-choice"></span>
        <span class="portfolio-sketch-choice is-picked"></span>
      </span>
      <p><strong>10 minutes.</strong> One project opened up: the problem, what you tried, what you chose and why, and what happened.</p>
    </li>
  </ol>
  <figcaption>Three depths of reading. Everyone sees the first one, so make it count; the third is where a careful reader decides.</figcaption>
</figure>

Jakob Nielsen [makes the point about the third depth well](https://www.linkedin.com/posts/jakobnielsenphd_ux-designportfolio-careeradvice-share-7521466299072462848-Dt2u/): let people see the decisions behind a result, not only the result.

Then improve the site in small loops. The loop I used to [redesign this site with an AI coding agent]({{ '/blog/2026/website-redesign-ai-agent/' | relative_url }}) still works: say what a rushed visitor should understand, ask the agent for a plan before it writes code, change one thing, look at screenshots on a laptop and on a phone, and remove what does not earn its place. Then write what you learned into a small markdown file of design rules, and give that file to your agent next time.

Use my website as a reference, not a costume. It started from [al-folio](https://github.com/alshedivat/al-folio), a free, open-source Jekyll theme for academic websites, and [its code is public](https://github.com/DylanTao/dylantao.github.io). Borrow structure and tricks freely, and credit where they came from. Keep the words, projects, pictures, and voice your own. A quick test: put someone else's name on your homepage. If nothing looks wrong, it is not yours yet. (I borrowed that test from two design skills for coding agents, Hallmark and Taste Skill.)

## Resources for you and your agent

Everything here is a plain link or a plain markdown file, so you can read it yourself or paste it into your agent.

- **[The agent guide for this post]({{ '/assets/guides/portfolio-website-agent-guide.md' | relative_url }})**: the steps and advice above in one markdown file written for an AI agent.
- **[My website design heuristics]({{ '/WEBSITE_DESIGN_HEURISTICS.md' | relative_url }})**: the living file of design rules I use with agents on this site. You can preview it below.
- **[GitHub Pages documentation](https://docs.github.com/en/pages)** and **[al-folio](https://github.com/alshedivat/al-folio)**.

{% include heuristics_preview.liquid title='Preview my design heuristics' intro='The same living markdown file I give my own agents. Copy it, download it, or point your agent at the source.' id_prefix='portfolio-heuristics' %}

Design skills written for coding agents, which I read this month. They change every week, so look at what is new:

- [Hallmark](https://github.com/Nutlope/hallmark) by Together AI: one landing page per prompt, with a linter and a cold review.
- [Taste Skill](https://github.com/Leonxlnx/taste-skill) by Leonxlnx: design and copy rules for websites, with a checker.
- [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) by Next Level Builder: a searchable table from kind of product to style and rules.
- [Jakub Krehel's skills](https://github.com/jakubkrehel/skills): motion, polish, type, color, and accessibility for interfaces.
- [Diagram Design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery: clear diagrams drawn as SVG.
- [Scroll World](https://github.com/oso95/scroll-world) by cyw: scenes that move as you scroll.
- [Frontend Slides](https://github.com/zarazhangrui/frontend-slides) by zarazhangrui: slide decks made as web pages.

When you want things to move:

- [Three.js](https://github.com/mrdoob/three.js): 3D in the browser. The house on my homepage is built with it.
- [Rough.js](https://github.com/rough-stuff/rough): shapes and diagrams that look hand-drawn.
- [Lottie](https://github.com/airbnb/lottie-web): plays animations exported from After Effects.
- [HyperFrames](https://github.com/heygen-com/hyperframes) and [Remotion](https://github.com/remotion-dev/remotion): turn web pages into videos. Read Remotion's license first.

## What to read next

- [How to start doing research at UCSD]({{ '/blog/2026/how-to-start-doing-research-at-ucsd/' | relative_url }}), if your projects are research or you want them to be.
- [Research skills starter pack]({{ '/blog/2026/research-skills-starter-pack/' | relative_url }}), a self-study list for reading, scoping, and writing.
- [Science communication is kindness]({{ '/blog/2026/science-communication-is-kindness/' | relative_url }}), on explaining your work so people outside your field understand it.
- [What I learned redesigning my website with an AI coding agent]({{ '/blog/2026/website-redesign-ai-agent/' | relative_url }}), the longer story behind this site.

If this helps you build one, I would love to see it.

_First written on December 7, 2026. I will keep updating it as the tools and my advice change._
