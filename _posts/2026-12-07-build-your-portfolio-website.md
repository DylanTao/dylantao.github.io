---
layout: post
title: how to build your own portfolio website
date: 2026-12-07 12:00:00
description: A CV tells people what you did. A website shows them. A short path to one of your own, with a free AI agent and GitHub Pages.
tags: design portfolio gen-ai mentorship career
categories: guides
related_posts: false
sidenotes: true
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

I say this a lot, to the students I TA and to my research mentee. My mentor [Scott Klemmer](https://d.ucsd.edu/srk/) has a rule for advice you catch yourself repeating: write it up once, where people can find it without you and where your best version of it can keep improving.[^klemmer] So this is that write-up, and it starts with the proof.

Here is one of my projects, twice.

<figure class="pg-two-ways reading-full">
  <div class="pg-two-ways-panel">
    <p class="pg-label" id="pg-cv-label">On my CV</p>
    <div class="pg-cv-sheet" role="group" aria-labelledby="pg-cv-label">
      <p class="pg-cv-heading">Publications</p>
      <div class="pg-cv-entry is-neighbour">
        <span class="pg-cv-year">2026</span>
        <p><span class="pg-cv-key">W1</span> What Happened and Why? Trace-Guided Micro-Episodes with Elicited User Explanations for Product Iteration. <b>Sirui Tao</b>, William P. McCarthy, Steven P. Dow. <i>Conference on Human Factors in Computing Systems 2026 (Position paper for "Herding CATs: Making Sense of Creative Activity Traces" workshop).</i></p>
      </div>
      <div class="pg-cv-entry is-focus">
        <span class="pg-cv-year">2025</span>
        <p><span class="pg-cv-key">P4</span> DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design. <b>Sirui Tao</b>, Ivan Liang, Cindy Peng, Zhiqing Wang, Srishti Palani, and Steven P. Dow. <i>Conference on Human Factors in Computing Systems 2025.</i></p>
      </div>
      <div class="pg-cv-entry is-neighbour">
        <span class="pg-cv-year">2025</span>
        <p><span class="pg-cv-key">P3</span> HotSpot: Signed Distance Function Optimization with an Asymptotically Sufficient Condition. Zimo Wang, Cheng Wang, Taiki Yoshino, <b>Sirui Tao</b>, Ziyang Fu, and Tzu-Mao Li. <i>Conference on Computer Vision and Pattern Recognition 2025 (Highlight).</i></p>
      </div>
      <div class="pg-cv-entry is-neighbour">
        <span class="pg-cv-year">2023</span>
        <p><span class="pg-cv-key">P2</span> Physion++: Evaluating Physical Scene Understanding with Objects Consisting of Different Physical Attributes in Humans and Machines. Hsiao-Yu Tung, Mingyu Ding, Zhenfang Chen, <b>Sirui Tao</b>, Vedang Lad, Daniel Bear, Chuang Gan, Josh Tenenbaum, Daniel Yamins, Judith Fan, and Kevin Smith. <i>Proceedings of the Annual Meeting of the Cognitive Science Society 2023 (Poster with abstract).</i></p>
      </div>
      <div class="pg-cv-entry is-neighbour">
        <span class="pg-cv-year">2021</span>
        <p><span class="pg-cv-key">P1</span> Physion: Evaluating Physical Prediction from Vision in Humans and Machines. Daniel Bear, Elias Wang, Damian Mrowca, Felix Binder, Hsiao-Yu Tung, Pramod RT, Cameron Holdaway, <b>Sirui Tao</b>, Kevin Smith, Fan-Yun Sun, Fei-Fei Li, Nancy Kanwisher, Josh Tenenbaum, Dan Yamins, and Judith Fan. <i>Advances in Neural Information Processing Systems 2021 (NeurIPS Datasets &amp; Benchmarks Track).</i></p>
      </div>
    </div>
  </div>
  <div class="pg-two-ways-panel">
    <p class="pg-label">On my website</p>
    <a class="pg-browser pg-browser-link pg-site" href="{{ '/projects/designweaver/' | relative_url }}">
      <span class="pg-browser-bar" aria-hidden="true"><span class="pg-browser-dots"><span></span><span></span><span></span></span><span class="pg-browser-address">dylantao.github.io/projects/designweaver</span></span>
      <span class="pg-site-head"><span class="pg-site-title">DesignWeaver</span> <span class="pg-site-kicker">CHI 2025 · First author</span></span>
      <span class="pg-site-picture">{% include figures/designweaver-teaser.svg id="pg-dw" %}</span>
    </a>
  </div>
  <figcaption><b>Figure 1.</b> The same project. On the left you learn that a paper exists. On the right you see what the tool does.</figcaption>
</figure>

Read the left one and you learn that a paper exists, who wrote it, and where it appeared. Glance at the right one and you see what it does: a design brief feeds a box of prompt tags, which fills a gallery of product pictures to compare. You did not need to read the title.

Try this with a picture from your own project. Cover the title and give a friend five seconds to look. Ask, “What could you do with this?” If they can name the parts but miss how they fit together, you know where to start drawing.

Here’s how to put that picture on a site of your own in four steps with a free AI agent.

## Why a website

Scott once told me that for Cognitive Science students at UC San Diego, one of the biggest obstacles to a full-time job after graduation is simple: they do not have a proper portfolio. For a designer, that is often the first thing anyone asks to see.

It is not only jobs. A master's or Ph.D. committee reads your statement of purpose, a page of words about what you hope to do. A website shows what you have already done, and what you care about.

It used to take code, hosting and patience. Now an AI agent can do most of the typing. You bring the work and the judgment.

There is a second reason, and it is the one I like more. Building a website is a design project in itself. You are the designer and the client at once, and everyone you send the link to is a user. You choose the type, the colors, the order, and, hardest of all, what to leave out. Then you watch it on someone else's phone and see what they actually notice. Nobody else's site will look like yours, and that is part of the point.

Donald Schön called this reflection-in-action.[^schon] You make a move, the material talks back, and you rethink the next move. A portfolio talks back a lot. Halfway through, you may notice that the project you most want to show does not exist yet. That is not the website failing. That is the website doing its job.

## How it works

Before the steps, the three names you will keep hearing.<span data-pg-name-ask hidden> Type the username you would like, and the picture fills in.</span>

<figure class="pg-machine reading-full" data-pg-machine>
  <div class="pg-name" data-pg-name hidden>
    <label for="pg-username">A GitHub username</label>
    <input id="pg-username" type="text" placeholder="your-username" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="pg-name-help pg-name-private" data-pg-username>
    <p class="pg-name-help" id="pg-name-help" aria-live="polite" data-pg-name-help>Letters, numbers and single hyphens, up to 39.</p>
    <p class="pg-name-private" id="pg-name-private">It stays in this page. Nothing is sent anywhere.</p>
  </div>
  <ol class="pg-stations">
    <li class="pg-station">
      <svg class="pg-draw" viewBox="0 0 64 48" aria-hidden="true" focusable="false"><rect x="4" y="6" width="32" height="20" rx="6"/><path d="M12 26v7l7-7"/><path d="M11 14h18M11 19h11"/><rect x="26" y="20" width="34" height="18" rx="6" class="is-soft"/><path d="M52 38v6l-6-6" class="is-soft"/><path d="M33 27h19M33 32h12" class="is-soft"/></svg>
      <p class="pg-station-name">You and an agent</p>
      <p class="pg-station-value">signed in as <b data-pg-user-raw>your-username</b></p>
      <p class="pg-station-job">write the page</p>
    </li>
    <li class="pg-station">
      <svg class="pg-draw" viewBox="0 0 64 48" aria-hidden="true" focusable="false"><path d="M6 10h16l4 5h32v27H6z"/><path d="M14 26h14M14 32h20"/><circle cx="47" cy="24" r="2.2"/><circle cx="47" cy="35" r="2.2"/><path d="M47 26.5v6"/></svg>
      <p class="pg-station-name">A repository</p>
      <p class="pg-station-value"><code class="pg-unit"><span data-pg-user>your-username</span>.github.io</code></p>
      <p class="pg-station-job">keeps your files and every change</p>
    </li>
    <li class="pg-station">
      <svg class="pg-draw" viewBox="0 0 64 48" aria-hidden="true" focusable="false"><rect x="6" y="8" width="20" height="30" rx="3"/><path d="M11 16h10M11 21h10M11 26h6"/><path d="M30 23h8m-3-3 3 3-3 3"/><rect x="42" y="17" width="18" height="11" rx="5.5" class="is-accent-line"/><circle cx="54.5" cy="22.5" r="3.2" class="is-accent"/></svg>
      <p class="pg-station-name">GitHub Pages</p>
      <p class="pg-station-value">publishes <code class="pg-unit"><span data-pg-user>your-username</span>.github.io</code></p>
      <p class="pg-station-job">turns the files into a website, free</p>
    </li>
    <li class="pg-station">
      <svg class="pg-draw" viewBox="0 0 64 48" aria-hidden="true" focusable="false"><rect x="4" y="6" width="56" height="36" rx="5"/><path d="M4 15h56"/><circle cx="10" cy="10.5" r="1.3"/><circle cx="15" cy="10.5" r="1.3"/><path d="M12 25h20M12 31h13"/><circle cx="47" cy="29" r="7"/><path d="M40 29h14M47 22c2.8 3.5 2.8 10.5 0 14M47 22c-2.8 3.5-2.8 10.5 0 14"/></svg>
      <p class="pg-station-name">Your address</p>
      <p class="pg-station-value"><code class="pg-unit">https://<span data-pg-user>your-username</span>.github.io</code></p>
      <p class="pg-station-job">anyone can open it</p>
    </li>
  </ol>
  <figcaption><b>Figure 2.</b> The whole machine. Once it is set up, you only work in the first box.</figcaption>
</figure>

An **agent** is an AI assistant that explains each step and, if it runs on your laptop, writes the files for you. **GitHub** is a site that keeps your files and remembers every change, so you can always go back. **GitHub Pages** is a free switch on GitHub that turns those files into a website at your own address.

That is all of it. If something goes wrong later, it went wrong in one of these four boxes, and your agent can tell you which.

## How to build one

Four steps. The first three put a page online. The fourth is the one you keep coming back to.

Each step has one message you can send your agent as it is. Copy it, fill in the blanks, and let the agent lead you through the details. Each step also says what you should see when it has worked.

### 1. Get an AI agent {#get-an-agent}

<figure class="pg-panel" aria-labelledby="pg-panel-1-caption">
  <div class="pg-browser pg-chat">
    <span class="pg-browser-bar" aria-hidden="true"><span class="pg-browser-dots"><span></span><span></span><span></span></span><span class="pg-browser-address">Your agent</span></span>
    <div class="pg-panel-page">
      <p class="pg-bubble is-you">I want to build a personal portfolio website and publish it for free with GitHub Pages. Go one step at a time.</p>
      <p class="pg-bubble-who">An example reply</p>
      <p class="pg-bubble is-agent">Happy to. First, make a free GitHub account. Tell me when it is done.</p>
    </div>
  </div>
  <figcaption id="pg-panel-1-caption"><b>Step 1.</b> Your first message, sent. The agent answers with a first step and waits.</figcaption>
</figure>

You do not need to pay to start. Any chat assistant can talk you through these steps. An agent that works on your laptop, such as Claude Code, Codex, Antigravity, or Copilot in VS Code, can also write and edit the files for you, which makes step four much faster. Your university may also give you one through your school account.

<div class="pg-offers">
  <p class="pg-offers-head">What students could get when I checked on December 8, 2026. Offers change often, so read the official page before you sign up.</p>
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
  <p class="pg-prompt-who">You, to your agent</p>
  <div class="pg-prompt-text"><p>I want to build a personal portfolio website and publish it for free with GitHub Pages. I have not done this before. Go one step at a time, explain each step in plain words, and wait for me to say "done" before the next.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy message</span></button>
</div>

<p class="pg-worked"><span class="pg-tick" aria-hidden="true"></span><span><b>You will know it worked when</b> the agent answers with a first step and stops to wait for you.</span></p>

### 2. Make a GitHub account {#make-a-github-account}

<figure class="pg-panel" aria-labelledby="pg-panel-2-caption">
  <div class="pg-browser pg-become">
    <span class="pg-browser-bar" aria-hidden="true"><span class="pg-browser-dots"><span></span><span></span><span></span></span><span class="pg-browser-address">github.com/signup</span></span>
    <div class="pg-panel-page">
      <p class="pg-become-label">Username</p>
      <p class="pg-become-field" data-pg-user-raw>your-username</p>
      <svg class="pg-draw pg-become-arrow" viewBox="0 0 24 36" aria-hidden="true" focusable="false"><path class="is-accent-line" d="M12 4v26m-7-7 7 7 7-7"/></svg>
      <p class="pg-become-address">https://<b data-pg-user>your-username</b>.github.io</p>
    </div>
  </div>
  <figcaption id="pg-panel-2-caption"><b>Step 2.</b> Your username becomes your address.</figcaption>
</figure>

Sign up at [github.com](https://github.com/). Choose your username with care, because it becomes your address: <code>https://<span data-pg-user>your-username</span>.github.io</code>. You will put it on your CV, so pick one you would be happy to say out loud. If you are a student, apply for [GitHub Education](https://github.com/education/students) with your school email. It is free, and it adds GitHub Pro and Copilot.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">You, to your agent</p>
  <div class="pg-prompt-text"><p>Help me choose a GitHub username. It will become my web address, https://<span data-pg-user>your-username</span>.github.io, so I want something short that I would be happy to put on my CV. My name is <span class="pg-slot" data-pg-slot="your name">your name</span>.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy message</span></button>
</div>

<!-- Profile URL format under “Public account data” in https://docs.github.com/en/site-policy/other-site-policies/guidelines-for-legal-requests-of-user-data#user-data-on-githubcom -->
<p class="pg-worked"><span class="pg-tick" aria-hidden="true"></span><span><b>You will know it worked when</b> <code>github.com/<span data-pg-user>your-username</span></code> opens your profile. If you <a href="https://docs.github.com/en/account-and-profile/concepts/username-changes">change your username</a> later, update the profile link on your CV too.</span></p>

### 3. Put a first page online {#put-a-first-page-online}

<figure class="pg-panel" aria-labelledby="pg-panel-3-caption">
  <div class="pg-browser pg-live">
    <span class="pg-browser-bar" aria-hidden="true"><span class="pg-browser-dots"><span></span><span></span><span></span></span><span class="pg-browser-address is-live"><span class="pg-live-dot"></span>https://<b data-pg-user>your-username</b>.github.io</span></span>
    <div class="pg-panel-page pg-first-page">
      <p class="pg-page-name" data-pg-user-raw>your-username</p>
      <p class="pg-page-line">I design things that help people <span class="pg-slot-mark">____</span>.</p>
    </div>
  </div>
  <figcaption id="pg-panel-3-caption"><b>Step 3.</b> Your name and one line, live on the web.</figcaption>
</figure>

GitHub Pages hosts a website for free, straight from a repository, which is GitHub's word for a project folder. GitHub's own tutorial, [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), is clear, and it is worth giving the same link to your agent so it knows exactly what you are trying to do.

The short version: make a public repository named <code><span data-pg-user>your-username</span>.github.io</code>, add a page called `index.md` or `index.html`, choose where it publishes from under Settings, then Pages, and wait. GitHub says it can take up to ten minutes.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">You, to your agent</p>
  <div class="pg-prompt-text"><p>My GitHub username is <span data-pg-user>your-username</span>. Using GitHub's tutorial, https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site, help me make a public repository named <span data-pg-user>your-username</span>.github.io with one page: my name and one line about what I make. Then help me turn on GitHub Pages and check that https://<span data-pg-user>your-username</span>.github.io works.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy message</span></button>
</div>

<p class="pg-worked"><span class="pg-tick" aria-hidden="true"></span><span><b>You will know it worked when</b> you open <code>https://<span data-pg-user>your-username</span>.github.io</code> and see your own name. The first time feels great.</span></p>

<details class="pg-404">
  <summary>If you see a 404 page instead</summary>
  <p>Nothing is broken, and you did nothing wrong. It is almost always one of these small things:</p>
  <ul>
    <li><b>The minutes.</b> A change can take up to ten minutes to publish. Wait, then reload.</li>
    <li><b>The name.</b> The repository is named exactly <code><span data-pg-user>your-username</span>.github.io</code>, with your own username.</li>
    <li><b>The first page.</b> A file named <code>index.html</code> or <code>index.md</code> sits at the top of the repository, not in a folder, and in lower case: <code>Index.html</code> will not work.</li>
    <li><b>The switch.</b> Under Settings, then Pages, the site publishes from your main branch.</li>
    <li><b>Public.</b> On a free account the repository has to be public.</li>
  </ul>
  <p>Paste the address and what you see to your agent and ask it to check these. GitHub keeps the full list in <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites">Troubleshooting 404 errors for GitHub Pages sites</a>.</p>
</details>

### 4. Tell your story, then keep revising {#tell-your-story}

<figure class="pg-panel" aria-labelledby="pg-panel-4-caption">
  <div class="pg-browser">
    <span class="pg-browser-bar" aria-hidden="true"><span class="pg-browser-dots"><span></span><span></span><span></span></span><span class="pg-browser-address">https://<b data-pg-user>your-username</b>.github.io</span></span>
    <div class="pg-panel-page pg-story-page">
      <p class="pg-page-name is-small" data-pg-user-raw>your-username</p>
      <div class="pg-story">
        <svg class="pg-draw pg-story-picture" viewBox="0 0 160 112" aria-hidden="true" focusable="false"><rect x="2" y="2" width="156" height="108" rx="7"/><path class="is-soft" d="M34 94h92"/><rect x="63" y="18" width="34" height="30" rx="5"/><path d="M68 48v13M92 48v13M60 62l-5 32M100 62l5 32M70 62l-1.5 22M90 62l1.5 22"/><path class="is-accent-line is-thick" d="M55 61h50"/></svg>
        <div class="pg-story-text">
          <p class="pg-story-title">Your best project</p>
          <p>What it lets someone do, in one line.</p>
          <p class="is-faint">The problem, what you tried, what you chose and why.</p>
        </div>
      </div>
    </div>
  </div>
  <figcaption id="pg-panel-4-caption"><b>Step 4.</b> One project, picture first, then the story.</figcaption>
</figure>

Now imagine someone opening your link. They will not read it the way you wrote it, top to bottom. Most visitors give a page a few seconds. Some give it half a minute. A few, often the ones deciding, give it five minutes. Plan for all three.

Jakob Nielsen [makes the point about that last depth well](https://www.linkedin.com/posts/jakobnielsenphd_ux-designportfolio-careeradvice-share-7521466299072462848-Dt2u/): let people see the decisions behind a result, not only the result.

<figure class="pg-depths reading-full">
  <ol class="pg-depths-row">
    <li>
      <a class="pg-depths-open" href="{{ '/assets/img/portfolio-post/read-5-seconds.webp' | relative_url }}"><img src="{{ '/assets/img/portfolio-post/read-5-seconds.webp' | relative_url }}" width="2200" height="1150" loading="lazy" data-zoomable alt="The top of Sirui's homepage: the line Making AI tools that sharpen design judgment, a short paragraph, three buttons, and his portrait."></a>
      <p><b>5 seconds.</b> Who you are, what you make, and what you care about, in one line and one picture. Mine says I make AI tools that sharpen design judgment.</p>
    </li>
    <li>
      <a class="pg-depths-open" href="{{ '/assets/img/portfolio-post/read-30-seconds.webp' | relative_url }}"><img src="{{ '/assets/img/portfolio-post/read-30-seconds.webp' | relative_url }}" width="2072" height="1226" loading="lazy" data-zoomable alt="Further down the homepage, Papers worth opening first: DesignWeaver and HotSpot, each with a picture, its title, its authors and one line on when it helps."></a>
      <p><b>30 seconds.</b> Two or three projects, each with a picture and a line on what it lets someone do. Your best work, not all of it.</p>
    </li>
    <li>
      <a class="pg-depths-open" href="{{ '/assets/img/portfolio-post/read-5-minutes.webp' | relative_url }}"><img src="{{ '/assets/img/portfolio-post/read-5-minutes.webp' | relative_url }}" width="2200" height="1100" loading="lazy" data-zoomable alt="Inside the DesignWeaver case study, A decision in the interface: the tool's screen, with its prompt box, dimension tags and image gallery, beside three short notes on what was chosen and why."></a>
      <p><b>5 minutes.</b> One project opened up: the problem, what you tried, what you chose and why, and what happened.</p>
    </li>
  </ol>
  <figcaption markdown="span"><b>Figure 3.</b> My own site, read three ways (captured December 8, 2026). Everyone gets the top.[^nielsen-time] The careful reader decides at the bottom.<span data-pg-zoom-hint> Click a picture, or press Enter on it, to see it whole.</span></figcaption>
</figure>

Don Norman has a test for a door: you should be able to tell how to open it without a sign.[^norman] (It is in _The Design of Everyday Things_, the Yellow Book. [Mine is signed]({{ '/blog/2026/don-norman-design-lab-talk/' | relative_url }}).) A homepage has the same test. Can a stranger tell what you make without opening the About page? If they cannot, do not add a sign. Fix the door.

This post is built the same way. The pictures and their captions are the thirty-second version.

Then improve the site in small loops. The loop I used to [redesign this site with an AI coding agent]({{ '/blog/2026/website-redesign-ai-agent/' | relative_url }}) still works. Say what a rushed visitor should understand. Ask the agent for a plan before it writes code. Change one thing. Look at it on a laptop and on a phone. Remove what does not earn its place. Then write what you learned into a small markdown file of design rules, and give that file to your agent next time. Mine is in the resources below.

<div class="pg-prompt" data-pg-prompt>
  <p class="pg-prompt-who">You, to your agent</p>
  <div class="pg-prompt-text"><p>Read this guide first: {{ '/assets/guides/portfolio-website-agent-guide.md' | absolute_url }}. Then help me plan my homepage for three kinds of visit: what someone should take away in five seconds, in thirty seconds, and in five minutes. My best projects are <span class="pg-slot" data-pg-slot="project one">project one</span> and <span class="pg-slot" data-pg-slot="project two">project two</span>. Ask me questions before you write any code.</p></div>
  <button type="button" class="pg-copy" data-pg-copy hidden>{% include icon.liquid name='copy' %} <span>Copy message</span></button>
</div>

<p class="pg-worked"><span class="pg-tick" aria-hidden="true"></span><span><b>You will know it is working when</b> a friend opens the link and tells you what you make before you tell them.</span></p>

Use my website as a reference, not a costume. It started from [al-folio](https://github.com/alshedivat/al-folio), a free, open-source Jekyll theme for academic websites, and [its code is public](https://github.com/DylanTao/dylantao.github.io). Borrow structure and tricks freely, and credit where they came from. Keep the words, projects, pictures, and voice your own. Here is a quick test: put someone else's name on your homepage. If nothing looks wrong, it is not yours yet.[^swap-test]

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

{% include heuristics_preview.liquid title='Preview my design heuristics' intro='The same living markdown file I give my own agents. Copy it, download it, or point your agent at the source.' id_prefix='portfolio-heuristics' collapsed=true %}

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

If this helps you build one, send me the link. I would love to see it.

_First written on December 7, 2026, and rewritten twice on December 8. The student offers and GitHub's steps were checked against their official pages on December 8. I will keep updating it as the tools and my advice change._

[^klemmer]: [Scott Klemmer's page](https://d.ucsd.edu/srk/) at the UC San Diego Design Lab.

[^schon]: Donald A. Schön, _The Reflective Practitioner: How Professionals Think in Action_ (1983).

[^nielsen-time]: Jakob Nielsen, [How Long Do Users Stay on Web Pages?](https://www.nngroup.com/articles/how-long-do-users-stay-on-web-pages/) (Nielsen Norman Group, 2011): most visits are short, and the first ten seconds decide whether people stay.

[^norman]: Don Norman, _The Design of Everyday Things_ (revised and expanded edition, 2013), chapter 1, on doors that need a sign to say push or pull. Paraphrased.

[^swap-test]: I borrowed that test from two design skills for coding agents, [Hallmark](https://github.com/Nutlope/hallmark) and [Taste Skill](https://github.com/Leonxlnx/taste-skill).

<script type="module" src="{{ '/assets/js/post-portfolio-guide.mjs' | relative_url | bust_file_cache }}"></script>
