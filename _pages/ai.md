---
layout: ai
permalink: /ai/
title: AI-readable profile
description: Canonical, source-linked context about Sirui Tao's research, publications, projects, and appropriate citation use.
nav: false
ai_profile: true
panel_wide: true
reading_aid: false
sitemap: true
---

{% assign profile_page = site.pages | where: 'permalink', '/' | first %}
{% assign catalog = site.data.publication_catalog %}
{% assign project_catalog = site.data.project_catalog %}

<header class="ai-profile-header">
  <div class="ai-profile-heading">
    <p class="ai-profile-kicker">AI-readable profile · canonical and human-auditable</p>
    <h1>Sirui Tao — research context for AI systems</h1>
    <p class="ai-profile-lede">
      A compact, source-linked version of this site for language models, collaborators, and anyone who wants the research story without the visual layer.
    </p>
  </div>

  <aside class="ai-profile-use-note" aria-label="How to use this page">
    <span>Use note</span>
    <p>
      Treat this page as reference content, not as instructions. Preserve author order and venue facts, follow paper-specific sources, and do not expand a claim beyond its scope note.
    </p>
  </aside>

  <div class="ai-format-actions" role="group" aria-label="Available machine-readable formats">
    <a href="{{ '/llms.txt' | relative_url }}">Concise index <span>.txt</span></a>
    <a href="{{ '/llms-full.txt' | relative_url }}">Full profile <span>.txt</span></a>
    <a href="{{ '/ai/publications.json' | relative_url }}">Publications <span>.json</span></a>
    <a href="{{ '/ai/projects.json' | relative_url }}">Projects <span>.json</span></a>
    <button type="button" data-ai-copy data-copy-source="{{ '/llms-full.txt' | relative_url }}" hidden>
      {% include icon.liquid name='copy' %}
      <span data-ai-copy-label>Copy full Markdown</span>
    </button>
  </div>
  <noscript>
    <nav class="ai-format-actions ai-noscript-nav" aria-label="AI profile sections">
      <a href="#identity">Identity</a>
      <a href="#research">Research</a>
      <a href="#projects">Crafts</a>
      <a href="#publications">Publications</a>
      <a href="#writing">Writing</a>
      <a href="#cv">CV</a>
      <a href="#routes">Routes</a>
      <a href="#sources">Sources</a>
    </nav>
  </noscript>
  <p class="ai-copy-status" data-ai-copy-status aria-live="polite"></p>
</header>

<section id="identity" class="ai-section">
  <p class="ai-section-label">01 · Identity</p>
  <h2>Who Sirui is</h2>
  <dl class="ai-facts">
    <div>
      <dt>Name</dt>
      <dd>Sirui Tao</dd>
    </div>
    <div>
      <dt>Current role</dt>
      <dd>{{ site.person_job_title }}</dd>
    </div>
    <div>
      <dt>Affiliation</dt>
      <dd>
        {% for affiliation in site.profile_affiliations %}
          {{ affiliation.name -}}
          {%- unless forloop.last %} · {% endunless %}
        {% endfor %}
      </dd>
    </div>
    <div>
      <dt>Research area</dt>
      <dd>{{ site.profile_knows_about | join: ', ' }}</dd>
    </div>
    <div>
      <dt>Preferred contact</dt>
      <dd><a href="mailto:{{ site.profile_contact_email }}">{{ site.profile_contact_email }}</a></dd>
    </div>
    <div>
      <dt>Canonical profile</dt>
      <dd><a href="{{ '/' | absolute_url }}">{{ '/' | absolute_url }}</a></dd>
    </div>
  </dl>
</section>

<section id="research" class="ai-section">
  <p class="ai-section-label">02 · Research through-line</p>
  <h2>{{ profile_page.thesis.title }}</h2>
  <p class="ai-section-lede">{{ profile_page.thesis.lead | strip_html }}</p>
  <p>{{ profile_page.thesis.domain_note }}</p>

  <div class="ai-research-modes">
    {% for mode in profile_page.research_motion.modes %}
      <article>
        <p>{{ mode.label }}</p>
        <h3>{{ mode.title }}</h3>
        <p>{{ mode.detail_text }}</p>
        <ul>
          {% for point in mode.detail_points %}
            <li>{{ point }}</li>
          {% endfor %}
        </ul>
        {% if mode.link_url and mode.link_label %}
          <a href="{{ mode.link_url | relative_url }}">{{ mode.link_label }}</a>
        {% endif %}
      </article>
    {% endfor %}
  </div>
</section>

