---
layout: page
title: DesignWeaver
description: DesignWeaver turns details in a brief or an image into tags that novice designers can use in their next prompt.
img: assets/img/publication_preview/designweaver-teaser.svg
image_aspect: 16 / 9
importance: -4
category: research
venue: CHI 2025
year: 2025
role: First author
status: Published
github: https://github.com/slimykat/DesignWeaver
design_story_class: paper-story
hide_title: true
keywords: DesignWeaver, Design Weaver, GenAI, chair, AI design tool, product design, prompt engineering, design dimensions, novice designers, DALL-E, GPT-4, GPT-4o, GPT-4o-mini, design innovation, CHI 2025, CHI25, Sirui, Sirui Tao, Steven, Steven Dow
og_image: https://dylantao.github.io/assets/img/publication_preview/designweaver.png
og_image_width: 2294
og_image_height: 1298
citation_title: "DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design"
citation_authors:
  - "Tao, Sirui"
  - "Liang, Ivan"
  - "Peng, Cindy"
  - "Wang, Zhiqing"
  - "Palani, Srishti"
  - "Dow, Steven P."
citation_publication_date: "2025/04/26"
citation_conference_title: "Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems"
citation_firstpage: "1"
citation_lastpage: "26"
citation_publisher: ACM
citation_pdf_url: "https://dl.acm.org/doi/pdf/10.1145/3706598.3714211"
doi: "10.1145/3706598.3714211"
---

{% capture authors %}<a href="{{ '/' | relative_url }}">Sirui Tao</a>, <a href="https://www.linkedin.com/in/ivan-liang-537967155">Ivan Liang</a>, <a href="https://www.linkedin.com/in/cindy-peng-45a6131bb/">Cindy Peng</a>, <a href="https://www.zhiqingwang.me/">Zhiqing Wang</a>, <a href="https://srishtipalani.github.io/">Srishti Palani</a>, <a href="https://spdow.ucsd.edu">Steven P. Dow</a>{% endcapture %}
{% include publications/story_header.liquid byline=authors accent="static-mesh-gradient" lead="You can point to the curve of a chair long before you know what to call it. What if the image itself could give you the words for your next prompt?" %}

<h2 id="when-to-cite-heading" data-chapter-title="Prompt"><span id="dw-scaffold-title">From pointing to prompting</span></h2>
<div class="paper-pair">
  <p>We asked 12 experienced product designers how they worked with clients. When the words were hard to find, they could lay out a few images. A client could point to the back of one chair and the seat of another.</p>
  <p>How could someone working alone do that in a prompt box? We gave each aspect of the design a row of its own. We call that row a <em>dimension</em>. Try changing the color to terracotta while keeping the rest of the chair the same.</p>
</div>

{% assign scaffold = site.data.designweaver_scaffold %}

<section class="dw-scaffold" data-dw-scaffold aria-labelledby="dw-scaffold-title">
  <div class="dw-scaffold__study">
    <div class="dw-scaffold__palette">
      {% for dimension in scaffold.dimensions %}
        <div class="dw-scaffold__row" role="group" aria-labelledby="dw-dimension-{{ forloop.index }}">
          <span class="dw-scaffold__dimension" id="dw-dimension-{{ forloop.index }}">{{ dimension.name }}</span>
          <div class="dw-scaffold__tags">
            {% for tag in dimension.tags %}
              <button
                type="button"
                class="dw-scaffold__tag"
                data-dw-tag
                data-dimension="{{ dimension.name }}"
                data-phrase="{{ tag.phrase }}"
                data-form="{{ tag.form }}"
                aria-pressed="{% if tag.selected %}true{% else %}false{% endif %}"
                disabled
              >
                {{ tag.label }}
              </button>
            {% endfor %}
          </div>
        </div>
      {% endfor %}
    </div>
    {% include figures/designweaver-chair.liquid %}
  </div>
  <figure class="dw-scaffold__prompt">
    <figcaption data-dw-prompt-label>DesignWeaver’s prompt for this selection</figcaption>
    <output data-dw-prompt aria-live="polite">{{ scaffold.session_prompt }}</output>
    <p class="dw-scaffold__count" data-dw-count>7 tags across 4 of 4 dimensions</p>
    <button type="button" class="dw-scaffold__reset" data-dw-reset hidden>Back to the study session</button>
  </figure>
  <p class="dw-scaffold__note">
    The starting prompt and tags come from the <a href="{{ '/assets/pdf/slides/[CHI25 Version] DesignWeaver.pdf' | relative_url }}#page=11">CHI 2025 talk</a>.
    DesignWeaver writes each prompt with a language model. This sketch uses a sentence template and generates no images.
  </p>
</section>
<script type="module" src="{{ '/assets/js/designweaver-scaffold.mjs' | relative_url | bust_file_cache }}"></script>

<h2 id="how-it-works" data-chapter-title="Process">How one image changes the next</h2>
<div class="paper-pair">
  <p>Suppose the second chair has just the curve you wanted. In DesignWeaver, the info button on that image suggests names for details in it. Pick the one that describes the curve and it becomes a tag you can reuse with a different material.</p>
  <p id="implementation-details">In the study system, GPT-4o wrote a prompt from the selected tags and DALL·E 3 rendered three alternatives. GPT-4o-mini read an image back into tags. At any point, the designer could rename a tag or type directly into the prompt.</p>
</div>
<div class="paper-interface">
  {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/tool_design_all_features.jpg" width="10740" height="9142" sizes="(min-width: 1080px) 1024px, 95vw" title="DesignWeaver interface" alt="Design brief at left, editable prompt and tag palette in the middle, generated chairs and saved favorites at right" class="img-fluid rounded" %}
</div>
<div class="paper-figures">
  <a href="{{ '/design-lab/case-process/' | relative_url }}">Design decisions</a>
  <a href="{{ '/assets/img/project_pics/designweaver/tool_design_system_diagram.jpg' | relative_url }}">System diagram</a>
  <a href="{{ '/design-lab/case-comparison/' | relative_url }}">Compare the two interfaces</a>
</div>

<h2 id="contributions-heading" data-chapter-title="Study">When did people reach for the keyboard?</h2>
<p>We asked 52 novices to design a dining chair. Of those, 25 worked in a text box and 27 used DesignWeaver. All 27 started with a prompt generated from tags. What happened when they wanted something more specific?</p>

{% include figures/designweaver-edits.liquid %}

<div class="paper-pair">
  <p><strong>People mixed strategies.</strong> Twelve of the 27 edited the prompt by hand. Six asked for tags from an image. Ten switched between strategies, as P24 did. The same person could count in more than one group.</p>
  <p><strong>More choices had a cost.</strong> <a href="https://arxiv.org/html/2502.09867v1#S6.SS3.SSS3">Five of the 27</a> described getting confused when they selected too many tags. As the prompt grows, how could the tool help someone decide which words are still worth keeping?</p>
</div>

<h3 class="paper-gallery-title" id="results">What changed in the prompts?</h3>

{% include figures/designweaver-words.liquid %}

<h3 class="paper-gallery-title">What did those words produce?</h3>
{% include figures/designweaver-results.liquid %}

<section class="paper-compare" aria-label="Interpreting the results">
  <div>
    <h3>Similar prompts, more varied chairs</h3>
    <p>Across rounds, the prompts in DesignWeaver were closer in meaning to one another, yet the images varied more. Experts also rated the designs as more novel. We can’t tell from this comparison whether adding words alone would have the same effect.</p>
  </div>
  <div id="boundaries-heading">
    <h3 id="conclusion">Closer to the brief?</h3>
    <p>Look at P42’s chair, the first in the DesignWeaver row. The prompt specifies “no legs.” The chair has four. Overall, we found no significant difference in how well designs met the brief, how closely images matched expectations or how satisfied participants were.</p>
  </div>
</section>
<div class="paper-figures">
  <a href="https://arxiv.org/html/2502.09867v1#S6.SS2">How we compared the designs</a>
  <a href="{{ '/assets/img/project_pics/designweaver/user_study_workflow.jpg' | relative_url }}">Study procedure</a>
  <a href="{{ '/assets/img/project_pics/designweaver/user_study_baseline.jpg' | relative_url }}">Text box interface</a>
  <a href="{{ '/assets/img/project_pics/designweaver/finding_survey_average_ratings_comparison.jpg' | relative_url }}">Participants’ ratings</a>
</div>

{% include publications/story_cite.liquid %}