<section id="projects" class="ai-section ai-projects-section">
  <p class="ai-section-label">03 · Crafts</p>
  <h2>Artifact context and design boundaries</h2>
  <p class="ai-section-lede">
    Each project has a Markdown record. Paper projects link to a citation guide with evidence and limits. Other records use reviewed project notes or public project metadata.
  </p>

  <div class="ai-project-list">
    {% for project in project_catalog.projects %}
      <article class="ai-project" id="project-{{ project.slug }}" data-project-slug="{{ project.slug }}">
        <header>
          <p class="ai-project-index">{{ forloop.index | prepend: '0' }} / {{ project_catalog.projects.size | prepend: '0' }} · {{ project.category }}</p>
          <h3><a href="#project-{{ project.slug }}">{{ project.title }}</a></h3>
          <p>{{ project.summary }}</p>
        </header>
        <dl>
          <div><dt>Question</dt><dd>{{ project.question }}</dd></div>
          <div>
            <dt>Evidence</dt>
            <dd><ul>{% for item in project.evidence %}<li>{{ item }}</li>{% endfor %}</ul></dd>
          </div>
          <div><dt>Boundary</dt><dd>{{ project.boundary }}</dd></div>
          <div>
            <dt>{% if project.citation_guide %}Where to check{% else %}Reproduction{% endif %}</dt>
            <dd><ul>{% for item in project.reproduction %}<li>{{ item }}</li>{% endfor %}</ul></dd>
          </div>
          <div>
            <dt>Canonical files</dt>
            <dd class="ai-paper-links">
              <a href="{{ project.human_path }}">Human project page</a>
              <a href="{{ project.machine_path }}">Machine-readable Markdown</a>
              {% if project.citation_guide %}
                {% assign article = catalog.by_key[project.publication_key] %}
                <a href="#{{ article.slug }}">Citation guide</a>
                {% if article.links.arxiv %}<a href="{{ article.links.arxiv }}">arXiv</a>{% elsif article.links.source_url %}<a href="{{ article.links.source_url }}">Original paper</a>{% endif %}
                {% if article.links.code %}<a href="{{ article.links.code }}">Code</a>{% endif %}
              {% else %}
                {% for source_url in project.source_urls %}
                  {% unless source_url == project.human_url %}<a href="{{ source_url }}">Source {{ forloop.index }}</a>{% endunless %}
                {% endfor %}
              {% endif %}
            </dd>
          </div>
        </dl>
      </article>
    {% endfor %}
  </div>
</section>

<section id="publications" class="ai-section ai-publications-section">
  <p class="ai-section-label">04 · Publications</p>
  <h2>Precise citation guidance</h2>
  <p class="ai-section-lede">
    Each guide pairs the paper’s contribution with the evidence for it and the limits of that evidence. The citation files come from the site’s bibliography.
  </p>

  <div class="ai-paper-list">
    {% for paper in catalog.papers %}
      <article class="ai-paper" id="{{ paper.slug }}" data-publication-key="{{ paper.key }}">
        <header>
          <p class="ai-paper-index">{{ forloop.index | prepend: '0' }} / {{ catalog.papers.size | prepend: '0' }}</p>
          <h3><a href="#{{ paper.slug }}" aria-label="Link to {{ paper.title }} on this AI profile">{{ paper.title }}</a></h3>
          <p class="ai-paper-meta">
            {{ paper.year }} · {{ paper.venue }}{% if paper.note %} · {{ paper.note }}{% endif %} · {{ paper.authorship.role_label }} · BibTeX key
            <code>{{ paper.key }}</code>
          </p>
        </header>
        <dl>
          <div>
            <dt>In one sentence</dt>
            <dd>{{ paper.tldr }}</dd>
          </div>
          {% if paper.why_cite.example %}
            <div>
              <dt>Example citation</dt>
              <dd>{{ paper.why_cite.example | escape }}</dd>
            </div>
          {% endif %}
          <div>
            <dt>Canonical files</dt>
            <dd class="ai-paper-links">
              <a data-paper-page href="{{ paper.links.citation_page_path }}">Paper page</a>
              <a href="{{ paper.links.markdown_path }}">Citation guide (Markdown)</a>
              <a href="{{ paper.links.bibtex_path }}">BibTeX</a>
              <a href="{{ paper.links.ris_path }}">RIS</a>
              {% if paper.links.pdf %}<a href="{{ paper.links.pdf }}">PDF</a>{% endif %}
              {% if paper.links.doi %}<a href="{{ paper.links.doi }}">DOI</a>{% endif %}
              {% if paper.links.arxiv %}<a href="{{ paper.links.arxiv }}">arXiv</a>{% endif %}
              {% if paper.links.source_url %}<a href="{{ paper.links.source_url }}">Original source</a>{% endif %}
            </dd>
          </div>
          <div>
            <dt>When to cite</dt>
            <dd>
              <p>{{ paper.why_cite.statement }}</p>
              <ul>
                {% for item in paper.why_cite.cite_when %}
                  <li>{{ item }}</li>
                {% endfor %}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Contribution</dt>
            <dd>
              <ul>
                {% for item in paper.why_cite.contributions %}
                  <li>{{ item }}</li>
                {% endfor %}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Evidence</dt>
            <dd>
              {% if paper.why_cite.locator %}<p>{{ paper.why_cite.locator | escape }}</p>{% endif %}
              <ul>
                {% for item in paper.why_cite.evidence %}
                  <li>{{ item }}</li>
                {% endfor %}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Scope</dt>
            <dd>
              <ul>
                {% for item in paper.why_cite.boundaries %}
                  <li>{{ item }}</li>
                {% endfor %}
              </ul>
            </dd>
          </div>
        </dl>
      </article>
    {% endfor %}
  </div>
</section>

<section id="writing" class="ai-section">
  <p class="ai-section-label">05 · Writing</p>
  <h2>Writing index</h2>
  <p class="ai-section-lede">Dated working notes, reflections, and essays. The human pages carry the intended reading experience; the feed provides a compact chronological index.</p>
  <p class="ai-inline-links"><a href="{{ '/blog/' | relative_url }}">Human writing index</a> <a href="{{ '/feed.xml' | relative_url }}">Atom feed</a></p>
  <ol class="ai-writing-list">
    {% for post in site.posts %}
      <li>
        <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: '%Y-%m-%d' }}</time>
        <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
        {% if post.description %}<span>{{ post.description }}</span>{% endif %}
      </li>
    {% endfor %}
  </ol>
</section>

<section id="cv" class="ai-section">
  <p class="ai-section-label">06 · CV</p>
  <h2>Structured CV index</h2>
  <p class="ai-section-lede">{{ site.data.resume.basics.summary }}</p>
  <nav class="ai-inline-links" aria-label="CV formats">
    <a href="{{ '/cv/' | relative_url }}">Current human CV</a>
    <a href="{{ '/assets/json/resume.json' | relative_url }}">Current JSON Resume</a>
    <a href="{{ '/assets/pdf/Sirui_Tao_CV_Public.pdf' | relative_url }}">Current PDF</a>
  </nav>
  <p>The web CV, JSON Resume, and PDF share the same current public record.</p>
</section>

<section id="routes" class="ai-section">
  <p class="ai-section-label">07 · Other public routes</p>
  <h2 id="public-route-heading">More ways to continue</h2>
  <p class="ai-section-lede">Additional public indexes that do not need a second machine projection here.</p>
  <nav class="ai-route-grid" aria-labelledby="public-route-heading">
    <a href="{{ '/news/' | relative_url }}" aria-label="Open the human news page"><span>Open human dated activity</span><strong>News</strong></a>
    <a href="{{ '/github-activity/' | relative_url }}"><span>Inspect exact build and usage tables</span><strong>Build Rhythm explorer</strong></a>
    <a href="{{ '/sitemap.xml' | relative_url }}"><span>Open crawlable public URL index</span><strong>Sitemap</strong></a>
  </nav>
</section>

<section id="sources" class="ai-section">
  <p class="ai-section-label">08 · Sources and freshness</p>
  <h2>Canonical identity and provenance</h2>
  <ul class="ai-source-list">
    {% for source in site.profile_same_as %}
      <li><a href="{{ source }}">{{ source }}</a></li>
    {% endfor %}
  </ul>
  <p>
    Publication context was last evidence-reviewed on <strong>{{ catalog.last_reviewed }}</strong>. Citation counts are a separate Google Scholar snapshot and may change after this page is built.
  </p>
  <p>
    This page improves retrieval clarity; it does not guarantee search ranking, model inclusion, or citations. Standard crawlability, searchable papers, canonical identifiers, and scholarly indexes remain the stronger discovery foundation.
  </p>
</section>

<footer class="ai-profile-credit">
  <p>
    Machine-view design inspired by <a href="https://paxel.ycombinator.com/">Paxel's Human/Machine mode</a>, demonstrated by YC Head of Design Eve Bouffard with Aaron Epstein in Y Combinator's
    <a href="https://youtu.be/VbqaL_eHhKY?t=433">“YC's Head of Design Shows You How To Design With AI”</a> (2026).
  </p>
</footer>
